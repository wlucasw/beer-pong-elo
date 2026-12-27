<script lang="ts">
	import Award from '@lucide/svelte/icons/award';
	import type { PlayerRecordsData } from '$lib/types';
	import { playerRecordTiles } from '$lib/player-records';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import CollapsibleSection from './CollapsibleSection.svelte';
	import LoadError from './LoadError.svelte';
	import StatTile from './StatTile.svelte';

	// « Records » of the player page (style guide §9.14): the Hall of Fame records of one player
	let {
		records,
		error,
		hasPlayed,
		onRetry
	}: {
		/** Null while loading */
		records: PlayerRecordsData | null;
		error: boolean;
		hasPlayed: boolean;
		onRetry: () => void;
	} = $props();
</script>

<CollapsibleSection title="Records" icon={Award} open>
	{#if error}
		<LoadError what="les records" {onRetry} />
	{:else}
		<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
			{#if records}
				{#each playerRecordTiles(records, hasPlayed) as tile (tile.label)}
					<StatTile {...tile} />
				{/each}
			{:else}
				{#each { length: 7 }, i (i)}<Skeleton class="h-24 rounded-lg" />{/each}
			{/if}
		</div>
	{/if}
</CollapsibleSection>
