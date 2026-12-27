import { describe, expect, it } from 'vitest';
import {
	computePlayerRecords,
	computeReplayRecords,
	parisEvening,
	type RecordMatch,
	type RecordSeries,
	type RecordShot
} from './hallOfFameRecords';

let nextId = 1;

/** Player 1 on side A against player 2 on side B, won by A unless `elo` is negative. */
function match(at: string, elo: number | null, extra: Partial<RecordMatch> = {}): RecordMatch {
	return {
		id: nextId++,
		createdAt: new Date(at),
		seriesId: null,
		winnerA: (elo ?? 1) > 0,
		eloVariationTeamA: elo,
		eloVariationTeamB: elo === null ? null : -elo,
		teamA: [1],
		teamB: [2],
		shots: [],
		...extra
	};
}

function series(at: string, elo: number, games: number): RecordSeries {
	return {
		id: nextId++,
		endedAt: new Date(at),
		eloVariationTeam1: elo,
		eloVariationTeam2: -elo,
		team1: [1],
		team2: [2],
		games
	};
}

/** `AAb…`: uppercase = hit, lowercase = miss, `2` after a hit = bounce. */
function shots(text: string): RecordShot[] {
	return [...text.matchAll(/([ab])(2?)/gi)].map(([, side, bounce], i) => ({
		id: i,
		createdAt: new Date(Date.UTC(2026, 0, 1, 20, 0, i)),
		playerId: side.toUpperCase() === 'A' ? 1 : 2,
		team: side.toUpperCase(),
		sequence: i + 1,
		hit: side === side.toUpperCase(),
		bounceCup: bounce ? 3 : null
	}));
}

describe('parisEvening', () => {
	it.each([
		['2026-01-10T10:59:00Z', '2026-01-09'], // 11:59 in Paris
		['2026-01-10T11:00:00Z', '2026-01-10'], // noon
		['2026-07-10T10:00:00Z', '2026-07-10'], // noon, summer time
		['2026-01-01T01:00:00Z', '2025-12-31']
	])('%s → %s', (date, evening) => expect(parisEvening(new Date(date))).toBe(evening));
});

describe('Elo and evenings', () => {
	it('moves the Elo of a series once, when it ends', () => {
		const game = { seriesId: 9 };
		const matches = [
			match('2026-01-01T20:00Z', 50),
			match('2026-01-01T21:00Z', null, game),
			match('2026-01-01T21:30Z', null, game)
		];
		const last = series('2026-01-01T22:00Z', 70, 2);
		const records = computeReplayRecords(matches, [last]);
		expect(records.highestElo).toMatchObject([
			{ playerId: 1, elo: 1120, source: { kind: 'series', id: last.id } }
		]);
		expect(records.lowestElo).toMatchObject([{ playerId: 2, elo: 880 }]);
		expect(records.bestEvenings).toMatchObject([
			{ playerId: 1, evening: '2026-01-01', variation: 120, matches: 3 }
		]);
		expect(records.longestWinStreaks).toMatchObject([{ playerId: 1, length: 3, ongoing: true }]);
	});

	it('uses the rating a series gave for the next upset', () => {
		const upset = match('2026-01-02T20:00Z', -60);
		const { biggestUpsets } = computeReplayRecords([upset], [series('2026-01-01T22:00Z', 200, 2)]);
		// 1200 against 800: 1 / 11
		expect(biggestUpsets).toEqual([{ matchId: upset.id, value: expect.closeTo(1 / 11) }]);
	});

	it('has no upset for a match without variation, nor between equal ratings', () => {
		const matches = [match('2026-01-01T20:00Z', 50), match('2026-01-02T20:00Z', null)];
		expect(computeReplayRecords(matches, []).biggestUpsets).toEqual([]);
	});
});

describe('streaks', () => {
	it('keeps the oldest of two equal streaks and ignores single matches', () => {
		const matches = [10, 10, -10, 10, 10].map((elo, i) => match(`2026-01-0${i + 1}T20:00Z`, elo));
		const { longestWinStreaks, longestLosingStreaks } = computeReplayRecords(matches, []);
		expect(longestWinStreaks).toMatchObject([
			{ playerId: 1, length: 2, from: matches[0].createdAt, ongoing: false }
		]);
		expect(longestLosingStreaks).toMatchObject([{ playerId: 2, length: 2 }]);
	});
});

describe('shots', () => {
	const comeback = match('2026-01-01T20:00Z', 40, { shots: shots('BBBB2aAAAAAAAAA2') });

	it('finds the deficit of the winner, a bounce being two cups', () => {
		const { biggestComebacks } = computeReplayRecords([comeback], []);
		expect(biggestComebacks).toEqual([{ matchId: comeback.id, value: 5 }]);
	});

	it('ignores a match whose winning cups are not all recorded', () => {
		const partial = match('2026-01-01T20:00Z', 40, { shots: shots('BBBAAAA') });
		expect(computeReplayRecords([partial], []).biggestComebacks).toEqual([]);
	});

	it('counts hits and misses in a row per player, a bounce being one hit', () => {
		const { mostHitsInARow, mostMissesInARow } = computeReplayRecords([comeback], []);
		expect(mostHitsInARow).toMatchObject([
			{ playerId: 1, length: 9 },
			{ playerId: 2, length: 4 }
		]);
		expect(mostMissesInARow).toMatchObject([{ playerId: 1, length: 1 }]);
	});

	it('never gives the loser a comeback', () => {
		expect(computePlayerRecords([comeback], [], 1).biggestComeback?.value).toBe(5);
		expect(computePlayerRecords([comeback], [], 2).biggestComeback).toBeNull();
	});
});

it('returns empty records without matches', () => {
	expect(Object.values(computeReplayRecords([], [])).every((list) => list.length === 0)).toBe(true);
	expect(Object.values(computePlayerRecords([], [], 1)).every((r) => r === null)).toBe(true);
});
