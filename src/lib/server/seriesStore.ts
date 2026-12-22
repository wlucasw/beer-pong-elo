// Database side of best-of series (docs/features/best-of-series.md §3, §5, §7).
// The rules themselves are the pure functions of ./series.ts; this file loads, writes
// and shapes data. Functions taking `db` work with prisma or a transaction client.
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
	MatchSeriesInfo,
	Player,
	SeriesFull,
	SeriesGame,
	SeriesStatus,
	SeriesSummary,
	SeriesTeam
} from '$lib/types';
import { applySinglesFloor, calculateSeriesElo, seriesSinglesReplay, teamRating } from './elo';
import { ApiError } from './http';
import {
	cupsLeft,
	gameWinner,
	otherTeam,
	seriesMargin,
	seriesScore,
	seriesWinner,
	teamOnSide,
	type SeriesGameResult
} from '$lib/series';

export type Db = PrismaClient | Prisma.TransactionClient;

export const seriesInclude = {
	players: { include: { player: { select: { id: true, name: true, elo: true } } } },
	games: { orderBy: { gameNumber: 'asc' } }
} satisfies Prisma.SeriesInclude;

export type SeriesRow = Prisma.SeriesGetPayload<{ include: typeof seriesInclude }>;

/**
 * Locks the series row until the end of the transaction, so writes to one series
 * (next game, reopen, forfeit, ending a game) run one at a time.
 * Throws 404 when the series doesn't exist.
 */
export async function lockSeries(tx: Prisma.TransactionClient, seriesId: number) {
	const rows = await tx.$queryRaw<{ id: number }[]>`
		SELECT id FROM "Series" WHERE id = ${seriesId} FOR UPDATE`;
	if (rows.length === 0) throw new ApiError(404, 'Série introuvable.');
}

export async function loadSeries(db: Db, seriesId: number): Promise<SeriesRow | null> {
	return db.series.findUnique({ where: { id: seriesId }, include: seriesInclude });
}

export function gameResults(series: SeriesRow): SeriesGameResult[] {
	return series.games.map((game) => ({
		gameNumber: game.gameNumber ?? 0,
		status: game.status,
		winnerA: game.winnerA,
		winnerB: game.winnerB,
		teamARemainingCups: game.teamARemainingCups,
		teamBRemainingCups: game.teamBRemainingCups
	}));
}

/** Player ids of each team. */
export function rosters(series: SeriesRow): Record<SeriesTeam, number[]> {
	return {
		1: series.players.filter((p) => p.team === 1).map((p) => p.playerId),
		2: series.players.filter((p) => p.team === 2).map((p) => p.playerId)
	};
}

function teamPlayers(series: SeriesRow, team: SeriesTeam): Player[] {
	return series.players.filter((p) => p.team === team).map((p) => p.player);
}

export function toSeriesSummary(series: SeriesRow): SeriesSummary {
	const score = seriesScore(gameResults(series));
	return {
		id: series.id,
		bestOf: series.bestOf,
		status: series.status as SeriesStatus,
		createdAt: series.createdAt.toISOString(),
		endedAt: series.endedAt?.toISOString() ?? null,
		winnerTeam: series.winnerTeam as SeriesTeam | null,
		forfeit: series.forfeit,
		forfeitedBy: series.forfeitedBy as SeriesTeam | null,
		team1: teamPlayers(series, 1),
		team2: teamPlayers(series, 2),
		score,
		eloVariationTeam1: series.eloVariationTeam1,
		eloVariationTeam2: series.eloVariationTeam2,
		currentGameId: series.games.find((g) => g.status === 'ONGOING')?.id ?? null
	};
}

export function toSeriesFull(series: SeriesRow): SeriesFull {
	const games: SeriesGame[] = series.games.map((game) => ({
		id: game.id,
		gameNumber: game.gameNumber ?? 0,
		status: game.status,
		createdAt: game.createdAt.toISOString(),
		numberOfShotByMatch: game.numberOfShotByMatch,
		winnerA: game.winnerA,
		winnerB: game.winnerB,
		teamARemainingCups: game.teamARemainingCups,
		teamBRemainingCups: game.teamBRemainingCups,
		teamOnA: teamOnSide(game.gameNumber ?? 0, 'A')
	}));
	return { ...toSeriesSummary(series), games };
}

/** Series context of one of its games, with the score seen from this game's sides. */
export function seriesInfoForGame(series: SeriesRow, gameNumber: number): MatchSeriesInfo {
	const score = seriesScore(gameResults(series));
	const teamA = teamOnSide(gameNumber, 'A');
	return {
		id: series.id,
		bestOf: series.bestOf,
		gameNumber,
		status: series.status as SeriesStatus,
		score: {
			sideA: teamA === 1 ? score.team1 : score.team2,
			sideB: teamA === 1 ? score.team2 : score.team1
		}
	};
}

/** Creates game `gameNumber` of a series, each team on its side for that game (§3.3). */
export async function createGame(
	tx: Prisma.TransactionClient,
	series: { id: number; rosters: Record<SeriesTeam, number[]> },
	gameNumber: number,
	numberOfShotByMatch: number
) {
	const onA = teamOnSide(gameNumber, 'A');
	const onB = otherTeam(onA);
	return tx.match.create({
		data: {
			winnerA: false,
			winnerB: false,
			numberOfShotByMatch,
			seriesId: series.id,
			gameNumber,
			teamAmineSide: { create: series.rosters[onA].map((playerId) => ({ playerId })) },
			teamRobinSide: { create: series.rosters[onB].map((playerId) => ({ playerId })) }
		},
		select: { id: true }
	});
}

/** Deletes a game that has no shots, with its side rows. */
export async function deleteEmptyGame(tx: Prisma.TransactionClient, matchId: number) {
	await tx.matchTeamA.deleteMany({ where: { matchId } });
	await tx.matchTeamB.deleteMany({ where: { matchId } });
	await tx.match.delete({ where: { id: matchId } });
}

/**
 * Ends a series and applies Elo once (§5): call it in the transaction that decides
 * the series, after the deciding game is saved, or for a forfeit.
 * Ratings are each player's current Elo, i.e. at the moment the series ends.
 * Throws 409 if the series was already finished by a concurrent call.
 */
export async function finishSeries(
	tx: Prisma.TransactionClient,
	seriesId: number,
	{ forfeitedBy }: { forfeitedBy?: SeriesTeam } = {}
) {
	const series = await loadSeries(tx, seriesId);
	if (!series) throw new ApiError(404, 'Série introuvable.');

	const games = gameResults(series);
	const winnerTeam = forfeitedBy
		? otherTeam(forfeitedBy)
		: seriesWinner(series.bestOf, seriesScore(games));
	if (!winnerTeam) throw new Error(`Series ${seriesId} is not decided`);

	const { margin } = seriesMargin({
		bestOf: series.bestOf,
		games,
		winnerTeam,
		forfeit: !!forfeitedBy
	});
	const teams = rosters(series);
	const eloOf = new Map(series.players.map((p) => [p.playerId, p.player.elo]));
	const rating1 = teamRating(teams[1].map((id) => eloOf.get(id) ?? 1000));
	const rating2 = teamRating(teams[2].map((id) => eloOf.get(id) ?? 1000));
	// Floor: never less than the finished games would have given as single matches
	const singles1 = seriesSinglesReplay(
		rating1,
		rating2,
		games.flatMap((game) => {
			const winner = gameWinner(game);
			if (!winner) return [];
			return [{ winnerTeam: winner, team1Cups: cupsLeft(game, 1), team2Cups: cupsLeft(game, 2) }];
		})
	);
	const eloVariationTeam1 = applySinglesFloor(
		calculateSeriesElo(rating1, rating2, {
			bestOf: series.bestOf,
			didWin: winnerTeam === 1,
			margin
		}),
		singles1,
		winnerTeam === 1
	);
	const eloVariationTeam2 = applySinglesFloor(
		calculateSeriesElo(rating2, rating1, {
			bestOf: series.bestOf,
			didWin: winnerTeam === 2,
			margin
		}),
		-singles1,
		winnerTeam === 2
	);

	const { count } = await tx.series.updateMany({
		where: { id: seriesId, status: 'ONGOING' },
		data: {
			status: 'FINISHED',
			endedAt: new Date(),
			winnerTeam,
			forfeit: !!forfeitedBy,
			forfeitedBy: forfeitedBy ?? null,
			eloVariationTeam1,
			eloVariationTeam2
		}
	});
	if (count === 0) throw new ApiError(409, 'La série est déjà terminée.');

	for (const playerId of teams[1]) {
		await tx.player.update({
			where: { id: playerId },
			data: { elo: { increment: eloVariationTeam1 } }
		});
	}
	for (const playerId of teams[2]) {
		await tx.player.update({
			where: { id: playerId },
			data: { elo: { increment: eloVariationTeam2 } }
		});
	}
	return { winnerTeam, eloVariationTeam1, eloVariationTeam2 };
}
