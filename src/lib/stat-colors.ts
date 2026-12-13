// Colour rules for stats (style guide §10): colour only results and notable deltas.
import { DELTA_NEUTRAL_BAND, WINRATE_NEUTRAL_BAND } from './constants';

/** Winrate (0–100): neutral within 50 ± band, green above, rose below. */
export function winrateClass(pct: number | null | undefined): string {
	if (pct === null || pct === undefined || !Number.isFinite(pct)) return '';
	if (pct >= 50 + WINRATE_NEUTRAL_BAND) return 'text-hit';
	if (pct <= 50 - WINRATE_NEUTRAL_BAND) return 'text-negative';
	return '';
}

/**
 * Delta in points, coloured from the player's point of view.
 * `higherIsBetter = false` for things like the opponents' accuracy against you.
 */
export function deltaTone(
	delta: number | null | undefined,
	higherIsBetter = true
): 'good' | 'bad' | 'neutral' {
	if (delta === null || delta === undefined || !Number.isFinite(delta)) return 'neutral';
	if (Math.abs(delta) < DELTA_NEUTRAL_BAND) return 'neutral';
	return delta > 0 === higherIsBetter ? 'good' : 'bad';
}

export const TONE_CLASS = { good: 'text-hit', bad: 'text-negative', neutral: '' } as const;

/** Elo variation: green with +, rose with −, neutral for 0. */
export function eloDeltaClass(delta: number | null | undefined): string {
	if (!delta) return '';
	return delta > 0 ? 'text-hit' : 'text-negative';
}
