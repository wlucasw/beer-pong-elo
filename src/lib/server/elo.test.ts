import { describe, expect, it } from 'vitest';
import { calculateMatchElo, calculateSeriesElo, expectedScore, teamRating } from './elo';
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
		winner: calculateSeriesElo(1000, 1000, { didWin: true, margin }),
		loser: calculateSeriesElo(1000, 1000, { didWin: false, margin })
	};
}

// docs/features/best-of-series.md §5.4 (K = 120, both teams at 1000)
describe('calculateSeriesElo (best-of-series §5.4 worked examples)', () => {
	it('BO3 won 2–0, games won 10–0 and 10–0 → ±60', () => {
		const r = seriesResult(3, [finishedGame(1, 1, 10, 0), finishedGame(2, 1, 10, 0)]);
		expect(r.margin).toBe(1);
		expect(r).toMatchObject({ winner: 60, loser: -60 });
	});

	it('BO3 won 2–0, cup differences +3 and +5 → ±53', () => {
		const r = seriesResult(3, [finishedGame(1, 1, 3, 0), finishedGame(2, 1, 5, 0)]);
		expect(r.margin).toBeCloseTo(0.7);
		expect(r).toMatchObject({ winner: 53, loser: -53 });
	});

	it('BO3 won 2–1, cup differences +4, −2, +3 → ±44', () => {
		const r = seriesResult(3, [
			finishedGame(1, 1, 4, 0),
			finishedGame(2, 2, 2, 0), // −2 for team 1
			finishedGame(3, 1, 3, 0)
		]);
		expect(r.margin).toBeCloseTo(1 / 3);
		expect(r).toMatchObject({ winner: 44, loser: -44 });
	});

	it('BO5 won 3–2, cup differences +1, −5, +2, −3, +1 (cups clamped to 0) → ±40', () => {
		const r = seriesResult(5, [
			finishedGame(1, 1, 1, 0),
			finishedGame(2, 2, 5, 0),
			finishedGame(3, 1, 2, 0),
			finishedGame(4, 2, 3, 0),
			finishedGame(5, 1, 1, 0)
		]);
		expect(r.margin).toBeCloseTo(1 / 6);
		expect(r).toMatchObject({ winner: 40, loser: -40 });
	});

	it('BO5, team 2 forfeits while leading 1–0 → ±60', () => {
		const r = seriesResult(5, [finishedGame(1, 2, 4, 0)], 2);
		expect(r.margin).toBe(1);
		expect(r).toMatchObject({ winner: 60, loser: -60 });
	});

	it('clamps an out-of-range margin', () => {
		expect(calculateSeriesElo(1000, 1000, { didWin: true, margin: 2 })).toBe(60);
		expect(calculateSeriesElo(1000, 1000, { didWin: true, margin: -1 })).toBe(36);
	});
});
