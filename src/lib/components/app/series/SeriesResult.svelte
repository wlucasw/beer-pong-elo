<script lang="ts">
	import Trophy from '@lucide/svelte/icons/trophy';
	import type { SeriesSummary } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES } from '$lib/sides';
	import { formatSigned } from '$lib/format';
	import { eloDeltaClass } from '$lib/stat-colors';
	import { TEAM_COLOR, TEAMS, seriesResultLabel, teamElo, teamLabel } from '$lib/seriesView';

	// « Victoire de Ken & Noé 2–1 » and the Elo change of each team, once the series is finished
	let {
		series,
		showElo = true
	}: {
		series: SeriesSummary;
		/** Off where the Elo changes are already shown next to the teams. */
		showElo?: boolean;
	} = $props();
	const label = $derived(seriesResultLabel(series));
</script>

{#if label && series.winnerTeam}
	<div class="flex flex-col gap-1">
		<p class="flex items-center gap-2 font-semibold">
			<Trophy
				class={cn('size-5 shrink-0', SIDE_CLASSES[TEAM_COLOR[series.winnerTeam]].text)}
				aria-hidden="true"
			/>
			{label}
		</p>
		{#if showElo}
			<p class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
				{#each TEAMS as team (team)}
					{@const elo = teamElo(series, team)}
					{#if elo !== null}
						<span>
							Elo {teamLabel(series, team)}
							<span class={cn('font-semibold tabular-nums', eloDeltaClass(elo))}
								>{formatSigned(elo)}</span
							>
						</span>
					{/if}
				{/each}
			</p>
		{/if}
	</div>
{/if}
