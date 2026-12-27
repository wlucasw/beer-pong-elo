# Elo chart: readable « Dates » mode

Spec for Claude Code. Scope: the « Dates » mode of « Elo au fil du temps » on the player page (`EloChart`, `xMode = 'date'`). The « Parties » mode, the API and the database don't change.

Read `EloChart.svelte`, `HistoryPage.svelte` (`getSessionKey`) and `src/lib/format.ts` before you start. This spec was written from the documentation, not from the code.

## 1. What is wrong today

| Symptom | Cause |
| --- | --- |
| Vertical spikes, impossible to follow | One point per match. All the matches of an evening fall within a few hours, which is about 1px on an axis covering 14 months. |
| Long diagonals between evenings | Straight lines join the points, as if the Elo drifted for weeks. It only changes when a match ends. |
| Several white dots at once on hover | Many points share almost the same x, so the hover can't single one out. |
| « 01/01 », « 01/04 »: which year? | The tick labels have no year, though the data covers more than one. |
| Heavy grey area | The fill starts at the bottom of the axis (about 750), which means nothing for an Elo. |

## 2. Target

**One point per evening instead of one per match.** An evening runs from noon to noon, as on the history page.

- **Step line** (`curveStepAfter`, amber, 2px): the Elo at the end of each evening, flat until the next one.
- **Range bar** behind the line (amber at 35 %, 5px wide, 3px on phone): from the lowest to the highest Elo reached during the evening. This keeps the swings visible without the spikes.
- **Start and end:** the line starts at 1 000 just before the first evening and runs flat to today, ending with a dot at the current Elo.
- **No area fill** in this mode. Keep the dashed reference line at 1 000.
- **X axis:** first of the month, labels « nov. », « janv. 2026 » (year on January), at least 64px per label.
- **Y axis:** bounds rounded to 100, with 1 000 always in view.
- **Hover / tap:** exactly one evening is selected, the nearest one, with one dot, one vertical line and this tooltip:

```
Soirée du 21 au 22 déc. 2026
1 054 → 1 124  +70
5 parties · 3–2
Min. 1 054 · Max. 1 190
```

The opponents are no longer in the tooltip in this mode, because an evening has several matches. They stay in « Parties » mode.

## 3. Files

| File | Change |
| --- | --- |
| `src/lib/evening.ts` | New: `eveningStart()`, the noon-to-noon rule |
| `src/lib/elo-timeline.ts` | New: groups matches into evenings |
| `src/lib/components/app/charts/EloDateChart.svelte` | New: the chart |
| `src/lib/components/app/charts/EloChart.svelte` | Render `EloDateChart` when `xMode === 'date'`; delete the date-only code left unused |
| `src/lib/pages/HistoryPage.svelte` | Make `getSessionKey` use `eveningStart()`, so the rule exists once. Its keys and output must not change; if that isn't simple, leave it and say so. |

The `EloChart` props stay the same, so `PlayerPage` needs no change.

### 3.1 `src/lib/evening.ts`

```ts
/** Noon (local time) that opens the evening a date belongs to. An evening runs from noon to noon. */
export function eveningStart(date: Date | string): Date {
	const d = new Date(date);
	const day = d.getHours() < 12 ? d.getDate() - 1 : d.getDate();
	return new Date(d.getFullYear(), d.getMonth(), day, 12);
}
```

### 3.2 `src/lib/elo-timeline.ts`

```ts
import { eveningStart } from './evening';

export type EloMatch = {
	id: number;
	createdAt: string | Date;
	won: boolean;
	eloVariation: number | null;
};

export type EloEvening = {
	/** Noon that opens the evening: the x position. */
	date: Date;
	/** Elo before the first and after the last match of the evening. */
	open: number;
	close: number;
	/** Lowest and highest Elo reached, `open` included. */
	low: number;
	high: number;
	wins: number;
	losses: number;
};

/** One entry per evening played, oldest first. `matches` can be in any order. */
export function buildEloEvenings(matches: EloMatch[], startingElo = 1000): EloEvening[] {
	const sorted = [...matches].sort(
		(a, b) => +new Date(a.createdAt) - +new Date(b.createdAt) || a.id - b.id
	);
	const evenings: EloEvening[] = [];
	let elo = startingElo;

	for (const match of sorted) {
		const date = eveningStart(match.createdAt);
		let evening = evenings.at(-1);
		if (!evening || +evening.date !== +date) {
			evening = { date, open: elo, close: elo, low: elo, high: elo, wins: 0, losses: 0 };
			evenings.push(evening);
		}
		elo += match.eloVariation ?? 0;
		evening.close = elo;
		evening.low = Math.min(evening.low, elo);
		evening.high = Math.max(evening.high, elo);
		if (match.won) evening.wins += 1;
		else evening.losses += 1;
	}
	return evenings;
}
```

A match with `eloVariation = null` counts as 0, as today. Use `RecentMatch` from `$lib/types` instead of `EloMatch` if its fields match.

### 3.3 `src/lib/components/app/charts/EloDateChart.svelte`

This component was built and rendered with LayerChart 2.17.2 and Svelte 5.

```svelte
<script lang="ts">
	import { Axis, Chart, Highlight, Layer, Spline, Tooltip } from 'layerchart';
	import { scaleTime } from 'd3-scale';
	import { curveStepAfter } from 'd3-shape';
	import { timeMonth } from 'd3-time';
	import { buildEloEvenings, type EloEvening, type EloMatch } from '$lib/elo-timeline';
	import { formatElo, formatEvening, formatSigned } from '$lib/format';

	let { matches, startingElo = 1000 }: { matches: EloMatch[]; startingElo?: number } = $props();

	const DAY = 86_400_000;
	const evenings = $derived(buildEloEvenings(matches, startingElo));

	// The line starts at the starting Elo just before the first evening and runs flat to today.
	const domain = $derived.by((): [Date, Date] => {
		const first = +evenings[0].date;
		const end = Math.max(Date.now(), +evenings[evenings.length - 1].date + DAY);
		return [new Date(first - Math.max(DAY, (end - first) * 0.02)), new Date(end)];
	});
	const line = $derived([
		{ date: domain[0], elo: startingElo },
		...evenings.map((e) => ({ date: e.date, elo: e.close })),
		{ date: domain[1], elo: evenings[evenings.length - 1].close }
	]);

	// Round to 100 so the axis has whole hundreds, and always keep the starting Elo in view.
	const yDomain = $derived([
		Math.floor((Math.min(startingElo, ...evenings.map((e) => e.low)) - 10) / 100) * 100,
		Math.ceil((Math.max(startingElo, ...evenings.map((e) => e.high)) + 10) / 100) * 100
	]);

	/** First of the month, every 1, 2, 3, 6 or 12 months: at least 64px per label. */
	function monthTicks(width: number): Date[] {
		const [start, end] = domain;
		const max = Math.max(2, Math.floor(width / 64));
		for (const step of [1, 2, 3, 6, 12]) {
			const ticks = timeMonth.every(step)!.range(start, end);
			if (ticks.length <= max) return ticks.length > 0 ? ticks : [evenings[0].date];
		}
		return timeMonth.every(12)!.range(start, end);
	}

	const month = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
	const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
	/** « oct. », and the year on January: « janv. 2026 ». */
	function formatTick(date: Date): string {
		if (date.getDate() !== 1) return dayMonth.format(date);
		return date.getMonth() === 0
			? `${month.format(date)} ${date.getFullYear()}`
			: month.format(date);
	}

	const changeClass = (v: number) => (v > 0 ? 'text-hit' : v < 0 ? 'text-negative' : '');
</script>

{#if evenings.length > 0}
	<div class="h-64 w-full">
		<Chart
			data={evenings}
			x="date"
			y="close"
			xScale={scaleTime()}
			xDomain={domain}
			{yDomain}
			padding={{ top: 8, right: 12, bottom: 24, left: 44 }}
			tooltipContext={{ mode: 'bisect-x' }}
		>
			{#snippet children({ context })}
				<Layer type="svg">
					<Axis
						placement="left"
						grid={{ class: 'stroke-border' }}
						ticks={6}
						tickMarks={false}
						format={(v: number) => formatElo(v)}
						tickLabelProps={{ class: 'fill-muted-foreground text-xs tabular-nums' }}
					/>
					<Axis
						placement="bottom"
						ticks={monthTicks(context.width)}
						tickMarks={false}
						format={formatTick}
						tickLabelProps={{ class: 'fill-muted-foreground text-xs' }}
					/>

					<!-- Starting Elo -->
					<line
						x1={0}
						x2={context.width}
						y1={context.yScale(startingElo)}
						y2={context.yScale(startingElo)}
						stroke="var(--chart-5)"
						stroke-dasharray="4 4"
					/>

					<!-- Lowest to highest Elo of each evening -->
					{#each evenings as evening (+evening.date)}
						<line
							x1={context.xScale(evening.date)}
							x2={context.xScale(evening.date)}
							y1={context.yScale(evening.low)}
							y2={context.yScale(evening.high)}
							stroke="var(--chart-1)"
							stroke-opacity="0.35"
							stroke-width={context.width < 480 ? 3 : 5}
						/>
					{/each}

					<Spline
						data={line}
						x="date"
						y="elo"
						curve={curveStepAfter}
						stroke="var(--chart-1)"
						strokeWidth={2}
					/>

					<!-- Current Elo -->
					<circle
						cx={context.xScale(domain[1])}
						cy={context.yScale(evenings[evenings.length - 1].close)}
						r="4"
						fill="var(--chart-1)"
						stroke="var(--card)"
						stroke-width="2"
					/>

					<Highlight
						lines={{ stroke: 'var(--muted-foreground)', 'stroke-dasharray': '2 3' }}
						points={{ r: 5, fill: 'var(--chart-1)', stroke: 'var(--card)', strokeWidth: 2 }}
						motion="none"
					/>
				</Layer>

				<Tooltip.Root variant="none">
					{#snippet children({ data }: { data: EloEvening })}
						{@const change = data.close - data.open}
						{@const games = data.wins + data.losses}
						<div class="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
							<p class="text-muted-foreground">{formatEvening(data.date)}</p>
							<p class="mt-1 text-sm font-semibold tabular-nums">
								{formatElo(data.open)} → {formatElo(data.close)}
								<span class={changeClass(change)}>{formatSigned(change)}</span>
							</p>
							<p class="mt-1 tabular-nums">
								{games}
								{games > 1 ? 'parties' : 'partie'} · {data.wins}–{data.losses}
							</p>
							<p class="text-muted-foreground tabular-nums">
								Min. {formatElo(data.low)} · Max. {formatElo(data.high)}
							</p>
						</div>
					{/snippet}
				</Tooltip.Root>
			{/snippet}
		</Chart>
	</div>
{/if}
```

### 3.4 Adapt to the project

- **LayerChart version:** check the installed one. If a prop differs, follow the usage in the current `EloChart.svelte`. Don't upgrade the library for this.
- **Wrapper:** keep the shadcn `Chart.Container` and the height that `EloChart` uses today, instead of the `h-64` div, so switching modes doesn't move the page.
- **Formatting:** use the helpers in `$lib/format`. Check what `formatEvening` expects: here it receives the noon that opens the evening. Reuse an existing signed-number helper if its name differs.
- **`d3-shape` and `d3-time`:** add them to `package.json` if they aren't direct dependencies (with their `@types`).
- **No matches:** the component renders nothing; keep the current empty state of the section.

## 4. Acceptance criteria

1. A player with many evenings shows no diagonal line, and at most one range bar per evening.
2. A match at 23:00 and one at 02:00 the next morning are in the same evening; a match at 12:00 starts a new one.
3. Hovering or tapping anywhere shows one dot and one tooltip.
4. The final dot has the same value as the last point in « Parties » mode.
5. Matches given newest first (the API order) and oldest first give the same chart.
6. Correct with 0 matches, 1 match, and matches all in one evening.
7. At 360px wide: no page scroll, no overlapping labels, tooltip inside the card.
8. Correct in dark and light themes.
9. « Parties » mode looks and behaves as before.
10. `npm run check` and `npm run lint` pass.

The project has no automated tests: check 1–9 in the browser. Don't add a test framework for this.

**Known limit:** on a phone, two evenings one or two days apart are only 1–2px apart, so one can be hard to tap. « Parties » mode covers that case; don't add zoom.

## 5. Documentation to update

- `STYLE_GUIDE.md` §9.19, « Elo au fil du temps »: the area fill and the opponents in the tooltip now apply to « Parties » only. Describe « Dates » as in §2 above.
- `frontend.md` §3 (project components): add `charts/EloDateChart`. §4, EPIC 8: « Dates » shows one point per evening.
- `elo.md` §7: it still names `EloVariationChart.svelte`; replace it with `EloChart` / `EloDateChart` and mention the grouping by evening.
