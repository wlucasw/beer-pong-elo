<script lang="ts">
	import Trophy from '@lucide/svelte/icons/trophy';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { SeriesFull } from '$lib/types';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES } from '$lib/sides';
	import { gameWinner } from '$lib/series';
	import { formatElo, formatTime } from '$lib/format';
	import { TEAM_COLOR, TEAMS, seriesResultLabel, teamLabel, teamPlayers } from '$lib/seriesView';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';

	// A finished series in the history (spec §8.8): one card, expands to list its games
	let { series }: { series: SeriesFull } = $props();

	let open = $state(false);
	const result = $derived(seriesResultLabel(series));
	const finishedGames = $derived(series.games.filter((g) => g.status === 'FINISHED'));
</script>

<Collapsible.Root
	bind:open
	class="flex flex-col rounded-xl bg-card shadow-sm ring-1 ring-border dark:shadow-none"
>
	<Collapsible.Trigger
		class="flex w-full flex-col gap-3 rounded-xl p-4 text-left transition-colors duration-150 hover:bg-muted"
	>
		<span class="flex w-full items-center justify-between gap-2 text-sm text-muted-foreground">
			<span class="flex items-center gap-2">
				<span class="tabular-nums">{formatTime(series.createdAt)}</span>
				<Badge variant="neutral">BO{series.bestOf}</Badge>
			</span>
			<span class="flex items-center gap-1">
				Série #{series.id}
				<ChevronDown
					class={cn('size-4 transition-transform duration-200', open && 'rotate-180')}
					aria-hidden="true"
				/>
			</span>
		</span>
		<span class="grid w-full grid-cols-2 gap-3">
			{#each TEAMS as team (team)}
				{@const color = TEAM_COLOR[team]}
				<span
					class={cn(
						'flex flex-col gap-1.5 rounded-r-lg border-l-[3px] py-1 pl-3',
						SIDE_CLASSES[color].barColor,
						series.winnerTeam === team && cn('ring-1', SIDE_CLASSES[color].ring)
					)}
				>
					{#each teamPlayers(series, team) as player (player.id)}
						<span class="flex items-center justify-between gap-2 pr-2 text-sm">
							<span class="truncate">{player.name}</span>
							<Badge variant="neutral">{formatElo(player.elo)}</Badge>
						</span>
					{/each}
				</span>
			{/each}
		</span>
		{#if result && series.winnerTeam}
			<span class="flex items-center gap-2 font-medium">
				<Trophy
					class={cn('size-4 shrink-0', SIDE_CLASSES[TEAM_COLOR[series.winnerTeam]].text)}
					aria-hidden="true"
				/>
				{result}
			</span>
		{/if}
	</Collapsible.Trigger>

	<Collapsible.Content class="flex flex-col px-4 pb-3">
		<ul class="flex flex-col border-t border-border">
			{#each finishedGames as game (game.id)}
				{@const winner = gameWinner(game)}
				<li class="border-b border-border">
					<button
						type="button"
						class="flex min-h-11 w-full items-center gap-2 text-left text-sm transition-colors duration-150 hover:bg-muted"
						onclick={() => goTo(`/match/${game.id}/recap`)}
					>
						<span class="font-semibold whitespace-nowrap">Partie {game.gameNumber}</span>
						{#if winner}
							<span class={cn('min-w-0 flex-1 truncate', SIDE_CLASSES[TEAM_COLOR[winner]].text)}>
								· Victoire de {teamLabel(series, winner)}
							</span>
						{:else}
							<span class="flex-1"></span>
						{/if}
						<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
		<Button
			variant="ghost"
			size="sm"
			class="mt-2 self-end"
			onclick={() => goTo(`/series/${series.id}`)}
		>
			Voir la série <ChevronRight />
		</Button>
	</Collapsible.Content>
</Collapsible.Root>
