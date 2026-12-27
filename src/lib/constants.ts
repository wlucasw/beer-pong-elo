/** Elo of a new player (`Player.elo` default in the Prisma schema). */
export const STARTING_ELO = 1000;

export const MIN_GAMES_FOR_CAREER_STAT = 5;
export const MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY = 8;

// Colour rules for stats (style guide §10)
/** Winrate within 50 ± this many points stays neutral. */
export const WINRATE_NEUTRAL_BAND = 5;
/** Deltas (Δ Préc., Δ WR, defense score) smaller than this many points stay neutral. */
export const DELTA_NEUTRAL_BAND = 2;

/** Evening list by default, and the « Habitués » quick action on the evening list page. */
export const REGULAR_PLAYERS: readonly string[] = [
	'Robin',
	'Amine',
	'Lucas',
	'Sandro',
	'Richard',
	'Ken',
	'MJ'
];
