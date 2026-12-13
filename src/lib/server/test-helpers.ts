// Builders shared by the series and Elo unit tests.
import { sideOfTeam, type SeriesGameResult, type SeriesTeam } from './series';

/**
 * A finished game of a series, won by `winner` with `winnerLeft` cups left
 * against `loserLeft`. Sides follow the series swap rule.
 */
export function finishedGame(
	gameNumber: number,
	winner: SeriesTeam,
	winnerLeft: number,
	loserLeft: number
): SeriesGameResult {
	const winnerSide = sideOfTeam(gameNumber, winner);
	return {
		gameNumber,
		status: 'FINISHED',
		winnerA: winnerSide === 'A',
		winnerB: winnerSide === 'B',
		teamARemainingCups: winnerSide === 'A' ? winnerLeft : loserLeft,
		teamBRemainingCups: winnerSide === 'B' ? winnerLeft : loserLeft
	};
}

/** A game that isn't finished (ongoing or abandoned). */
export function unfinishedGame(gameNumber: number, status = 'ONGOING'): SeriesGameResult {
	return {
		gameNumber,
		status,
		winnerA: false,
		winnerB: false,
		teamARemainingCups: null,
		teamBRemainingCups: null
	};
}
