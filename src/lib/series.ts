// Best-of series rules (docs/features/best-of-series.md §3 and §5).
// Pure functions only, shared by the server and the pages: no database access.
import type { Side } from '$lib/sides';

/** Formats a series can have. A single match (« BO1 ») is not a series. */
export const BEST_OF_OPTIONS = [3, 5, 7, 9, 11] as const;
export type BestOf = (typeof BEST_OF_OPTIONS)[number];

/** The two fixed rosters of a series. Team 1 starts on side A (« Amine side »). */
export type SeriesTeam = 1 | 2;

/** What the series rules need to know about one game. */
export type SeriesGameResult = {
	gameNumber: number;
	status: string; // ONGOING | FINISHED | ABANDONED
	winnerA: boolean;
	winnerB: boolean;
	teamARemainingCups: number | null;
	teamBRemainingCups: number | null;
};

export type SeriesScore = { team1: number; team2: number };

export function isBestOf(value: unknown): value is BestOf {
	return BEST_OF_OPTIONS.includes(value as BestOf);
}

export function otherTeam(team: SeriesTeam): SeriesTeam {
	return team === 1 ? 2 : 1;
}

/** Games a team must win to take the series: 2 for a BO3 … 6 for a BO11. */
export function winsNeeded(bestOf: number): number {
	return (bestOf + 1) / 2;
}

/**
 * Which team plays on `side` in game `gameNumber`. Sides swap every game:
 * team 1 is on side A in odd games and on side B in even games (§3.3).
 * Use this and `sideOfTeam` for every side ↔ team mapping.
 */
export function teamOnSide(gameNumber: number, side: Side): SeriesTeam {
	const oddGame = gameNumber % 2 === 1;
	if (side === 'A') return oddGame ? 1 : 2;
	return oddGame ? 2 : 1;
}

/** Which side `team` plays on in game `gameNumber` (inverse of `teamOnSide`). */
export function sideOfTeam(gameNumber: number, team: SeriesTeam): Side {
	return teamOnSide(gameNumber, 'A') === team ? 'A' : 'B';
}

/** Winning team of a game, or null if the game isn't finished. */
export function gameWinner(game: SeriesGameResult): SeriesTeam | null {
	if (game.status !== 'FINISHED') return null;
	if (game.winnerA) return teamOnSide(game.gameNumber, 'A');
	if (game.winnerB) return teamOnSide(game.gameNumber, 'B');
	return null;
}

/** Cups `team` had left at the end of a game, or null when they weren't stored. */
export function cupsLeft(game: SeriesGameResult, team: SeriesTeam): number | null {
	return sideOfTeam(game.gameNumber, team) === 'A'
		? game.teamARemainingCups
		: game.teamBRemainingCups;
}

/** Finished games won by each team. Ongoing and abandoned games don't count. */
export function seriesScore(games: SeriesGameResult[]): SeriesScore {
	const score: SeriesScore = { team1: 0, team2: 0 };
	for (const game of games) {
		const winner = gameWinner(game);
		if (winner === 1) score.team1++;
		else if (winner === 2) score.team2++;
	}
	return score;
}

/** Team that has won the series on the games, or null while it's undecided. */
export function seriesWinner(bestOf: number, score: SeriesScore): SeriesTeam | null {
	const needed = winsNeeded(bestOf);
	if (score.team1 >= needed) return 1;
	if (score.team2 >= needed) return 2;
	return null;
}

/** True once a team has won `winsNeeded(bestOf)` games. */
export function isDecided(bestOf: number, score: SeriesScore): boolean {
	return seriesWinner(bestOf, score) !== null;
}

export type SeriesMargin = { gamesMargin: number; cupsMargin: number; margin: number };

/**
 * How clear the series win was, from 0 to 1 (§5.2):
 * half from the games score, half from the cups left, both seen from the winner.
 * A forfeit always gives a margin of 1 (§5.3), so giving up never costs fewer points.
 *
 * The cups difference is signed and summed over the finished games, then clamped at 0:
 * a team that wins the series while losing on cups gets no cup bonus.
 * A finished game without stored cups counts as a difference of 0.
 */
export function seriesMargin({
	bestOf,
	games,
	winnerTeam,
	forfeit = false
}: {
	bestOf: number;
	games: SeriesGameResult[];
	winnerTeam: SeriesTeam;
	forfeit?: boolean;
}): SeriesMargin {
	if (forfeit) return { gamesMargin: 1, cupsMargin: 1, margin: 1 };

	const loserTeam = otherTeam(winnerTeam);
	const score = seriesScore(games);
	const winnerWins = winnerTeam === 1 ? score.team1 : score.team2;
	const loserWins = winnerTeam === 1 ? score.team2 : score.team1;
	const gamesMargin = clamp01((winnerWins - loserWins) / winsNeeded(bestOf));

	const finished = games.filter((game) => game.status === 'FINISHED');
	let cupsDiff = 0;
	for (const game of finished) {
		const own = cupsLeft(game, winnerTeam);
		const their = cupsLeft(game, loserTeam);
		if (own !== null && their !== null) cupsDiff += own - their;
	}
	const cupsMargin = finished.length ? clamp01(cupsDiff / (10 * finished.length)) : 0;

	return { gamesMargin, cupsMargin, margin: 0.5 * gamesMargin + 0.5 * cupsMargin };
}

function clamp01(value: number): number {
	return Math.min(Math.max(value, 0), 1);
}
