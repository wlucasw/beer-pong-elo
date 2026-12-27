/** Records that need the matches and series replayed in order. Pure: no database access. */
import { STARTING_ELO } from '$lib/constants';
import type { RecordSource } from '$lib/types';
import { expectedScore, teamRating } from './elo';

export type RecordShot = {
	id: number;
	createdAt: Date;
	playerId: number;
	team: string;
	sequence: number;
	hit: boolean;
	bounceCup: number | null;
};

export type RecordMatch = {
	id: number;
	createdAt: Date;
	/** Set for a game of a series: its Elo change is on the series. */
	seriesId: number | null;
	winnerA: boolean;
	eloVariationTeamA: number | null;
	eloVariationTeamB: number | null;
	teamA: number[];
	teamB: number[];
	shots: RecordShot[];
};

/** A finished series: it moves the Elo once, when it ends. */
export type RecordSeries = {
	id: number;
	endedAt: Date;
	eloVariationTeam1: number | null;
	eloVariationTeam2: number | null;
	team1: number[];
	team2: number[];
	/** Finished games of the series. */
	games: number;
};

export type PlayerEloRecord = {
	playerId: number;
	source: RecordSource;
	date: Date;
	elo: number;
};
export type StreakRecord = {
	playerId: number;
	length: number;
	from: Date;
	to: Date;
	/** The player's latest match is part of the streak. */
	ongoing: boolean;
};
export type EveningRecord = {
	playerId: number;
	/** Day the evening starts, `YYYY-MM-DD`. */
	evening: string;
	variation: number;
	/** Games of a series included, counted on the evening it ended. */
	matches: number;
};
/** `value`: win chance before the match (0..1) for upsets, cups behind for comebacks. */
export type MatchRecord = { matchId: number; value: number };
export type ShotStreakRecord = { matchId: number; playerId: number; length: number };

export type ReplayRecords = {
	highestElo: PlayerEloRecord[];
	longestWinStreaks: StreakRecord[];
	bestEvenings: EveningRecord[];
	biggestUpsets: MatchRecord[];
	biggestComebacks: MatchRecord[];
	mostHitsInARow: ShotStreakRecord[];
	longestLosingStreaks: StreakRecord[];
	mostMissesInARow: ShotStreakRecord[];
	worstEvenings: EveningRecord[];
	lowestElo: PlayerEloRecord[];
};

const CUPS = 10;

const parisParts = new Intl.DateTimeFormat('en-US', {
	timeZone: 'Europe/Paris',
	year: 'numeric',
	month: 'numeric',
	day: 'numeric',
	hour: 'numeric',
	hourCycle: 'h23'
});

/** Same noon-to-noon rule as `eveningStart()`, but in Paris time whatever the server's time zone. */
export function parisEvening(date: Date): string {
	const parts = Object.fromEntries(
		parisParts.formatToParts(date).map((p) => [p.type, Number(p.value)])
	);
	const day = parts.hour < 12 ? parts.day - 1 : parts.day;
	return new Date(Date.UTC(parts.year, parts.month - 1, day)).toISOString().slice(0, 10);
}

/** Sorting is stable, so the oldest record wins a tie. */
function top<T>(rows: T[], score: (row: T) => number, limit: number): T[] {
	return [...rows].sort((a, b) => score(b) - score(a)).slice(0, limit);
}

/** Most cups the winner was behind at any moment, or null if the shots don't tell the whole match. */
function comeback(match: RecordMatch): number | null {
	const winner = match.winnerA ? 'A' : 'B';
	const shots = [...match.shots].sort((a, b) => +a.createdAt - +b.createdAt || a.id - b.id);
	let own = 0;
	let other = 0;
	let deficit = 0;
	for (const shot of shots) {
		if (!shot.hit) continue;
		const cups = shot.bounceCup === null ? 1 : 2;
		if (shot.team === winner) own = Math.min(CUPS, own + cups);
		else other = Math.min(CUPS, other + cups);
		deficit = Math.max(deficit, other - own);
	}
	return own === CUPS ? deficit : null;
}

/** Longest run of hits (or misses) of each player in the match, over the player's own shots. */
function shotStreaks(match: RecordMatch, hit: boolean): ShotStreakRecord[] {
	const current = new Map<number, number>();
	const best = new Map<number, number>();
	for (const shot of [...match.shots].sort((a, b) => a.sequence - b.sequence || a.id - b.id)) {
		const length = shot.hit === hit ? (current.get(shot.playerId) ?? 0) + 1 : 0;
		current.set(shot.playerId, length);
		best.set(shot.playerId, Math.max(best.get(shot.playerId) ?? 0, length));
	}
	return [...best]
		.filter(([, length]) => length > 0)
		.map(([playerId, length]) => ({ matchId: match.id, playerId, length }));
}

type Streak = { won: boolean; length: number; from: Date; to: Date };

type ReplayEvent = { date: Date; id: number } & (
	| { kind: 'match'; match: RecordMatch }
	| { kind: 'series'; series: RecordSeries }
);

/** Matches when they started and series when they ended, oldest first: the order of the Elo chart. */
function replayEvents(matches: RecordMatch[], series: RecordSeries[]): ReplayEvent[] {
	return [
		...matches.map((m) => ({ kind: 'match' as const, date: m.createdAt, id: m.id, match: m })),
		...series.map((s) => ({ kind: 'series' as const, date: s.endedAt, id: s.id, series: s }))
	].sort((a, b) => +a.date - +b.date || a.id - b.id);
}

/** `matches`: every FINISHED match, `series`: every FINISHED series, both in any order. */
export function computeReplayRecords(
	matches: RecordMatch[],
	series: RecordSeries[],
	limit = 3
): ReplayRecords {
	const elo = new Map<number, number>();
	const highest = new Map<number, PlayerEloRecord>();
	const lowest = new Map<number, PlayerEloRecord>();
	const streaks = new Map<number, Streak[]>();
	const evenings = new Map<string, EveningRecord>();
	const upsets: MatchRecord[] = [];
	const comebacks: MatchRecord[] = [];
	const hitStreaks: ShotStreakRecord[] = [];
	const missStreaks: ShotStreakRecord[] = [];

	const eloOf = (playerId: number) => elo.get(playerId) ?? STARTING_ELO;

	/** Moves the Elo of a side after a single match or a series, and its evening total. */
	function applyElo(
		players: number[],
		variation: number,
		games: number,
		date: Date,
		source: RecordSource
	) {
		const evening = parisEvening(date);
		for (const playerId of players) {
			const value = eloOf(playerId) + variation;
			elo.set(playerId, value);
			const point = { playerId, source, date, elo: value };
			if (value > (highest.get(playerId)?.elo ?? STARTING_ELO)) highest.set(playerId, point);
			if (value < (lowest.get(playerId)?.elo ?? STARTING_ELO)) lowest.set(playerId, point);

			const key = `${playerId}|${evening}`;
			const total = evenings.get(key) ?? { playerId, evening, variation: 0, matches: 0 };
			total.variation += variation;
			total.matches += games;
			evenings.set(key, total);
		}
	}

	function addToStreaks(players: number[], won: boolean, date: Date) {
		for (const playerId of players) {
			const list = streaks.get(playerId) ?? [];
			const last = list.at(-1);
			if (last?.won === won) {
				last.length += 1;
				last.to = date;
			} else {
				list.push({ won, length: 1, from: date, to: date });
			}
			streaks.set(playerId, list);
		}
	}

	function addUpset(match: RecordMatch) {
		if (match.eloVariationTeamA === null || match.eloVariationTeamB === null) return;
		if (match.teamA.length === 0 || match.teamB.length === 0) return;
		const ratingA = teamRating(match.teamA.map(eloOf));
		const ratingB = teamRating(match.teamB.map(eloOf));
		const chance = match.winnerA
			? expectedScore(ratingA, ratingB)
			: expectedScore(ratingB, ratingA);
		if (chance < 0.5) upsets.push({ matchId: match.id, value: chance });
	}

	for (const event of replayEvents(matches, series)) {
		const source: RecordSource = { kind: event.kind, id: event.id };
		if (event.kind === 'series') {
			const { team1, team2, eloVariationTeam1, eloVariationTeam2, games } = event.series;
			applyElo(team1, eloVariationTeam1 ?? 0, games, event.date, source);
			applyElo(team2, eloVariationTeam2 ?? 0, games, event.date, source);
			continue;
		}

		const { match } = event;
		addUpset(match); // before the Elo moves
		const deficit = comeback(match);
		if (deficit) comebacks.push({ matchId: match.id, value: deficit });
		hitStreaks.push(...shotStreaks(match, true));
		missStreaks.push(...shotStreaks(match, false));
		addToStreaks(match.teamA, match.winnerA, event.date);
		addToStreaks(match.teamB, !match.winnerA, event.date);
		if (match.seriesId === null) {
			applyElo(match.teamA, match.eloVariationTeamA ?? 0, 1, event.date, source);
			applyElo(match.teamB, match.eloVariationTeamB ?? 0, 1, event.date, source);
		}
	}

	/** Best streak of each player: one row per player. A single match isn't a streak. */
	const topStreaks = (won: boolean): StreakRecord[] => {
		const rows = [...streaks].flatMap(([playerId, list]) => {
			const best = top(
				list.filter((s) => s.won === won && s.length > 1),
				(s) => s.length,
				1
			)[0];
			if (!best) return [];
			const { length, from, to } = best;
			return [{ playerId, length, from, to, ongoing: best === list.at(-1) }];
		});
		rows.sort((a, b) => +a.to - +b.to);
		return top(rows, (s) => s.length, limit);
	};

	const eveningRows = [...evenings.values()];
	const chronological = (rows: Map<number, PlayerEloRecord>) =>
		[...rows.values()].sort((a, b) => +a.date - +b.date);

	return {
		highestElo: top(chronological(highest), (r) => r.elo, limit),
		longestWinStreaks: topStreaks(true),
		bestEvenings: top(
			eveningRows.filter((e) => e.variation > 0),
			(e) => e.variation,
			limit
		),
		biggestUpsets: top(upsets, (u) => -u.value, limit),
		biggestComebacks: top(comebacks, (c) => c.value, limit),
		mostHitsInARow: top(hitStreaks, (s) => s.length, limit),
		longestLosingStreaks: topStreaks(false),
		mostMissesInARow: top(missStreaks, (s) => s.length, limit),
		worstEvenings: top(
			eveningRows.filter((e) => e.variation < 0),
			(e) => -e.variation,
			limit
		),
		lowestElo: top(chronological(lowest), (r) => -r.elo, limit)
	};
}

export type PlayerRecords = {
	/** Null if the player never went above (highest) or below (lowest) the starting Elo. */
	highestElo: PlayerEloRecord | null;
	lowestElo: PlayerEloRecord | null;
	longestWinStreak: StreakRecord | null;
	longestLosingStreak: StreakRecord | null;
	mostHitsInARow: ShotStreakRecord | null;
	mostMissesInARow: ShotStreakRecord | null;
	/** Only matches the player won. */
	biggestComeback: MatchRecord | null;
};

/** Every FINISHED match and series of this player. Same rules as the Hall of Fame. */
export function computePlayerRecords(
	matches: RecordMatch[],
	series: RecordSeries[],
	playerId: number
): PlayerRecords {
	const all = computeReplayRecords(matches, series, Infinity);
	const own = <T extends { playerId: number }>(rows: T[]): T | null =>
		rows.find((row) => row.playerId === playerId) ?? null;
	const won = new Set(
		matches.filter((m) => (m.winnerA ? m.teamA : m.teamB).includes(playerId)).map((m) => m.id)
	);
	return {
		highestElo: own(all.highestElo),
		lowestElo: own(all.lowestElo),
		longestWinStreak: own(all.longestWinStreaks),
		longestLosingStreak: own(all.longestLosingStreaks),
		mostHitsInARow: own(all.mostHitsInARow),
		mostMissesInARow: own(all.mostMissesInARow),
		biggestComeback: all.biggestComebacks.find((c) => won.has(c.matchId)) ?? null
	};
}
