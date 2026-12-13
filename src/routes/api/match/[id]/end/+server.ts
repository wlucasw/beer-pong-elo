import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { SeriesStatus } from '$lib/types';
import { calculateMatchElo, teamRating } from '$lib/server/elo';
import { ApiError, errorResponse } from '$lib/server/http';
import { isDecided, seriesScore, type SeriesScore } from '$lib/server/series';
import { finishSeries, gameResults, loadSeries, lockSeries } from '$lib/server/seriesStore';
import { refreshStatistics } from '$lib/server/statistics';

type EndResponse = {
	message: string;
	winner: 'A' | 'B';
	/** Set when the match is a game of a series. */
	series: { id: number; status: SeriesStatus; score: SeriesScore } | null;
};

// POST /api/match/:id/end { winner, teamARemainingCups?, teamBRemainingCups? }
// Single match: Elo changes now. Game of a series: no Elo; if the game decides the
// series, the series ends and its Elo is applied in the same transaction.
export const POST: RequestHandler = async ({ params, request }) => {
	const matchId = Number(params.id);
	const { winner, teamARemainingCups, teamBRemainingCups } = await request.json(); // winner = 'A' | 'B'

	if (!winner || !['A', 'B'].includes(winner)) {
		return json({ error: 'Invalid winner specified' }, { status: 400 });
	}

	const match = await prisma.match.findUnique({
		where: { id: matchId },
		include: {
			teamAmineSide: { include: { player: true } },
			teamRobinSide: { include: { player: true } }
		}
	});

	if (!match) {
		return json({ error: 'Match not found' }, { status: 404 });
	}

	// A match can only be ended once: ending it again would apply the Elo change twice
	if (match.status !== 'ONGOING') {
		return json({ error: 'Match already ended' }, { status: 409 });
	}

	// Cups left on each side: typed in « Fin rapide », otherwise computed from the shots
	// (a bounce sinks two cups). Stored on every match from the series feature on.
	const shots = await prisma.shot.findMany({ where: { matchId } });
	const sunkBy = (team: 'A' | 'B') =>
		shots.filter((s) => s.hit && s.team === team).length +
		shots.filter((s) => s.bounceCup && s.team === team).length;
	const clampCups = (n: number) => Math.max(0, Math.min(10, n));
	const teamARemainingCupsFinal = clampCups(
		teamARemainingCups !== undefined ? Number(teamARemainingCups) : 10 - sunkBy('B')
	);
	const teamBRemainingCupsFinal = clampCups(
		teamBRemainingCups !== undefined ? Number(teamBRemainingCups) : 10 - sunkBy('A')
	);

	const result = {
		winnerA: winner === 'A',
		winnerB: winner === 'B',
		status: 'FINISHED',
		teamARemainingCups: teamARemainingCupsFinal,
		teamBRemainingCups: teamBRemainingCupsFinal
	};
	const playerIds = [
		...match.teamAmineSide.map((p) => p.playerId),
		...match.teamRobinSide.map((p) => p.playerId)
	];

	try {
		let series: EndResponse['series'] = null;

		if (match.seriesId !== null) {
			const seriesId = match.seriesId;
			series = await prisma.$transaction(async (tx) => {
				await lockSeries(tx, seriesId);
				// The status condition stops two simultaneous calls from both applying
				const { count } = await tx.match.updateMany({
					where: { id: matchId, status: 'ONGOING' },
					data: result
				});
				if (count === 0) throw new ApiError(409, 'Match already ended');

				const current = (await loadSeries(tx, seriesId))!;
				if (current.status !== 'ONGOING') throw new ApiError(409, 'La série est déjà terminée.');
				// Loaded after saving this game, so the score includes it
				const score = seriesScore(gameResults(current));
				let status: SeriesStatus = 'ONGOING';
				if (isDecided(current.bestOf, score)) {
					await finishSeries(tx, seriesId);
					status = 'FINISHED';
				}
				return { id: seriesId, status, score };
			});
		} else {
			// Single match: Elo changes now
			const teamAElo = teamRating(match.teamAmineSide.map((p) => p.player.elo));
			const teamBElo = teamRating(match.teamRobinSide.map((p) => p.player.elo));
			const eloVariationTeamA = calculateMatchElo(teamAElo, teamBElo, {
				didWin: winner === 'A',
				playerCupsRemaining: teamARemainingCupsFinal,
				opponentCupsRemaining: teamBRemainingCupsFinal
			});
			const eloVariationTeamB = calculateMatchElo(teamBElo, teamAElo, {
				didWin: winner === 'B',
				playerCupsRemaining: teamBRemainingCupsFinal,
				opponentCupsRemaining: teamARemainingCupsFinal
			});

			// Save the result, the elo variations and the new ratings all at once.
			await prisma.$transaction(async (tx) => {
				const { count } = await tx.match.updateMany({
					where: { id: matchId, status: 'ONGOING' },
					data: { ...result, eloVariationTeamA, eloVariationTeamB }
				});
				if (count === 0) throw new ApiError(409, 'Match already ended');

				for (const playerA of match.teamAmineSide) {
					await tx.player.update({
						where: { id: playerA.playerId },
						data: { elo: playerA.player.elo + eloVariationTeamA }
					});
				}
				for (const playerB of match.teamRobinSide) {
					await tx.player.update({
						where: { id: playerB.playerId },
						data: { elo: playerB.player.elo + eloVariationTeamB }
					});
				}
			});
		}

		await refreshStatistics(playerIds);
		const response: EndResponse = { message: 'Match ended successfully', winner, series };
		return json(response);
	} catch (err) {
		return errorResponse(err);
	}
};
