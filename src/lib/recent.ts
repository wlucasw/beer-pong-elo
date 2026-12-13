import type { RecentEntry } from './types';

/** When a history entry happened: a match's start, or the end of a series. */
export function entryDate(entry: RecentEntry): string {
	return entry.kind === 'series' ? entry.endedAt : entry.createdAt;
}

/** Page an entry opens: the match recap, or the series page. */
export function entryHref(entry: RecentEntry): string {
	return entry.kind === 'series' ? `/series/${entry.id}` : `/match/${entry.id}/recap`;
}
