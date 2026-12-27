// « Dates » mode of the Elo chart: one point per evening, and the scales that go with it.
import { timeDay, timeMonth } from 'd3-time';
import { eveningStart } from './evening';
import { entryDate } from './recent';
import type { RecentEntry } from './types';

export type EloEvening = {
	/** Noon that opens the evening: the x position. */
	date: Date;
	/** Elo before the first and after the last match of the evening. */
	open: number;
	close: number;
	/** Lowest and highest Elo reached, `open` included. */
	low: number;
	high: number;
	/** Games won and lost: a series counts each of its games. */
	wins: number;
	losses: number;
};

export type EloLinePoint = { date: Date; elo: number };

/** Minimum room for a label of the month axis. */
const MIN_TICK_SPACING_PX = 64;
const MONTH_STEPS = [1, 2, 3, 6, 12] as const;

/** Games won and lost in an entry, from the player's point of view. */
function entryGames(entry: RecentEntry): { wins: number; losses: number } {
	if (entry.kind === 'series') return { wins: entry.score.own, losses: entry.score.opponent };
	return entry.won ? { wins: 1, losses: 0 } : { wins: 0, losses: 1 };
}

/**
 * One item per evening played, oldest first. `entries` can be in any order.
 * A series moves the Elo once, when it ends; a missing variation counts as 0.
 */
export function buildEloEvenings(entries: RecentEntry[], startingElo: number): EloEvening[] {
	const sorted = [...entries].sort(
		(a, b) => +new Date(entryDate(a)) - +new Date(entryDate(b)) || a.id - b.id
	);
	const evenings: EloEvening[] = [];
	let elo = startingElo;

	for (const entry of sorted) {
		const date = eveningStart(entryDate(entry));
		let evening = evenings.at(-1);
		if (!evening || +evening.date !== +date) {
			evening = { date, open: elo, close: elo, low: elo, high: elo, wins: 0, losses: 0 };
			evenings.push(evening);
		}
		elo += entry.eloVariation ?? 0;
		evening.close = elo;
		evening.low = Math.min(evening.low, elo);
		evening.high = Math.max(evening.high, elo);
		const { wins, losses } = entryGames(entry);
		evening.wins += wins;
		evening.losses += losses;
	}
	return evenings;
}

/** From just before the first evening to `now`. `evenings` must not be empty. */
export function eloDateDomain(evenings: EloEvening[], now: Date): [Date, Date] {
	const first = evenings[0].date;
	const last = evenings[evenings.length - 1].date;
	const end = new Date(Math.max(+now, +timeDay.offset(last, 1)));
	const margin = Math.max(+first - +timeDay.offset(first, -1), (+end - +first) * 0.02);
	return [new Date(+first - margin), end];
}

/** Bounds rounded to 100, with the starting Elo always in view. */
export function eloValueDomain(evenings: EloEvening[], startingElo: number): [number, number] {
	const low = Math.min(startingElo, ...evenings.map((e) => e.low));
	const high = Math.max(startingElo, ...evenings.map((e) => e.high));
	return [Math.floor((low - 10) / 100) * 100, Math.ceil((high + 10) / 100) * 100];
}

/** Points of the step line: starting Elo, end of each evening, then flat to the end of the domain. */
export function eloLine(
	evenings: EloEvening[],
	[start, end]: [Date, Date],
	startingElo: number
): EloLinePoint[] {
	return [
		{ date: start, elo: startingElo },
		...evenings.map((e) => ({ date: e.date, elo: e.close })),
		{ date: end, elo: evenings[evenings.length - 1].close }
	];
}

/**
 * First of the month, every 1, 2, 3, 6 or 12 months: the smallest step that leaves enough room for
 * each label. A domain without any first of the month gets its first evening instead.
 */
export function monthTicks(
	evenings: EloEvening[],
	[start, end]: [Date, Date],
	width: number
): Date[] {
	const pxPerMs = width / (+end - +start);
	const fits = (ticks: Date[]) =>
		ticks.every((t, i) => i === 0 || (+t - +ticks[i - 1]) * pxPerMs >= MIN_TICK_SPACING_PX);

	let ticks: Date[] = [];
	for (const step of MONTH_STEPS) {
		ticks = timeMonth.every(step)!.range(start, end);
		if (fits(ticks)) break;
	}
	return ticks.length > 0 ? ticks : [evenings[0].date];
}
