import type { RecentEntry, RecordSource } from './types';

/** When a history entry happened: a match's start, or the end of a series. */
export function entryDate(entry: RecentEntry): string {
	return entry.kind === 'series' ? entry.endedAt : entry.createdAt;
}

/** Page an entry opens: the match recap, or the series page. */
export function entryHref(entry: RecordSource): string {
	return entry.kind === 'series' ? `/series/${entry.id}` : `/match/${entry.id}/recap`;
}

/**
 * Result of a history entry from the player's point of view:
 * « Victoire », or for a series « Victoire 2–1 », « Défaite 1–2 · forfait ».
 */
export function entryResultLabel(entry: RecentEntry): string {
	const result = entry.won ? 'Victoire' : 'Défaite';
	if (entry.kind === 'match') return result;
	const score = `${result} ${entry.score.own}–${entry.score.opponent}`;
	return entry.forfeit ? `${score} · forfait` : score;
}
