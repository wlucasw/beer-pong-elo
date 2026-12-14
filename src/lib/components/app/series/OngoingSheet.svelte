<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { MatchFull, SeriesSummary } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { sideNameLabel } from '$lib/players';
	import { TEAM_COLOR, currentGameNumber, gameLabel, teamLabel, teamScore } from '$lib/seriesView';
	import { Button } from '$lib/components/ui/button';
	import ResponsiveSheet from '../ResponsiveSheet.svelte';

	// « Parties en cours » (spec §8.7): single matches and series in progress
	let {
		open = $bindable(false),
		matches,
		series,
		onOpen
	}: {
		open?: boolean;
		matches: MatchFull[];
		series: SeriesSummary[];
		/** Navigate to a path (the home page shows a spinner meanwhile). */
		onOpen: (href: string) => void;
	} = $props();

	function go(href: string) {
		open = false;
		onOpen(href);
	}

	const matchSide = (match: MatchFull, side: Side) =>
		sideNameLabel(
			(side === 'A' ? match.teamAmineSide : match.teamRobinSide).map((e) => e.player.name)
		);
</script>

{#snippet teams(left: string, leftColor: Side, right: string, rightColor: Side, middle: string)}
	<span class="flex min-w-0 items-center gap-2 text-sm">
		<span class={cn('min-w-0 truncate', SIDE_CLASSES[leftColor].text)}>{left}</span>
		<span class="shrink-0 text-muted-foreground tabular-nums">{middle}</span>
		<span class={cn('min-w-0 truncate', SIDE_CLASSES[rightColor].text)}>{right}</span>
	</span>
{/snippet}

<ResponsiveSheet bind:open title="Parties en cours">
	<ul class="flex flex-col">
		{#each series as item (`series-${item.id}`)}
			<li class="border-b border-border last:border-b-0">
				<button
					type="button"
					class="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-colors duration-150 hover:bg-muted"
					onclick={() =>
						go(
							item.currentGameId !== null
								? `/match/${item.currentGameId}/record`
								: `/series/${item.id}`
						)}
				>
					<span class="flex min-w-0 flex-1 flex-col gap-0.5">
						<span class="font-semibold">{gameLabel(item.bestOf, currentGameNumber(item))}</span>
						{@render teams(
							teamLabel(item, 1),
							TEAM_COLOR[1],
							teamLabel(item, 2),
							TEAM_COLOR[2],
							`${teamScore(item, 1)} – ${teamScore(item, 2)}`
						)}
					</span>
					<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
				</button>
			</li>
		{/each}
		{#each matches as match (`match-${match.id}`)}
			<li class="border-b border-border last:border-b-0">
				<button
					type="button"
					class="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-colors duration-150 hover:bg-muted"
					onclick={() => go(`/match/${match.id}/record`)}
				>
					<span class="flex min-w-0 flex-1 flex-col gap-0.5">
						<span class="font-semibold">Partie #{match.id}</span>
						{@render teams(matchSide(match, 'A'), 'A', matchSide(match, 'B'), 'B', 'contre')}
					</span>
					<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>

	{#snippet footer()}
		<Button variant="ghost" class="w-full" onclick={() => (open = false)}>Fermer</Button>
	{/snippet}
</ResponsiveSheet>
