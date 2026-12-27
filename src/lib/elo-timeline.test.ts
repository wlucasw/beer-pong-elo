import { describe, expect, it } from 'vitest';
import {
	buildEloEvenings,
	eloDateDomain,
	eloLine,
	eloValueDomain,
	monthTicks,
	type EloEvening
} from './elo-timeline';
import { eveningStart } from './evening';
import type { RecentEntry } from './types';

const START = 1000;

/** `at` is a local time (no time zone suffix). */
function match(id: number, at: string, eloVariation: number | null): RecentEntry {
	const won = (eloVariation ?? 0) > 0;
	return { kind: 'match', id, createdAt: at, opponents: [], won, eloVariation };
}

function series(id: number, at: string, own: number, opponent: number, elo: number): RecentEntry {
	return {
		kind: 'series',
		id,
		endedAt: at,
		bestOf: 3,
		score: { own, opponent },
		forfeit: false,
		opponents: [],
		won: own > opponent,
		eloVariation: elo
	};
}

function eveningsAt(...dates: string[]): EloEvening[] {
	return buildEloEvenings(
		dates.map((date, i) => match(i + 1, date, 10)),
		START
	);
}

describe('eveningStart', () => {
	it.each([
		['2026-12-21T12:00', '2026-12-21T12:00'],
		['2026-12-21T23:00', '2026-12-21T12:00'],
		['2026-12-22T02:00', '2026-12-21T12:00'],
		['2026-12-22T11:59', '2026-12-21T12:00'],
		['2027-01-01T01:00', '2026-12-31T12:00']
	])('%s belongs to the evening of %s', (date, start) => {
		expect(eveningStart(date)).toEqual(new Date(start));
	});
});

describe('buildEloEvenings', () => {
	const entries = [
		match(1, '2026-12-21T22:00', 40),
		match(2, '2026-12-21T23:00', 60),
		match(3, '2026-12-22T02:00', -120),
		match(4, '2026-12-22T12:00', 5)
	];

	it('groups by evening and keeps the lowest and highest Elo', () => {
		const [first, second, ...rest] = buildEloEvenings(entries, START);
		expect(first).toMatchObject({ open: 1000, close: 980, low: 980, high: 1100 });
		expect(first).toMatchObject({ wins: 2, losses: 1 });
		expect(second).toMatchObject({ open: 980, close: 985, low: 980, high: 985 });
		expect(rest).toEqual([]);
	});

	it('does not depend on the order of the entries', () => {
		expect(buildEloEvenings([...entries].reverse(), START)).toEqual(
			buildEloEvenings(entries, START)
		);
	});

	it('counts every game of a series but moves the Elo once', () => {
		const [evening] = buildEloEvenings([series(1, '2026-12-21T23:00', 2, 1, 30)], START);
		expect(evening).toMatchObject({ open: 1000, close: 1030, wins: 2, losses: 1 });
	});

	it('counts a missing variation as 0', () => {
		expect(buildEloEvenings([match(1, '2026-12-21T23:00', null)], START)[0].close).toBe(START);
	});

	it('returns nothing without entries', () => {
		expect(buildEloEvenings([], START)).toEqual([]);
	});
});

describe('scales', () => {
	it('rounds the Elo bounds to 100 around the starting Elo', () => {
		expect(eloValueDomain(eveningsAt('2026-12-21T23:00'), START)).toEqual([900, 1100]);
	});

	it('draws a flat line from the last evening to now', () => {
		const evenings = eveningsAt('2026-12-01T23:00');
		const now = new Date('2026-12-27T20:00');
		const domain = eloDateDomain(evenings, now);
		expect(domain[1]).toEqual(now);
		expect(eloLine(evenings, domain, START).map((p) => p.elo)).toEqual([1000, 1010, 1010]);
	});

	it.each([280, 600, 1200])('leaves at least 64px per month label at %ipx', (width) => {
		const evenings = eveningsAt('2025-10-15T22:00');
		const domain = eloDateDomain(evenings, new Date('2026-12-27T20:00'));
		const ticks = monthTicks(evenings, domain, width);
		const px = (d: Date) => ((+d - +domain[0]) / (+domain[1] - +domain[0])) * width;
		expect(ticks.length).toBeGreaterThan(1);
		ticks.slice(1).forEach((t, i) => expect(px(t) - px(ticks[i])).toBeGreaterThanOrEqual(64));
	});

	it('labels the first evening when no month starts in the domain', () => {
		const evenings = eveningsAt('2026-12-21T23:00');
		const domain = eloDateDomain(evenings, new Date('2026-12-23T20:00'));
		expect(monthTicks(evenings, domain, 300)).toEqual([evenings[0].date]);
	});
});
