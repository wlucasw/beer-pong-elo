<script lang="ts">
	import { onMount } from 'svelte';
	import Award from '@lucide/svelte/icons/award';
	import type { HallOfFameData } from '$lib/types';
	import { HALL_OF_FAME_TABS, loadHofTab, saveHofTab } from '$lib/hall-of-fame';
	import * as Tabs from '$lib/components/ui/tabs';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import HallOfFameCard from '$lib/components/app/stats/HallOfFameCard.svelte';
	import TabBar from '$lib/components/app/stats/TabBar.svelte';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';

	// Hall of Fame (style guide §9.17)
	let data = $state<HallOfFameData | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	async function load() {
		loading = true;
		loadError = false;
		try {
			const res = await fetch('/api/halloffame');
			if (!res.ok) throw new Error();
			data = await res.json();
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	let tab = $state(loadHofTab());
</script>

<div class="mx-auto flex w-full max-w-4xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<Award class="size-6 text-primary" aria-hidden="true" />
		Hall of Fame
	</h1>

	<Tabs.Root bind:value={tab} onValueChange={saveHofTab} class="flex-col gap-4 md:gap-6">
		<TabBar tabs={HALL_OF_FAME_TABS} value={tab} label="Catégories du Hall of Fame" />
		{#each HALL_OF_FAME_TABS as { value, cards } (value)}
			<Tabs.Content {value}>
				{#if value !== tab}
					<!-- Only the open tab is rendered -->
				{:else if loadError}
					<LoadError what="le Hall of Fame" onRetry={load} />
				{:else}
					<div class="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
						{#if loading || !data}
							{#each { length: 4 }, i (i)}<Skeleton class="h-56 rounded-xl" />{/each}
						{:else}
							{#each cards as { rows, ...card } (card.title)}
								<HallOfFameCard {...card} rows={rows(data)} />
							{/each}
						{/if}
					</div>
				{/if}
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</div>
