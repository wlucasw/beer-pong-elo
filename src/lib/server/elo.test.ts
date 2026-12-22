import { describe, expect, it } from 'vitest';
import {
	applySinglesFloor,
	calculateMatchElo,
	calculateSeriesElo,
	expectedScore,
	seriesSinglesReplay,
	teamRating
} from './elo';
import { seriesMargin, seriesScore, seriesWinner, type SeriesGameResult } from '$lib/series';
import { finishedGame } from '$lib/test-helpers';

/** Winner's and loser's change for a single match, as the end endpoint computes them. */
function matchResult(winnerElo: number, loserElo: number, winnerLeft: number, loserLeft: number) {
	return {
		winner: calculateMatchElo(winnerElo, loserElo, {
			didWin: true,
			playerCupsRemaining: winnerLeft,
			opponentCupsRemaining: loserLeft
		}),
		loser: calculateMatchElo(loserElo, winnerElo, {
			didWin: false,
			playerCupsRemaining: loserLeft,
			opponentCupsRemaining: winnerLeft
		})
	};
}

describe('expectedScore', () => {
	it('is 0.5 between equal ratings and symmetric', () => {
		expect(expectedScore(1000, 1000)).toBe(0.5);
		expect(expectedScore(900, 1100) + expectedScore(1100, 900)).toBeCloseTo(1);
		expect(expectedScore(900, 1100)).toBeCloseTo(0.24, 2);
	});
});

// docs/elo.md §4: the move to src/lib/server/elo.ts must not change any of these
describe('calculateMatchElo (docs/elo.md worked examples)', () => {
	it.each([
		['1000 vs 1000, win 1 cup to 0', 1000, 1000, 1, 0, 38],
		['1000 vs 1000, win 4 cups to 0', 1000, 1000, 4, 0, 46],
		['1000 vs 1000, win 10 cups to 0', 1000, 1000, 10, 0, 60],
		['1000 vs 1000, quick end with equal cups', 1000, 1000, 3, 3, 36],
		['900 beats 1100, 3 cups to 0', 900, 1100, 3, 0, 66],
		['1100 beats 900, 3 cups to 0', 1100, 900, 3, 0, 21]
	])('%s → ±%i', (_label, winnerElo, loserElo, winnerLeft, loserLeft, points) => {
		expect(matchResult(winnerElo, loserElo, winnerLeft, loserLeft)).toEqual({
			winner: points,
			loser: -points
		});
	});

	it('2 vs 2: {1000, 1100} beats {1000, 1000} 4 cups to 0 → ±39', () => {
		const sideA = teamRating([1000, 1100]);
		const sideB = teamRating([1000, 1000]);
		expect(sideA).toBe(1050);
		expect(matchResult(sideA, sideB, 4, 0)).toEqual({ winner: 39, loser: -39 });
	});

	it('caps the margin at 10 cups', () => {
		expect(matchResult(1000, 1000, 15, 0).winner).toBe(60);
	});
});

/** Winner's and loser's change at the end of a series between two 1000-rated teams. */
function seriesResult(bestOf: number, games: SeriesGameResult[], forfeitBy?: 1 | 2) {
	const winnerTeam = forfeitBy
		? forfeitBy === 1
			? 2
			: 1
		: seriesWinner(bestOf, seriesScore(games));
	if (!winnerTeam) throw new Error('series not decided');
	const { margin } = seriesMargin({ bestOf, games, winnerTeam, forfeit: !!forfeitBy });
	return {
		margin,
		winner: calculateSeriesElo(1000, 1000, { didWin: true, margin, bestOf }),
		loser: calculateSeriesElo(1000, 1000, { didWin: false, margin, bestOf })
	};
}

// docs/features/best-of-series.md §5.4 (K = 120, both teams at 1000, swing × √bestOf)
describe('calculateSeriesElo (best-of-series §5.4 worked examples)', () => {
	it('BO3 won 2–0, games won 10–0 and 10–0 → ±104', () => {
		const r = seriesResult(3, [finishedGame(1, 1, 10, 0), finishedGame(2, 1, 10, 0)]);
		expect(r.margin).toBe(1);
		expect(r).toMatchObject({ winner: 104, loser: -104 });
	});

	it('BO3 won 2–0, cup differences +3 and +5 → ±91', () => {
		const r = seriesResult(3, [finishedGame(1, 1, 3, 0), finishedGame(2, 1, 5, 0)]);
		expect(r.margin).toBeCloseTo(0.7);
		expect(r).toMatchObject({ winner: 91, loser: -91 });
	});

	it('BO3 won 2–1, cup differences +4, −2, +3 → ±76', () => {
		const r = seriesResult(3, [
			finishedGame(1, 1, 4, 0),
			finishedGame(2, 2, 2, 0), // −2 for team 1
			finishedGame(3, 1, 3, 0)
		]);
		expect(r.margin).toBeCloseTo(1 / 3);
		expect(r).toMatchObject({ winner: 76, loser: -76 });
	});

	it('BO5 won 3–2, cup differences +1, −5, +2, −3, +1 (cups clamped to 0) → ±89', () => {
		const r = seriesResult(5, [
			finishedGame(1, 1, 1, 0),
			finishedGame(2, 2, 5, 0),
			finishedGame(3, 1, 2, 0),
			finishedGame(4, 2, 3, 0),
			finishedGame(5, 1, 1, 0)
		]);
		expect(r.margin).toBeCloseTo(1 / 6);
		expect(r).toMatchObject({ winner: 89, loser: -89 });
	});

	it('BO5, team 2 forfeits while leading 1–0 → ±134', () => {
		const r = seriesResult(5, [finishedGame(1, 2, 4, 0)], 2);
		expect(r.margin).toBe(1);
		expect(r).toMatchObject({ winner: 134, loser: -134 });
	});

	it('clamps an out-of-range margin', () => {
		expect(calculateSeriesElo(1000, 1000, { didWin: true, margin: 2, bestOf: 3 })).toBe(104);
		expect(calculateSeriesElo(1000, 1000, { didWin: true, margin: -1, bestOf: 3 })).toBe(62);
	});

	it('scales the swing by √bestOf, BO1 matching a single match', () => {
		for (const [elo, opponent] of [
			[1000, 1000],
			[1200, 1000],
			[950, 1130]
		]) {
			for (const didWin of [true, false]) {
				expect(calculateSeriesElo(elo, opponent, { didWin, margin: 1, bestOf: 1 })).toBe(
					calculateMatchElo(elo, opponent, {
						didWin,
						playerCupsRemaining: didWin ? 10 : 0,
						opponentCupsRemaining: didWin ? 0 : 10
					})
				);
			}
		}
		expect(calculateSeriesElo(1000, 1000, { didWin: true, margin: 1, bestOf: 11 })).toBe(199);
	});
});

// Singles floor: a series never counts for less than its games played as single matches
describe('seriesSinglesReplay and applySinglesFloor', () => {
	it('replays the games in order, ratings moving after each game', () => {
		// 1000 vs 1000: +60 (10–0), then 1060 vs 940 → +40 (10–0)
		const games = [
			{ winnerTeam: 1 as const, team1Cups: 10, team2Cups: 0 },
			{ winnerTeam: 1 as const, team1Cups: 10, team2Cups: 0 }
		];
		expect(seriesSinglesReplay(1000, 1000, games)).toBe(100);
	});

	it('counts missing cups as 0 (narrowest margin)', () => {
		expect(
			seriesSinglesReplay(1000, 1000, [{ winnerTeam: 2, team1Cups: null, team2Cups: null }])
		).toBe(-36);
	});

	it('lifts an underdog who wins a BO3 2–1 to the singles total', () => {
		// 845 vs 1268: lose 0–10, then win 9–0 and 10–0
		const games = [
			{ winnerTeam: 2 as const, team1Cups: 0, team2Cups: 10 },
			{ winnerTeam: 1 as const, team1Cups: 9, team2Cups: 0 },
			{ winnerTeam: 1 as const, team1Cups: 10, team2Cups: 0 }
		];
		// margin: games 0.5, cups (−10 + 9 + 10) / 30 = 0.3 → 0.4
		const series1 = calculateSeriesElo(845, 1268, { didWin: true, margin: 0.4, bestOf: 3 });
		const series2 = calculateSeriesElo(1268, 845, { didWin: false, margin: 0.4, bestOf: 3 });
		const singles = seriesSinglesReplay(845, 1268, games);
		expect(series1).toBeLessThan(singles);
		expect(applySinglesFloor(series1, singles, true)).toBe(singles);
		expect(applySinglesFloor(series2, -singles, false)).toBe(-singles);
	});

	it('keeps the series value when it is already bigger', () => {
		expect(applySinglesFloor(104, 100, true)).toBe(104);
		expect(applySinglesFloor(-104, -100, false)).toBe(-104);
	});
});
