// Database side of the records: loads the finished matches and series, and shapes the results of
// ./hallOfFameRecords.ts for the Hall of Fame and the player page.
import type { Prisma } from '@prisma/client';
import prisma from '$lib/prisma';
import type {
	HallOfFameEloEntry,
	HallOfFameEveningEntry,
	HallOfFameMatchEntry,
	HallOfFamePlayerMatchEntry,
	HallOfFameReplayData,
	HallOfFameStreakEntry,
	PlayerRecordsData,
	SingleMatchRecord,
	EloRecord,
	StreakRecord as StreakData
} from '$lib/types';
import {
	computePlayerRecords,
	computeReplayRecords,
	type EveningRecord,
	type MatchRecord,
	type PlayerEloRecord,
	type RecordMatch,
	type RecordSeries,
	type ShotStreakRecord,
	type StreakRecord
} from './hallOfFameRecords';

const sideSelect = { select: { playerId: true, player: { select: { name: true } } } } as const;

const matchSelect = {
	id: true,
	createdAt: true,
	seriesId: true,
	winnerA: true,
	eloVariationTeamA: true,
	eloVariationTeamB: true,
	teamAmineSide: sideSelect,
	teamRobinSide: sideSelect,
	Shot: {
		select: {
			id: true,
			createdAt: true,
			playerId: true,
			team: true,
			sequence: true,
			hit: true,
			bounceCup: true
		}
	}
} satisfies Prisma.MatchSelect;

const seriesSelect = {
	id: true,
	createdAt: true,
	endedAt: true,
	eloVariationTeam1: true,
	eloVariationTeam2: true,
	players: { select: { playerId: true, team: true } },
	_count: { select: { games: { where: { status: 'FINISHED' } } } }
} satisfies Prisma.SeriesSelect;

type MatchRow = Prisma.MatchGetPayload<{ select: typeof matchSelect }>;
type SeriesRow = Prisma.SeriesGetPayload<{ select: typeof seriesSelect }>;

function toRecordMatch({ teamAmineSide, teamRobinSide, Shot, ...match }: MatchRow): RecordMatch {
	return {
		...match,
		teamA: teamAmineSide.map((p) => p.playerId),
		teamB: teamRobinSide.map((p) => p.playerId),
		shots: Shot
	};
}

function toRecordSeries(series: SeriesRow): RecordSeries {
	const team = (n: number) => series.players.filter((p) => p.team === n).map((p) => p.playerId);
	return {
		id: series.id,
		endedAt: series.endedAt ?? series.createdAt,
		eloVariationTeam1: series.eloVariationTeam1,
		eloVariationTeam2: series.eloVariationTeam2,
		team1: team(1),
		team2: team(2),
		games: series._count.games
	};
}

/** Every finished match and series, or only those of one player. */
async function loadReplay(playerId?: number) {
	const [rows, series] = await Promise.all([
		prisma.match.findMany({
			where: {
				status: 'FINISHED',
				...(playerId !== undefined && {
					OR: [{ teamAmineSide: { some: { playerId } } }, { teamRobinSide: { some: { playerId } } }]
				})
			},
			select: matchSelect
		}),
		prisma.series.findMany({
			where: {
				status: 'FINISHED',
				...(playerId !== undefined && { players: { some: { playerId } } })
			},
			select: seriesSelect
		})
	]);
	return {
		rows: new Map(rows.map((row) => [row.id, row])),
		matches: rows.map(toRecordMatch),
		series: series.map(toRecordSeries)
	};
}

const toEloData = ({ elo, date, source }: PlayerEloRecord): EloRecord => ({
	elo,
	date: date.toISOString(),
	source
});

const toStreakData = ({ length, from, to, ongoing }: StreakRecord): StreakData => ({
	length,
	from: from.toISOString(),
	to: to.toISOString(),
	ongoing
});

/** The 10 Hall of Fame lists that need every match replayed. */
export async function loadHallOfFameReplay(): Promise<HallOfFameReplayData> {
	const [{ rows, matches, series }, players] = await Promise.all([
		loadReplay(),
		prisma.player.findMany({ select: { id: true, name: true } })
	]);
	const records = computeReplayRecords(matches, series);
	const names = new Map(players.map((p) => [p.id, p.name]));

	const playerRow = ({ playerId }: { playerId: number }, i: number) => ({
		rank: i + 1,
		playerId,
		playerName: names.get(playerId) ?? ''
	});
	const eloEntry = (r: PlayerEloRecord, i: number): HallOfFameEloEntry => ({
		...playerRow(r, i),
		...toEloData(r)
	});
	const streakEntry = (r: StreakRecord, i: number): HallOfFameStreakEntry => ({
		...playerRow(r, i),
		...toStreakData(r)
	});
	const eveningEntry = (r: EveningRecord, i: number): HallOfFameEveningEntry => ({
		...playerRow(r, i),
		evening: r.evening,
		variation: r.variation,
		matches: r.matches
	});
	const shotsEntry = (r: ShotStreakRecord, i: number): HallOfFamePlayerMatchEntry => ({
		...playerRow(r, i),
		matchId: r.matchId,
		createdAt: rows.get(r.matchId)!.createdAt.toISOString(),
		value: r.length
	});
	const matchEntry = ({ matchId, value }: MatchRecord, i: number): HallOfFameMatchEntry => {
		const row = rows.get(matchId)!;
		return {
			rank: i + 1,
			matchId,
			value,
			createdAt: row.createdAt.toISOString(),
			teamA: row.teamAmineSide.map((p) => p.player.name),
			teamB: row.teamRobinSide.map((p) => p.player.name),
			winnerA: row.winnerA
		};
	};

	return {
		highestElo: records.highestElo.map(eloEntry),
		lowestElo: records.lowestElo.map(eloEntry),
		longestWinStreaks: records.longestWinStreaks.map(streakEntry),
		longestLosingStreaks: records.longestLosingStreaks.map(streakEntry),
		bestEvenings: records.bestEvenings.map(eveningEntry),
		worstEvenings: records.worstEvenings.map(eveningEntry),
		biggestUpsets: records.biggestUpsets
			.map((u) => ({ ...u, value: Math.round(u.value * 1000) / 10 }))
			.map(matchEntry),
		biggestComebacks: records.biggestComebacks.map(matchEntry),
		mostHitsInARow: records.mostHitsInARow.map(shotsEntry),
		mostMissesInARow: records.mostMissesInARow.map(shotsEntry)
	};
}

/** The same records for one player. */
export async function loadPlayerRecords(playerId: number): Promise<PlayerRecordsData> {
	const { rows, matches, series } = await loadReplay(playerId);
	const records = computePlayerRecords(matches, series, playerId);

	const inMatch = (matchId: number, value: number): SingleMatchRecord => ({
		matchId,
		date: rows.get(matchId)!.createdAt.toISOString(),
		value
	});
	const shots = (r: ShotStreakRecord | null) => r && inMatch(r.matchId, r.length);

	return {
		highestElo: records.highestElo && toEloData(records.highestElo),
		lowestElo: records.lowestElo && toEloData(records.lowestElo),
		longestWinStreak: records.longestWinStreak && toStreakData(records.longestWinStreak),
		longestLosingStreak: records.longestLosingStreak && toStreakData(records.longestLosingStreak),
		mostHitsInARow: shots(records.mostHitsInARow),
		mostMissesInARow: shots(records.mostMissesInARow),
		biggestComeback:
			records.biggestComeback &&
			inMatch(records.biggestComeback.matchId, records.biggestComeback.value)
	};
}
