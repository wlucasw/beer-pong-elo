<script lang="ts">
	import { AreaChart, Points, Rule } from 'layerchart';
	import { scaleLinear } from 'd3-scale';
	import * as Chart from '$lib/components/ui/chart';
	import ChartDataTooltip from './ChartDataTooltip.svelte';
	import EloDateChart from './EloDateChart.svelte';
	import type { RecentEntry } from '$lib/types';
	import { entryDate, entryResultLabel } from '$lib/recent';
	import { cn } from '$lib/utils';
	import { formatDate, formatElo, formatSigned } from '$lib/format';

	// « Elo au fil du temps » (style guide §9.19): amber line, 10 % area, dashed 1 000 reference.
	// « Dates » mode is a chart of its own: EloDateChart.
	let {
		matches,
		xMode = 'index',
		startingElo = 1000
	}: {
		/** Single matches and whole series: a series is one point (its Elo moves once). */
		matches: RecentEntry[];
		xMode?: 'index' | 'date';
		startingElo?: number;
	} = $props();

	type Point = {
		index: number;
		date: Date;
		elo: number;
		variation: number | null;
		opponents: string;
		/** Set for a whole series: « BO3 · Victoire 2–1 » (spec §8.9) */
		seriesLabel: string | null;
	};

	const series = $derived.by<Point[]>(() => {
		const sorted = [...matches].sort(
			(a, b) => new Date(entryDate(a)).getTime() - new Date(entryDate(b)).getTime()
		);
		if (!sorted.length) return [];
		let elo = startingElo;
		const points: Point[] = [
			{
				index: 0,
				date: new Date(new Date(entryDate(sorted[0])).getTime() - 1000),
				elo,
				variation: null,
				opponents: '',
				seriesLabel: null
			}
		];
		sorted.forEach((m, i) => {
			elo += m.eloVariation ?? 0;
			points.push({
				index: i + 1,
				date: new Date(entryDate(m)),
				elo,
				variation: m.eloVariation,
				opponents: m.opponents.map((o) => o.name).join(', '),
				seriesLabel: m.kind === 'series' ? `BO${m.bestOf} · ${entryResultLabel(m)}` : null
			});
		});
		return points;
	});

	/** Series points are always drawn, in a neutral colour with no meaning attached */
	const seriesPoints = $derived(series.filter((p) => p.seriesLabel !== null));

	const yDomain = $derived.by<[number, number]>(() => {
		// Rounded to 50 with some headroom, always including the 1 000 reference
		const values = [startingElo, ...series.map((p) => p.elo)];
		return [
			Math.floor((Math.min(...values) - 10) / 50) * 50,
			Math.ceil((Math.max(...values) + 10) / 50) * 50
		];
	});

	const formatIndex = (v: number): string => (Number.isInteger(v) ? String(v) : '');

	const config = { elo: { label: 'Elo', color: 'var(--chart-1)' } } satisfies Chart.ChartConfig;
	const containerClass = 'aspect-auto h-64 w-full';
</script>

{#if xMode === 'date'}
	<EloDateChart {matches} {config} {startingElo} class={containerClass} />
{:else}
	<Chart.Container {config} class={containerClass}>
		<AreaChart
			data={series}
			x="index"
			xScale={scaleLinear()}
			y="elo"
			{yDomain}
			yNice={false}
			series={[{ key: 'elo', label: 'Elo', color: 'var(--chart-1)' }]}
			axis
			grid={{ y: true, x: false }}
			points={false}
			padding={{ left: 40, bottom: 24, top: 8, right: 8 }}
			props={{
				area: { fillOpacity: 0.1, y0: () => yDomain[0], line: { class: 'stroke-2' } },
				xAxis: { format: formatIndex, ticks: 4 },
				yAxis: { format: (v: number) => formatElo(v), ticks: 5 }
			}}
		>
			{#snippet belowMarks()}
				<Rule
					y={startingElo}
					class="stroke-(--chart-5)! [stroke-width:1.5px]! [stroke-dasharray:4_4]"
				/>
			{/snippet}
			{#snippet aboveMarks()}
				{#if seriesPoints.length}
					<Points
						data={seriesPoints}
						r={4.5}
						class="fill-foreground stroke-background [stroke-width:2px]"
					/>
				{/if}
			{/snippet}
			{#snippet tooltip()}
				<ChartDataTooltip>
					{#snippet point(p: Point)}
						<div class="flex w-full flex-col gap-0.5">
							<span class="font-medium text-foreground">
								{#if p.index === 0}
									Départ
								{:else if p.seriesLabel}
									{p.seriesLabel} · {formatDate(p.date)}
								{:else}
									Partie {p.index} · {formatDate(p.date)}
								{/if}
							</span>
							{#if p.opponents}
								<span class="text-muted-foreground">Contre {p.opponents}</span>
							{/if}
							<span class="tabular-nums">
								Elo {formatElo(p.elo)}
								{#if p.variation !== null}
									<span
										class={cn(
											'font-semibold',
											p.variation > 0 && 'text-hit',
											p.variation < 0 && 'text-negative'
										)}>({formatSigned(p.variation)})</span
									>
								{/if}
							</span>
						</div>
					{/snippet}
				</ChartDataTooltip>
			{/snippet}
		</AreaChart>
	</Chart.Container>
{/if}
