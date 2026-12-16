// Labels and colours of series screens (docs/features/best-of-series.md §3.3, §8).
// The side each team plays on comes from `teamOnSide` in ./series.ts only.
import type { Side } from './sides';
import type { SeriesSummary, SeriesTeam } from './types';
import { sideNameLabel } from './players';

/**
 * Colour of each team on series-level screens: the colours of game 1
 * (team 1 = side A blue, team 2 = side B red). Inside a game, sides keep their own colours.
 */
export const TEAM_COLOR: Record<SeriesTeam, Side> = { 1: 'A', 2: 'B' };

export const TEAMS: SeriesTeam[] = [1, 2];

/** « BO3 · Partie 2/3 » */
export function gameLabel(bestOf: number, gameNumber: number): string {
	return `BO${bestOf} · Partie ${gameNumber}/${bestOf}`;
}

export function teamPlayers(series: SeriesSummary, team: SeriesTeam) {
	return team === 1 ? series.team1 : series.team2;
}

/** « Ken & Noé » */
export function teamLabel(series: SeriesSummary, team: SeriesTeam): string {
	return sideNameLabel(teamPlayers(series, team).map((p) => p.name));
}

export function teamScore(series: SeriesSummary, team: SeriesTeam): number {
	return team === 1 ? series.score.team1 : series.score.team2;
}

export function teamElo(series: SeriesSummary, team: SeriesTeam): number | null {
	return team === 1 ? series.eloVariationTeam1 : series.eloVariationTeam2;
}

/**
 * Number of the game in progress, or of the next one, in an ongoing series:
 * every earlier game of an ongoing series is finished (reopen and forfeit keep it so).
 */
export function currentGameNumber(series: SeriesSummary): number {
	return series.score.team1 + series.score.team2 + 1;
}

/** « Victoire de Ken & Noé 2–1 », « … par forfait », or null while the series is ongoing. */
export function seriesResultLabel(series: SeriesSummary): string | null {
	if (series.status !== 'FINISHED' || !series.winnerTeam) return null;
	const winner = series.winnerTeam;
	const loser: SeriesTeam = winner === 1 ? 2 : 1;
	const label = `Victoire de ${teamLabel(series, winner)} ${teamScore(series, winner)}–${teamScore(series, loser)}`;
	return series.forfeit ? `${label} par forfait` : label;
}
