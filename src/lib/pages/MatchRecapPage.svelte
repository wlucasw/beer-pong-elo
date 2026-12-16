<script lang="ts">
	import { onMount } from 'svelte';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Play from '@lucide/svelte/icons/play';
	import Zap from '@lucide/svelte/icons/zap';
	import type { Shot, MatchFull, SeriesFull } from '$lib/types';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { playerTags, sideNameLabel } from '$lib/players';
	import { formatLongDate, formatTime } from '$lib/format';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import SideRecapCard from '$lib/components/app/SideRecapCard.svelte';
	import RecapGrid from '$lib/components/app/RecapGrid.svelte';
	import RecalculateRounds from '$lib/components/app/RecalculateRounds.svelte';
	import SeriesBanner from '$lib/components/app/series/SeriesBanner.svelte';

	let { params = {} }: { params?: { id?: string } } = $props();

	let match = $state<MatchFull | null>(null);
	let shots = $state<Shot[]>([]);
	/** The series this game belongs to, if any. */
	let series = $state<SeriesFull | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	const routeId = () =>
		params?.id ??
		(typeof window !== 'undefined' ? window.location.pathname.split('/')[2] : undefined);

	async function load() {
		loading = true;
		loadError = false;
		try {
			const id = routeId();
			const [matchRes, shotsRes] = await Promise.all([
				fetch(`/api/match/${id}`),
				fetch(`/api/match/${id}/recap`)
			]);
			if (!matchRes.ok || !shotsRes.ok) throw new Error();
			match = await matchRes.json();
			shots = (await shotsRes.json()) ?? [];
			series = null;
			if (match?.series) {
				const seriesRes = await fetch(`/api/series/${match.series.id}`);
				if (!seriesRes.ok) throw new Error();
				series = await seriesRes.json();
			}
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const namesBySide = $derived({
		A: match?.teamAmineSide.map((e) => e.player.name) ?? [],
		B: match?.teamRobinSide.map((e) => e.player.name) ?? []
	});
	const tags = $derived(playerTags([...namesBySide.A, ...namesBySide.B]));
	const winner = $derived<Side | null>(match?.winnerA ? 'A' : match?.winnerB ? 'B' : null);

	function result(side: Side): 'win' | 'loss' | null {
		if (!winner) return null;
		return winner === side ? 'win' : 'loss';
	}
</script>

<div class="mx-auto flex w-full max-w-md flex-col gap-4">
	{#if loading}
		<Skeleton class="h-9 w-48" />
		<Skeleton class="h-6 w-64" />
		<Skeleton class="h-56 w-full rounded-xl" />
		<Skeleton class="h-56 w-full rounded-xl" />
	{:else if loadError || !match}
		<Card.Root>
			<Card.Content class="flex flex-col items-start gap-3">
				<p>Impossible de charger la partie. Vérifie ta connexion et réessaie.</p>
				<Button variant="secondary" onclick={load}>Réessayer</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<header class="flex flex-col gap-1">
			<div class="flex items-center justify-between gap-2">
				<h1 class="font-display text-2xl font-bold">Partie #{match.id}</h1>
				<RecalculateRounds
					matchId={match.id}
					initialShotsByMatch={match.numberOfShotByMatch > 0 ? match.numberOfShotByMatch : 2}
					onDone={(m, s) => {
						match = m;
						shots = s;
					}}
				/>
			</div>
			<p class="text-sm text-muted-foreground first-letter:uppercase">
				{formatLongDate(match.createdAt)} · {formatTime(match.createdAt)}
			</p>
		</header>

		{#if series}
			<SeriesBanner {series} gameId={match.id} onChanged={load} />
		{/if}

		{#if winner}
			<p class="flex items-center gap-2 text-lg font-semibold">
				<Trophy class={cn('size-5', SIDE_CLASSES[winner].text)} aria-hidden="true" />
				Victoire de {sideNameLabel(namesBySide[winner])}
			</p>
		{:else}
			<div class="flex items-center justify-between gap-3">
				<Badge variant="live">
					<span class="size-1.5 animate-pulse rounded-full bg-counter"></span>
					En cours
				</Badge>
				<Button variant="secondary" onclick={() => goTo(`/match/${match?.id}/record`)}>
					<Play /> Reprendre la partie
				</Button>
			</div>
		{/if}

		{#each ['A', 'B'] as const as side (side)}
			<SideRecapCard
				{side}
				players={namesBySide[side]}
				{shots}
				{tags}
				result={result(side)}
				eloVariation={side === 'A' ? match.eloVariationTeamA : match.eloVariationTeamB}
			/>
		{/each}

		<Card.Root>
			<Card.Header>
				<Card.Title>Récapitulatif</Card.Title>
			</Card.Header>
			<Card.Content>
				{#if shots.length}
					<RecapGrid {shots} sidePlayers={namesBySide} />
				{:else if !winner}
					<p class="text-muted-foreground">Aucun tir enregistré pour l'instant.</p>
				{:else}
					<p class="flex items-center gap-2 text-muted-foreground">
						<Zap class="size-4 shrink-0" aria-hidden="true" />
						Partie terminée en fin rapide : pas de détail des tirs
					</p>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
