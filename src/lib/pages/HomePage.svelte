<script lang="ts">
	import { onMount } from 'svelte';
	import Play from '@lucide/svelte/icons/play';
	import Trophy from '@lucide/svelte/icons/trophy';
	import History from '@lucide/svelte/icons/history';
	import Award from '@lucide/svelte/icons/award';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { goTo } from '$lib/router';
	import { plural } from '$lib/format';
	import type { MatchFull } from '$lib/types';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';

	// Home (style guide §9.9): one hero action, neutral cards for the rest
	let tonightCount = $state<number | null>(null);
	let ongoingMatchId = $state<number | null>(null);
	let loaded = $state(false);
	/** Card being opened: only that one shows a spinner */
	let pending = $state<string | null>(null);

	onMount(async () => {
		try {
			const [whitelistRes, matchesRes] = await Promise.all([
				fetch('/api/player/whitelist'),
				fetch('/api/match')
			]);
			if (whitelistRes.ok) tonightCount = ((await whitelistRes.json()) ?? []).length;
			if (matchesRes.ok) {
				const matches: MatchFull[] = await matchesRes.json();
				// Most recent match without a winner (the list is newest first)
				ongoingMatchId = matches.find((m) => !m.winnerA && !m.winnerB)?.id ?? null;
			}
		} catch {
			// The home page still works without these hints
		} finally {
			loaded = true;
		}
	});

	function open(href: string) {
		pending = href;
		goTo(href);
	}

	const entries = [
		{ href: '/players', label: 'Classement', icon: Trophy },
		{ href: '/history', label: 'Historique', icon: History },
		{ href: '/hall-of-fame', label: 'Hall of Fame', icon: Award },
		{ href: '/whitelist', label: 'Liste de soirée', icon: ListChecks }
	];
</script>

<div class="mx-auto flex w-full max-w-md flex-col gap-4 md:max-w-3xl md:gap-6">
	<h1 class="sr-only">Accueil</h1>

	<Card.Root>
		<Card.Content class="flex flex-col gap-3">
			<Button size="lg" class="w-full" onclick={() => open('/match/setup')}>
				{#if pending === '/match/setup'}
					<LoaderCircle class="animate-spin" />
				{:else}
					<Play />
				{/if}
				Nouvelle partie
			</Button>
			{#if !loaded}
				<Skeleton class="mx-auto h-5 w-40" />
			{:else if tonightCount !== null}
				<p class="text-center text-sm text-muted-foreground">
					{plural(tonightCount, 'joueur')} ce soir
				</p>
			{/if}
			{#if ongoingMatchId !== null}
				<Button
					variant="secondary"
					class="w-full"
					onclick={() => open(`/match/${ongoingMatchId}/record`)}
				>
					{#if pending === `/match/${ongoingMatchId}/record`}
						<LoaderCircle class="animate-spin" />
					{/if}
					Reprendre la partie #{ongoingMatchId}
				</Button>
			{/if}
		</Card.Content>
	</Card.Root>

	<nav aria-label="Autres pages" class="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
		{#each entries as entry (entry.href)}
			<button
				type="button"
				onclick={() => open(entry.href)}
				class="flex min-h-24 flex-col items-start justify-between gap-3 rounded-xl bg-card p-4 text-left shadow-sm ring-1 ring-border transition-colors duration-150 hover:bg-muted dark:shadow-none"
			>
				{#if pending === entry.href}
					<LoaderCircle class="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
				{:else}
					<entry.icon class="size-6 text-muted-foreground" aria-hidden="true" />
				{/if}
				<span class="flex w-full items-center justify-between font-medium">
					{entry.label}
					<ChevronRight class="size-4 text-muted-foreground" aria-hidden="true" />
				</span>
			</button>
		{/each}
	</nav>
</div>
