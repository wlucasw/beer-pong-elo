import { describe, expect, it } from 'vitest';
import {
	cupsLeft,
	gameWinner,
	isBestOf,
	isDecided,
	seriesMargin,
	seriesScore,
	seriesWinner,
	sideOfTeam,
	teamOnSide,
	winsNeeded
} from './series';
import { finishedGame, unfinishedGame } from './test-helpers';

describe('winsNeeded', () => {
	it.each([
		[3, 2],
		[5, 3],
		[7, 4],
		[9, 5],
		[11, 6]
	])('BO%i needs %i wins', (bestOf, wins) => {
		expect(winsNeeded(bestOf)).toBe(wins);
	});
});

describe('isBestOf', () => {
	it('accepts odd formats from 3 to 11 only', () => {
		expect([3, 5, 7, 9, 11].every(isBestOf)).toBe(true);
		expect([1, 2, 4, 13, 3.5, '3', null].some(isBestOf)).toBe(false);
	});
});

describe('teamOnSide / sideOfTeam (sides swap every game)', () => {
	it.each([
		[1, 1, 2],
		[2, 2, 1],
		[3, 1, 2],
		[4, 2, 1]
	])('game %i: team %i on side A, team %i on side B', (game, onA, onB) => {
		expect(teamOnSide(game, 'A')).toBe(onA);
		expect(teamOnSide(game, 'B')).toBe(onB);
		expect(sideOfTeam(game, onA as 1 | 2)).toBe('A');
		expect(sideOfTeam(game, onB as 1 | 2)).toBe('B');
	});
});

describe('gameWinner / cupsLeft', () => {
	it('maps the winning side to its team in an even game', () => {
		const game = finishedGame(2, 1, 3, 0); // team 1 plays on side B in game 2
		expect(game.winnerB).toBe(true);
		expect(gameWinner(game)).toBe(1);
		expect(cupsLeft(game, 1)).toBe(3);
		expect(cupsLeft(game, 2)).toBe(0);
	});

	it('has no winner for an unfinished game', () => {
		expect(gameWinner(unfinishedGame(1))).toBeNull();
		expect(gameWinner({ ...finishedGame(1, 1, 2, 0), status: 'ABANDONED' })).toBeNull();
	});
});

describe('seriesScore / isDecided', () => {
	it('counts finished games only', () => {
		const games = [
			finishedGame(1, 1, 2, 0),
			finishedGame(2, 2, 4, 0),
			unfinishedGame(3, 'ABANDONED'),
			unfinishedGame(4)
		];
		expect(seriesScore(games)).toEqual({ team1: 1, team2: 1 });
	});

	it('a BO5 at 2–2 is not decided; 3–2 is', () => {
		const twoAll = [
			finishedGame(1, 1, 1, 0),
			finishedGame(2, 2, 1, 0),
			finishedGame(3, 1, 1, 0),
			finishedGame(4, 2, 1, 0)
		];
		expect(seriesScore(twoAll)).toEqual({ team1: 2, team2: 2 });
		expect(isDecided(5, seriesScore(twoAll))).toBe(false);
		expect(seriesWinner(5, seriesScore(twoAll))).toBeNull();

		const decided = [...twoAll, finishedGame(5, 2, 1, 0)];
		expect(isDecided(5, seriesScore(decided))).toBe(true);
		expect(seriesWinner(5, seriesScore(decided))).toBe(2);
	});

	it('a BO3 is decided at 2–0', () => {
		const score = seriesScore([finishedGame(1, 1, 1, 0), finishedGame(2, 1, 1, 0)]);
		expect(seriesWinner(3, score)).toBe(1);
	});
});

describe('seriesMargin', () => {
	it('clamps a negative cups difference to 0', () => {
		const games = [finishedGame(1, 1, 1, 0), finishedGame(2, 2, 9, 0), finishedGame(3, 1, 1, 0)];
		const m = seriesMargin({ bestOf: 3, games, winnerTeam: 1 });
		expect(m.cupsMargin).toBe(0);
		expect(m.gamesMargin).toBe(0.5);
		expect(m.margin).toBe(0.25);
	});

	it('gives 1 for a forfeit, whatever the score', () => {
		const games = [finishedGame(1, 2, 10, 0), finishedGame(2, 2, 10, 0)];
		expect(seriesMargin({ bestOf: 7, games, winnerTeam: 1, forfeit: true })).toEqual({
			gamesMargin: 1,
			cupsMargin: 1,
			margin: 1
		});
	});

	it('forfeit before any finished game: no cups margin needed', () => {
		const m = seriesMargin({ bestOf: 3, games: [unfinishedGame(1)], winnerTeam: 2, forfeit: true });
		expect(m.margin).toBe(1);
	});

	it('uses only finished games for the cups average', () => {
		const games = [
			finishedGame(1, 1, 10, 0),
			finishedGame(2, 1, 10, 0),
			unfinishedGame(3, 'ABANDONED')
		];
		expect(seriesMargin({ bestOf: 5, games, winnerTeam: 1 }).cupsMargin).toBe(1);
	});

	it('counts a finished game without stored cups as a difference of 0', () => {
		const noCups = {
			...finishedGame(2, 1, 0, 0),
			teamARemainingCups: null,
			teamBRemainingCups: null
		};
		const m = seriesMargin({
			bestOf: 3,
			games: [finishedGame(1, 1, 10, 0), noCups],
			winnerTeam: 1
		});
		expect(m.cupsMargin).toBe(0.5);
	});
});
