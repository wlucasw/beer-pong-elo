<script lang="ts">
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Target from '@lucide/svelte/icons/target';
	import Gamepad from '@lucide/svelte/icons/gamepad-2';
	import Crown from '@lucide/svelte/icons/crown';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { CupAccuracyPoint, PlayerDetail, PlayerRecordsData, PlayerStats } from '$lib/types';
	import { goTo } from '$lib/router';
	import { entryDate, entryHref, entryResultLabel } from '$lib/recent';
	import { cn } from '$lib/utils';
	import {
		formatDate,
		formatDeltaPts,
		formatElo,
		formatInt,
		formatPercent,
		formatPercentInt,
		formatPerGame,
		formatRecord,
		formatSigned
	} from '$lib/format';
	import { eloDeltaClass, winrateClass } from '$lib/stat-colors';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LedNumber from '$lib/components/app/LedNumber.svelte';
	import StatTile from '$lib/components/app/stats/StatTile.svelte';
	import CollapsibleSection from '$lib/components/app/stats/CollapsibleSection.svelte';
	import MatchupTable from '$lib/components/app/stats/MatchupTable.svelte';
	import HScroll from '$lib/components/app/stats/HScroll.svelte';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';
	import PlayerRecords from '$lib/components/app/stats/PlayerRecords.svelte';
	import EloChart from '$lib/components/app/charts/EloChart.svelte';
	import CupAccuracyChart from '$lib/components/app/charts/CupAccuracyChart.svelte';

	// Player page (style guide §9.14, §9.19)
	const SEGMENT =
		'h-9 px-3 text-muted-foreground data-[state=on]:bg-primary/15 data-[state=on]:text-primary';
	let { params = {} }: { params?: { id?: string } } = $props();

	const playerId = $derived(
		Number(
			params?.id ??
				(typeof window !== 'undefined' ? window.location.pathname.split('/')[2] : undefined)
		)
	);

	let player = $state<PlayerDetail | null>(null);
	let stats = $state<PlayerStats | null>(null);
	let cupAccuracy = $state<CupAccuracyPoint[]>([]);
	/** Null while loading */
	let records = $state<PlayerRecordsData | null>(null);
	let recordsError = $state(false);
	let loading = $state(true);
	let loadError = $state(false);
	let xMode = $state<'index' | 'date'>('index');

	async function load(id: number) {
		loading = true;
		loadError = false;
		try {
			const [playerRes, statsRes, cupRes] = await Promise.all([
				fetch(`/api/player/${id}`),
				fetch(`/api/player/${id}/statistics`),
				fetch(`/api/player/${id}/cup-accuracy`)
			]);
			if (!playerRes.ok || !statsRes.ok) throw new Error();
			player = await playerRes.json();
			stats = await statsRes.json();
			cupAccuracy = cupRes.ok ? await cupRes.json() : [];
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	/** On its own, so a failure here doesn't block the page. */
	async function loadRecords(id: number): Promise<void> {
		records = null;
		recordsError = false;
		try {
			const res = await fetch(`/api/player/${id}/records`);
			if (!res.ok) throw new Error();
			const data: PlayerRecordsData = await res.json();
			if (id === playerId) records = data;
		} catch {
			if (id === playerId) recordsError = true;
		}
	}

	$effect(() => {
		if (!Number.isFinite(playerId)) return;
		load(playerId);
		loadRecords(playerId);
	});

	const clutch = $derived.by(() => {
		const range = cupAccuracy.filter((d) => d.cupsRemaining <= 3);
		const total = range.reduce((s, d) => s + d.total, 0);
		return total ? (range.reduce((s, d) => s + d.hits, 0) / total) * 100 : null;
	});

	const played = $derived(stats?.matchesPlayed ?? 0);
	const recentMatches = $derived(
		[...(player?.recentMatches ?? [])].sort(
			(a, b) => new Date(entryDate(b)).getTime() - new Date(entryDate(a)).getTime()
		)
	);
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-4 md:gap-6">
	{#if loading}
		<Skeleton class="h-32 w-full rounded-xl" />
		<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
			{#each { length: 8 }, i (i)}<Skeleton class="h-20 rounded-lg" />{/each}
		</div>
	{:else if loadError || !player || !stats}
		<LoadError what="ce joueur" onRetry={() => load(playerId)} />
	{:else}
		<!-- Header: name, LED Elo, record -->
		<Card.Root>
			<Card.Content class="flex items-center justify-between gap-4">
				<div class="flex min-w-0 flex-col gap-1">
					{#if player.name === 'Robin'}
						<span class="text-sm text-muted-foreground">Chef de projet</span>
					{/if}
					<h1 class="flex items-center gap-2 font-display text-2xl font-bold break-words">
						{player.name}
						{#if player.name === 'Amine'}
							<Crown class="size-6 shrink-0 text-gold" aria-label="Couronne" />
						{/if}
					</h1>
					<p class="text-sm text-muted-foreground tabular-nums">
						{formatRecord(stats.wins, stats.losses)}
						·
						<span class={winrateClass(played ? stats.winPercent : null)}>
							{played ? formatPercentInt(stats.winPercent) : '—'}
						</span>
						Winrate
					</p>
				</div>
				<div class="flex shrink-0 flex-col items-center gap-1 rounded-lg bg-board px-3 py-2">
					<span class="font-display text-xs font-semibold tracking-wide text-white/60 uppercase">
						Elo
					</span>
					<LedNumber
						value={player.elo}
						digits={4}
						class="led-md text-led"
						label={`Elo ${formatElo(player.elo)}`}
					/>
				</div>
			</Card.Content>
		</Card.Root>

		<!-- Stat tiles -->
		<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
			<StatTile label="Parties" value={formatInt(played)} />
			<StatTile label="Winrate" value={played ? formatPercentInt(stats.winPercent) : '—'} />
			<StatTile
				label="Précision"
				value={played ? formatPercent(stats.accuracy) : '—'}
				info="Tirs touchés (verre ou rebond) ÷ tirs."
			/>
			<StatTile
				label="Précision de contre"
				value={played ? formatPercent(stats.counterAccuracy) : '—'}
				info="Précision sur les tirs de contre, quand l'adversaire vient de vider ton rack."
			/>
			<StatTile
				label="Clutch (≤ 3 verres)"
				value={formatPercent(clutch)}
				info="Précision quand il reste 3 verres ou moins à l'adversaire."
			/>
			<StatTile
				label="Rebonds par partie"
				value={played ? formatPerGame(stats.bounceShots / played) : '—'}
			/>
			<StatTile
				label="Score de défense"
				value={played ? formatDeltaPts(stats.opponentsAccuracyDiff) : '—'}
				info="Écart entre la précision des adversaires contre toi et leur moyenne. Négatif = les adversaires visent moins bien contre toi."
			/>
		</div>

		<!-- Charts -->
		<CollapsibleSection title="Elo au fil du temps" icon={TrendingUp} open>
			{#snippet actions()}
				<ToggleGroup.Root
					type="single"
					variant="outline"
					value={xMode}
					onValueChange={(v) => v && (xMode = v as 'index' | 'date')}
					aria-label="Axe horizontal"
				>
					<ToggleGroup.Item value="index" class={SEGMENT}>Parties</ToggleGroup.Item>
					<ToggleGroup.Item value="date" class={SEGMENT}>Dates</ToggleGroup.Item>
				</ToggleGroup.Root>
			{/snippet}
			{#if player.recentMatches.length > 0}
				<EloChart matches={player.recentMatches} {xMode} />
			{:else}
				<p class="text-muted-foreground">Pas encore de partie jouée.</p>
			{/if}
		</CollapsibleSection>

		<PlayerRecords
			{records}
			error={recordsError}
			hasPlayed={player.matchesPlayed > 0}
			onRetry={() => loadRecords(playerId)}
		/>

		<CollapsibleSection title="Précision par verres restants" icon={Target}>
			{#if cupAccuracy.some((d) => d.total > 0)}
				<CupAccuracyChart data={cupAccuracy} />
			{:else}
				<p class="text-muted-foreground">Pas encore de tir enregistré.</p>
			{/if}
		</CollapsibleSection>

		<MatchupTable {playerId} kind="opponents" />
		<MatchupTable {playerId} kind="partners" />

		<CollapsibleSection title="Parties récentes" icon={Gamepad}>
			{#if recentMatches.length === 0}
				<p class="text-muted-foreground">Pas encore de partie jouée.</p>
			{:else}
				<HScroll>
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>Date</Table.Head>
								<Table.Head>Adversaires</Table.Head>
								<Table.Head>Résultat</Table.Head>
								<Table.Head class="text-right">Elo</Table.Head>
								<Table.Head class="w-6"><span class="sr-only">Ouvrir</span></Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							<!-- A series is one row: BO badge, games score, its single Elo change (spec §8.9) -->
							{#each recentMatches as match (`${match.kind}-${match.id}`)}
								<Table.Row class="cursor-pointer" onclick={() => goTo(entryHref(match))}>
									<Table.Cell class="tabular-nums">
										{formatDate(entryDate(match))}
										{#if match.kind === 'series'}
											<Badge variant="neutral" class="ml-1">BO{match.bestOf}</Badge>
										{/if}
									</Table.Cell>
									<Table.Cell class="max-w-40 truncate">
										{match.opponents.map((o) => o.name).join(' & ')}
									</Table.Cell>
									<Table.Cell>
										<Badge variant={match.won ? 'victory' : 'defeat'} class="tabular-nums">
											{entryResultLabel(match)}
										</Badge>
									</Table.Cell>
									<Table.Cell
										class={cn(
											'text-right font-medium tabular-nums',
											eloDeltaClass(match.eloVariation)
										)}
									>
										{match.eloVariation === null ? '—' : formatSigned(match.eloVariation)}
									</Table.Cell>
									<Table.Cell class="w-6 text-muted-foreground">
										<ChevronRight class="size-4" aria-hidden="true" />
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</HScroll>
			{/if}
		</CollapsibleSection>
	{/if}
</div>
