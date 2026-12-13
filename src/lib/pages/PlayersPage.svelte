<script lang="ts">
	import { onMount } from 'svelte';
	import Trophy from '@lucide/svelte/icons/trophy';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import Users from '@lucide/svelte/icons/users';
	import { toast } from 'svelte-sonner';
	import { goTo } from '$lib/router';
	import type { PlayerLeaderboard } from '$lib/types';
	import { playerTags } from '$lib/players';
	import { formatElo, formatInt, formatPercent, formatPercentInt } from '$lib/format';
	import { winrateClass } from '$lib/stat-colors';
	import { cn } from '$lib/utils';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import { Switch } from '$lib/components/ui/switch';
	import { Label } from '$lib/components/ui/label';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LedNumber from '$lib/components/app/LedNumber.svelte';
	import RankChip from '$lib/components/app/stats/RankChip.svelte';
	import SortableHead from '$lib/components/app/stats/SortableHead.svelte';
	import HScroll from '$lib/components/app/stats/HScroll.svelte';
	import EmptyState from '$lib/components/app/stats/EmptyState.svelte';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';

	// Leaderboard (style guide §9.15)
	type SortKey = 'elo' | 'matchesPlayed' | 'winPercent' | 'accuracy';

	let players = $state<PlayerLeaderboard[]>([]);
	let whitelist = $state<string[]>([]);
	let showAllPlayers = $state(false);
	let loading = $state(true);
	let loadError = $state(false);
	let sortKey = $state<SortKey>('elo');
	let sortAsc = $state(false);

	let newPlayerName = $state('');
	let adding = $state(false);
	let addError = $state('');

	async function load() {
		loading = true;
		loadError = false;
		try {
			const [playersRes, whitelistRes] = await Promise.all([
				fetch('/api/player'),
				fetch('/api/player/whitelist')
			]);
			if (!playersRes.ok || !whitelistRes.ok) throw new Error();
			players = await playersRes.json();
			whitelist = (await whitelistRes.json()) ?? [];
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const visible = $derived(
		showAllPlayers ? players : players.filter((p) => whitelist.includes(p.name))
	);
	/** Rank = Elo rank among the visible players, whatever the sort (frontend caveat 11) */
	const eloRank = $derived(
		new Map([...visible].sort((a, b) => b.elo - a.elo).map((p, i) => [p.id, i + 1]))
	);
	const sorted = $derived(
		[...visible].sort((a, b) => {
			const diff = a[sortKey] - b[sortKey];
			return sortAsc ? diff : -diff;
		})
	);
	const tags = $derived(playerTags(visible.map((p) => p.name)));

	function setSort(key: SortKey) {
		if (sortKey === key) sortAsc = !sortAsc;
		else {
			sortKey = key;
			sortAsc = false;
		}
	}

	async function addPlayer(event: SubmitEvent) {
		event.preventDefault();
		const name = newPlayerName.trim();
		addError = '';
		if (!name) {
			addError = 'Indique le nom du joueur.';
			return;
		}
		if (players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
			addError = 'Ce joueur existe déjà.';
			return;
		}
		adding = true;
		try {
			const res = await fetch('/api/player', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name })
			});
			if (!res.ok) throw new Error();
			const created = await res.json();
			players = [
				...players,
				{ matchesPlayed: 0, winPercent: 0, accuracy: 0, ...created } as PlayerLeaderboard
			];
			newPlayerName = '';
			// New players aren't on tonight's list yet: make sure they show up
			if (!whitelist.includes(created.name)) {
				showAllPlayers = true;
				toast.success(`${created.name} ajouté`);
			}
		} catch {
			addError = "Impossible d'ajouter le joueur. Vérifie ta connexion et réessaie.";
		} finally {
			adding = false;
		}
	}

	const columns: { key: SortKey; label: string }[] = [
		{ key: 'elo', label: 'Elo' },
		{ key: 'winPercent', label: 'Winrate' },
		{ key: 'matchesPlayed', label: 'Parties' },
		{ key: 'accuracy', label: 'Précision' }
	];
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<Trophy class="size-6 text-primary" aria-hidden="true" />
		Classement
	</h1>

	<div class="flex min-h-11 items-center justify-between gap-3">
		<Label for="show-all-players" class="text-base font-normal">Afficher tous les joueurs</Label>
		<Switch id="show-all-players" bind:checked={showAllPlayers} />
	</div>

	{#if loading}
		<Card.Root>
			<Card.Content class="flex flex-col gap-3">
				{#each { length: 6 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
			</Card.Content>
		</Card.Root>
	{:else if loadError}
		<LoadError what="le classement" onRetry={load} />
	{:else}
		<Card.Root class="py-2 md:py-2">
			{#if sorted.length === 0}
				<EmptyState icon={Users} title="Personne sur la liste de soirée">
					{#snippet action()}
						<Button variant="secondary" onclick={() => (showAllPlayers = true)}>
							Afficher tous les joueurs
						</Button>
					{/snippet}
				</EmptyState>
			{:else}
				<HScroll>
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head class="sticky left-0 z-10 bg-card pl-4">Joueur</Table.Head>
								{#each columns as col (col.key)}
									<SortableHead
										align="right"
										active={sortKey === col.key}
										ascending={sortAsc}
										onSort={() => setSort(col.key)}
									>
										{col.label}
									</SortableHead>
								{/each}
								<Table.Head class="w-8"><span class="sr-only">Ouvrir</span></Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each sorted as player (player.id)}
								{@const rank = eloRank.get(player.id) ?? 0}
								<Table.Row
									class="group cursor-pointer"
									onclick={() => goTo(`/player/${player.id}`)}
								>
									<Table.Cell class="sticky left-0 z-10 bg-card pl-4 group-hover:bg-muted">
										<a
											href={`/player/${player.id}`}
											onclick={(e) => {
												e.preventDefault();
												goTo(`/player/${player.id}`);
											}}
											class="flex items-center gap-3"
										>
											<RankChip {rank} />
											<span class="w-10 font-display font-bold tracking-wide uppercase">
												{tags.get(player.name)}
											</span>
											<span
												class="hidden max-w-32 truncate text-muted-foreground sm:inline md:max-w-none"
											>
												{player.name}
											</span>
										</a>
									</Table.Cell>
									<Table.Cell class="text-right tabular-nums">
										{#if rank <= 3}
											<LedNumber
												value={player.elo}
												digits={4}
												label={formatElo(player.elo)}
												class="text-lg"
											/>
										{:else}
											{formatElo(player.elo)}
										{/if}
									</Table.Cell>
									<Table.Cell
										class={cn('text-right tabular-nums', winrateClass(player.winPercent))}
									>
										{player.matchesPlayed ? formatPercentInt(player.winPercent) : '—'}
									</Table.Cell>
									<Table.Cell class="text-right tabular-nums">
										{formatInt(player.matchesPlayed)}
									</Table.Cell>
									<Table.Cell class="text-right tabular-nums">
										{player.matchesPlayed ? formatPercent(player.accuracy) : '—'}
									</Table.Cell>
									<Table.Cell class="w-8 pr-3 text-muted-foreground">
										<ChevronRight class="size-4" aria-hidden="true" />
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</HScroll>
			{/if}
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					<UserPlus class="size-5 text-muted-foreground" aria-hidden="true" />
					Ajouter un joueur
				</Card.Title>
			</Card.Header>
			<Card.Content>
				<form class="flex flex-col gap-2 sm:flex-row" onsubmit={addPlayer} novalidate>
					<div class="flex flex-1 flex-col gap-1">
						<Label for="new-player" class="sr-only">Nom du joueur</Label>
						<Input
							id="new-player"
							placeholder="Nom du joueur"
							class="h-11 text-base"
							bind:value={newPlayerName}
							aria-invalid={!!addError}
							aria-describedby={addError ? 'new-player-error' : undefined}
						/>
						{#if addError}
							<p id="new-player-error" class="text-sm text-destructive">{addError}</p>
						{/if}
					</div>
					<Button type="submit" variant="secondary" disabled={adding}>Ajouter</Button>
				</form>
			</Card.Content>
		</Card.Root>
	{/if}
</div>
