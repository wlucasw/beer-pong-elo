<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Play from '@lucide/svelte/icons/play';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { SeriesFull } from '$lib/types';
	import { goTo } from '$lib/router';
	import { gameLabel } from '$lib/seriesView';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import SeriesScoreLine from './SeriesScoreLine.svelte';
	import SeriesResult from './SeriesResult.svelte';
	import NextGameSheet from './NextGameSheet.svelte';
	import ReopenGameDialog from './ReopenGameDialog.svelte';

	// Series banner at the top of a game recap (spec §8.4)
	let {
		series,
		gameId,
		onChanged
	}: {
		series: SeriesFull;
		/** The game this recap shows. */
		gameId: number;
		/** Reload the recap (e.g. after a refused action). */
		onChanged: () => void;
	} = $props();

	let nextOpen = $state(false);
	let reopenOpen = $state(false);

	const game = $derived(series.games.find((g) => g.id === gameId));
	const ongoingGame = $derived(series.games.find((g) => g.status === 'ONGOING'));
	const lastFinished = $derived(series.games.filter((g) => g.status === 'FINISHED').at(-1));
	const isOngoing = $derived(series.status === 'ONGOING');
	const nextNumber = $derived(Math.max(0, ...series.games.map((g) => g.gameNumber)) + 1);
	const minBalls = $derived(Math.max(1, series.team1.length, series.team2.length));
</script>

<Card.Root>
	<Card.Header class="flex flex-row items-center justify-between gap-2">
		<Card.Title class="font-display text-lg tracking-wide uppercase">
			{gameLabel(series.bestOf, game?.gameNumber ?? 1)}
		</Card.Title>
		<Button variant="ghost" size="sm" onclick={() => goTo(`/series/${series.id}`)}>
			Voir la série <ChevronRight />
		</Button>
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		<SeriesScoreLine {series} />
		<SeriesResult {series} />

		{#if isOngoing && game?.status === 'FINISHED'}
			<div class="flex flex-col gap-2">
				{#if ongoingGame}
					<Button class="w-full" onclick={() => goTo(`/match/${ongoingGame.id}/record`)}>
						<Play /> Reprendre la partie {ongoingGame.gameNumber}
					</Button>
				{:else}
					<Button class="w-full" onclick={() => (nextOpen = true)}>
						<SkipForward /> Partie suivante
					</Button>
				{/if}
				{#if lastFinished?.id === gameId}
					<Button variant="secondary" class="w-full" onclick={() => (reopenOpen = true)}>
						<RotateCcw /> Rouvrir la partie
					</Button>
				{/if}
			</div>
		{/if}
	</Card.Content>
</Card.Root>

{#if isOngoing}
	<NextGameSheet
		bind:open={nextOpen}
		seriesId={series.id}
		bestOf={series.bestOf}
		gameNumber={nextNumber}
		defaultBalls={game?.numberOfShotByMatch ?? minBalls}
		{minBalls}
		onConflict={onChanged}
	/>
	<ReopenGameDialog bind:open={reopenOpen} seriesId={series.id} onConflict={onChanged} />
{/if}
