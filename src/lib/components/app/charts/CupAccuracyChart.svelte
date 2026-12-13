<script lang="ts">
	import { BarChart } from 'layerchart';
	import * as Chart from '$lib/components/ui/chart';
	import ChartDataTooltip from './ChartDataTooltip.svelte';
	import type { CupAccuracyPoint } from '$lib/types';
	import { formatPercent, formatPercentInt } from '$lib/format';

	// « Précision par verres restants » (style guide §9.19): neutral bars, clutch range (3 → 1) in amber
	let { data }: { data: CupAccuracyPoint[] } = $props();

	type Row = CupAccuracyPoint & { label: string; zone: 'normal' | 'clutch'; value: number };

	const rows = $derived<Row[]>(
		[...data]
			.sort((a, b) => b.cupsRemaining - a.cupsRemaining)
			.map((d) => ({
				...d,
				label: String(d.cupsRemaining),
				zone: d.cupsRemaining <= 3 ? 'clutch' : 'normal',
				value: d.total > 0 ? d.accuracy : 0
			}))
	);

	const config = {
		value: { label: 'Précision', color: 'var(--chart-5)' }
	} satisfies Chart.ChartConfig;
</script>

<div class="flex flex-col gap-1">
	<Chart.Container {config} class="aspect-auto h-60 w-full">
		<BarChart
			data={rows}
			x="label"
			y="value"
			yDomain={[0, 100]}
			c="zone"
			cDomain={['normal', 'clutch']}
			cRange={['color-mix(in oklch, var(--chart-5) 60%, transparent)', 'var(--chart-1)']}
			axis
			grid={{ y: true, x: false }}
			labels={{ placement: 'outside', format: (v: number) => (v ? formatPercentInt(v) : '') }}
			padding={{ left: 36, bottom: 24, top: 16, right: 4 }}
			props={{
				bars: { radius: 4 },
				yAxis: { format: (v: number) => `${v} %`, ticks: 5 }
			}}
		>
			{#snippet tooltip()}
				<ChartDataTooltip>
					{#snippet point(d: Row)}
						<div class="flex flex-col gap-0.5">
							<span class="font-medium text-foreground">
								{d.cupsRemaining} verre{d.cupsRemaining > 1 ? 's' : ''} restant{d.cupsRemaining > 1
									? 's'
									: ''}
							</span>
							<span class="tabular-nums">
								{d.total ? `${formatPercent(d.accuracy)} (${d.hits}/${d.total} tirs)` : 'Aucun tir'}
							</span>
						</div>
					{/snippet}
				</ChartDataTooltip>
			{/snippet}
		</BarChart>
	</Chart.Container>
	<p class="text-center text-xs text-muted-foreground">
		Verres restants (adversaire) · <span class="text-counter">en ambre : clutch (≤ 3)</span>
	</p>
</div>
