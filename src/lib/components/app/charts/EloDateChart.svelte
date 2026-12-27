<script lang="ts">
	import {
		Axis,
		Chart as LayerChart,
		Grid,
		Highlight,
		Layer,
		Spline,
		type ChartState
	} from 'layerchart';
	import { scaleTime } from 'd3-scale';
	import { curveStepAfter } from 'd3-shape';
	import * as Chart from '$lib/components/ui/chart';
	import ChartDataTooltip from './ChartDataTooltip.svelte';
	import type { RecentEntry } from '$lib/types';
	import {
		buildEloEvenings,
		eloDateDomain,
		eloLine,
		eloValueDomain,
		monthTicks,
		type EloEvening
	} from '$lib/elo-timeline';
	import {
		formatElo,
		formatEvening,
		formatMonthTick,
		formatRecord,
		formatSigned,
		plural
	} from '$lib/format';
	import { eloDeltaClass } from '$lib/stat-colors';
	import { cn } from '$lib/utils';

	// « Elo au fil du temps », « Dates » mode (style guide §9.19): one point per evening
	let {
		matches,
		config,
		startingElo,
		class: className
	}: {
		matches: RecentEntry[];
		config: Chart.ChartConfig;
		startingElo: number;
		class?: string;
	} = $props();

	const evenings = $derived(buildEloEvenings(matches, startingElo));
	const xDomain = $derived(eloDateDomain(evenings, new Date()));
	const yDomain = $derived(eloValueDomain(evenings, startingElo));
	const line = $derived(eloLine(evenings, xDomain, startingElo));

	let container = $state<HTMLElement | null>(null);
	let chart = $state<ChartState<EloEvening>>();

	/** LayerChart hides the tooltip as soon as the finger lifts: show it again after a tap. */
	function keepTooltipOnTap(event: MouseEvent): void {
		if (event instanceof PointerEvent && event.pointerType === 'touch') chart?.tooltip.show(event);
	}

	function hideTooltipOutside(event: PointerEvent): void {
		if (!container?.contains(event.target as Node)) chart?.tooltip.hide();
	}
</script>

<svelte:document onpointerdown={hideTooltipOutside} />

{#if evenings.length > 0}
	<!-- The container hides LayerChart's hover line by default: bring it back -->
	<Chart.Container
		bind:ref={container}
		{config}
		class={cn(
			className,
			'[&_.lc-highlight-line]:stroke-muted-foreground! [&_.lc-highlight-line]:stroke-1'
		)}
		onclick={keepTooltipOnTap}
	>
		<LayerChart
			bind:context={chart}
			data={evenings}
			x="date"
			y="close"
			xScale={scaleTime()}
			{xDomain}
			{yDomain}
			padding={{ left: 40, bottom: 24, top: 8, right: 8 }}
			tooltipContext={{ mode: 'bisect-x' }}
		>
			{#snippet children({ context })}
				<Layer type="svg">
					<Grid y yTicks={5} />
					<Axis placement="left" ticks={5} format={(v: number) => formatElo(v)} />
					<Axis
						placement="bottom"
						ticks={monthTicks(evenings, xDomain, context.width)}
						format={formatMonthTick}
					/>

					<!-- Starting Elo -->
					<line
						x1={0}
						x2={context.width}
						y1={context.yScale(startingElo)}
						y2={context.yScale(startingElo)}
						class="stroke-(--chart-5) [stroke-width:1.5px] [stroke-dasharray:4_4]"
					/>

					<!-- Lowest to highest Elo of each evening -->
					{#each evenings as evening (+evening.date)}
						<line
							x1={context.xScale(evening.date)}
							x2={context.xScale(evening.date)}
							y1={context.yScale(evening.low)}
							y2={context.yScale(evening.high)}
							class="stroke-(--chart-1)/35"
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
						cx={context.xScale(xDomain[1])}
						cy={context.yScale(evenings[evenings.length - 1].close)}
						r={4}
						class="fill-(--chart-1) stroke-card stroke-2"
					/>

					<Highlight
						lines={{ 'stroke-dasharray': '2 3' }}
						points={{ r: 5, fill: 'var(--chart-1)' }}
						motion="none"
					/>
				</Layer>

				<ChartDataTooltip>
					{#snippet point(evening: EloEvening)}
						{@const change = evening.close - evening.open}
						<div class="flex flex-col gap-0.5 whitespace-nowrap tabular-nums">
							<span class="text-muted-foreground">{formatEvening(evening.date)}</span>
							<span class="text-sm font-semibold">
								{formatElo(evening.open)} → {formatElo(evening.close)}
								<span class={cn('ml-1', eloDeltaClass(change))}>{formatSigned(change)}</span>
							</span>
							<span>
								{plural(evening.wins + evening.losses, 'partie')} ·
								{formatRecord(evening.wins, evening.losses)}
							</span>
							<span class="text-muted-foreground">
								Min. {formatElo(evening.low)} · Max. {formatElo(evening.high)}
							</span>
						</div>
					{/snippet}
				</ChartDataTooltip>
			{/snippet}
		</LayerChart>
	</Chart.Container>
{/if}
