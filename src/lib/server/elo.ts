// Elo maths (docs/elo.md). Pure functions, no database access.
// ⚠ scripts/backfill-elo.js keeps its own copy of these formulas (it can't import $lib):
// change both together.

/** Rating points at stake: high on purpose, ratings move fast in a small group. */
export const K = 120;

/** Probability that a team rated `rating` beats a team rated `opponentRating` (0…1). */
export function expectedScore(rating: number, opponentRating: number): number {
	return 1 / (1 + Math.pow(10, (opponentRating - rating) / 400));
}

/** Average rating of a team; this is the rating used against the other team. */
export function teamRating(elos: number[]): number {
	return elos.reduce((sum, elo) => sum + elo, 0) / elos.length;
}

/** `0.6 + 0.4 × margin`: from 0.6 for the narrowest win to 1 for the clearest. */
function multiplier(margin: number): number {
	return 0.6 + 0.4 * margin;
}

/**
 * Elo change of one team after a single match (docs/elo.md §3).
 * The margin is the absolute cups-left difference, capped at 10.
 */
export function calculateMatchElo(
	playerElo: number,
	opponentElo: number,
	{
		didWin,
		playerCupsRemaining,
		opponentCupsRemaining,
		k = K
	}: {
		didWin: boolean;
		playerCupsRemaining: number; // 0..10
		opponentCupsRemaining: number; // 0..10
		k?: number;
	}
): number {
	const expected = expectedScore(playerElo, opponentElo);
	const outcome = didWin ? 1 : 0;
	// Equal cups remaining → 0 (multiplier 0.6); 10 cups difference → 1 (multiplier 1)
	const margin = Math.min(Math.abs(playerCupsRemaining - opponentCupsRemaining), 10) / 10;
	return Math.round(k * (outcome - expected) * multiplier(margin));
}

/**
 * Elo change of one team when a series ends (docs/features/best-of-series.md §5.2).
 * `margin` (0…1) comes from `seriesMargin` in `./series.ts`; it is 1 for a forfeit.
 * The swing is scaled by `√bestOf`: longer series weigh more, without one BO11
 * outweighing a whole season (BO1 → ×1, BO3 → ×1.73 … BO11 → ×3.32).
 */
export function calculateSeriesElo(
	teamElo: number,
	opponentElo: number,
	{ didWin, margin, bestOf, k = K }: { didWin: boolean; margin: number; bestOf: number; k?: number }
): number {
	const expected = expectedScore(teamElo, opponentElo);
	const outcome = didWin ? 1 : 0;
	const clamped = Math.min(Math.max(margin, 0), 1);
	return Math.round(Math.sqrt(bestOf) * k * (outcome - expected) * multiplier(clamped));
}

/** A finished game of a series, as the singles replay needs it. */
export type SeriesEloGame = {
	winnerTeam: 1 | 2;
	/** Cups each team had left; null (not stored) counts as 0. */
	team1Cups: number | null;
	team2Cups: number | null;
};

/**
 * Team 1's net Elo change if the series' finished games had been played as single matches,
 * in order, starting from the given team ratings (best-of-series §5.2, singles floor).
 * Team 2's change is the opposite.
 */
export function seriesSinglesReplay(
	team1Rating: number,
	team2Rating: number,
	games: SeriesEloGame[]
): number {
	let rating1 = team1Rating;
	let rating2 = team2Rating;
	let total = 0;
	for (const game of games) {
		const change = calculateMatchElo(rating1, rating2, {
			didWin: game.winnerTeam === 1,
			playerCupsRemaining: game.team1Cups ?? 0,
			opponentCupsRemaining: game.team2Cups ?? 0
		});
		total += change;
		rating1 += change;
		rating2 -= change;
	}
	return total;
}

/**
 * A series never counts for less than its games would have as single matches:
 * the winner gets at least the singles replay, the loser loses at least as much.
 */
export function applySinglesFloor(variation: number, singles: number, didWin: boolean): number {
	return didWin ? Math.max(variation, singles) : Math.min(variation, singles);
}
