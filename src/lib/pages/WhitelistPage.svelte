<script lang="ts">
	import { onMount } from 'svelte';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Search from '@lucide/svelte/icons/search';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { toast } from 'svelte-sonner';
	import type { Player } from '$lib/types';
	import { REGULAR_PLAYERS } from '$lib/constants';
	import { playerTags } from '$lib/players';
	import { formatElo, plural } from '$lib/format';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Switch } from '$lib/components/ui/switch';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';

	// Liste de soirée (style guide §9.18)
	let players = $state<Player[]>([]);
	let selected = $state<string[]>([]);
	let search = $state('');
	let loading = $state(true);
	let loadError = $state(false);
	let saving = $state(false);

	async function load() {
		loading = true;
		loadError = false;
		try {
			const [playersRes, whitelistRes] = await Promise.all([
				fetch('/api/player'),
				fetch('/api/player/whitelist')
			]);
			if (!playersRes.ok || !whitelistRes.ok) throw new Error();
			players = ((await playersRes.json()) as Player[]).sort((a, b) =>
				a.name.localeCompare(b.name, 'fr')
			);
			selected = (await whitelistRes.json()) ?? [];
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const tags = $derived(playerTags(players.map((p) => p.name)));
	const filtered = $derived.by(() => {
		const q = search.trim().toLocaleLowerCase('fr');
		return q ? players.filter((p) => p.name.toLocaleLowerCase('fr').includes(q)) : players;
	});
	/** Only names of existing players are saved */
	const toSave = $derived(players.filter((p) => selected.includes(p.name)).map((p) => p.name));

	function toggle(name: string, on: boolean) {
		selected = on ? [...selected, name] : selected.filter((n) => n !== name);
	}

	async function save() {
		saving = true;
		try {
			const res = await fetch('/api/player/whitelist', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ players: toSave })
			});
			if (!res.ok) throw new Error();
			toast.success('Liste de soirée enregistrée');
		} catch {
			toast.error("Impossible d'enregistrer la liste. Vérifie ta connexion et réessaie.");
		} finally {
			saving = false;
		}
	}
</script>

<div class="mx-auto flex w-full max-w-xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<ListChecks class="size-6 text-primary" aria-hidden="true" />
		Liste de soirée
	</h1>

	{#if loading}
		<Skeleton class="h-11 w-full" />
		<Card.Root>
			<Card.Content class="flex flex-col gap-3">
				{#each { length: 6 }, i (i)}<Skeleton class="h-10 w-full" />{/each}
			</Card.Content>
		</Card.Root>
	{:else if loadError}
		<LoadError what="la liste de soirée" onRetry={load} />
	{:else}
		<div class="relative">
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
				aria-hidden="true"
			/>
			<Input
				type="search"
				placeholder="Rechercher un joueur"
				aria-label="Rechercher un joueur"
				class="h-11 pl-9 text-base"
				bind:value={search}
			/>
		</div>

		<div class="flex flex-wrap gap-2">
			<Button variant="secondary" size="sm" onclick={() => (selected = [])}>Tout décocher</Button>
			<Button variant="secondary" size="sm" onclick={() => (selected = [...REGULAR_PLAYERS])}>
				Habitués
			</Button>
		</div>

		<Card.Root class="py-2 md:py-2">
			<Card.Content class="flex flex-col px-2 md:px-2">
				{#if filtered.length === 0}
					<p class="px-2 py-6 text-center text-muted-foreground">Aucun joueur trouvé.</p>
				{/if}
				{#each filtered as player (player.id)}
					{@const checked = selected.includes(player.name)}
					<label
						class="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-muted"
					>
						<span class="w-10 font-display font-bold tracking-wide uppercase">
							{tags.get(player.name)}
						</span>
						<span class="min-w-0 flex-1 truncate">{player.name}</span>
						<span class="text-sm text-muted-foreground tabular-nums">{formatElo(player.elo)}</span>
						<Switch {checked} onCheckedChange={(on) => toggle(player.name, on)} />
					</label>
				{/each}
			</Card.Content>
		</Card.Root>

		<!-- Sticky save bar, above the bottom nav on phone -->
		<div
			class="sticky bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-20 -mx-4 bg-background/95 px-4 py-3 backdrop-blur md:bottom-0"
		>
			<Button size="lg" class="w-full" disabled={saving} onclick={save}>
				{#if saving}<LoaderCircle class="animate-spin" />{/if}
				Enregistrer · {plural(toSave.length, 'joueur')}
			</Button>
		</div>
	{/if}
</div>
