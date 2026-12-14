<script lang="ts">
	import type { SeriesSummary } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES } from '$lib/sides';
	import { TEAM_COLOR, teamLabel, teamScore } from '$lib/seriesView';
	import SideDot from '../SideDot.svelte';

	// « Ken & Noé  1 – 0  Léa & Max »: both teams in their series colours, team 1 on the left
	let { series, class: className = '' }: { series: SeriesSummary; class?: string } = $props();
</script>

<div
	class={cn('grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3', className)}
	aria-label={`${teamLabel(series, 1)} ${teamScore(series, 1)}, ${teamLabel(series, 2)} ${teamScore(series, 2)}`}
>
	<span class="flex min-w-0 items-center gap-2 font-semibold">
		<SideDot side={TEAM_COLOR[1]} />
		<span class={cn('truncate', SIDE_CLASSES[TEAM_COLOR[1]].text)}>{teamLabel(series, 1)}</span>
	</span>
	<span class="font-display text-2xl font-bold tabular-nums" aria-hidden="true">
		{teamScore(series, 1)} – {teamScore(series, 2)}
	</span>
	<span class="flex min-w-0 flex-row-reverse items-center gap-2 font-semibold">
		<SideDot side={TEAM_COLOR[2]} />
		<span class={cn('truncate', SIDE_CLASSES[TEAM_COLOR[2]].text)}>{teamLabel(series, 2)}</span>
	</span>
</div>
