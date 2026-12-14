<script lang="ts">
	import { onMount } from 'svelte';
	import HistoryIcon from '@lucide/svelte/icons/history';
	import Calendar from '@lucide/svelte/icons/calendar';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Play from '@lucide/svelte/icons/play';
	import type { MatchLite, SeriesFull } from '$lib/types';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { sideNameLabel } from '$lib/players';
	import {
		formatElo,
		formatEvening,
		formatInt,
		formatPercent,
		formatPercentInt,
		formatTime,
		plural
	} from '$lib/format';
	import { winrateClass } from '$lib/stat-colors';
	import * as Card from '$lib/components/ui/card';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import * as Table from '$lib/components/ui/table';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import EmptyState from '$lib/components/app/stats/EmptyState.svelte';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';
	import HistorySeriesCard from '$lib/components/app/series/HistorySeriesCard.svelte';

	// History (style guide §9.16): one collapsible group per evening
	type PlayerStat = { name: string; wins: number; games: number; hits: number; shots: number };
	/** One card of an evening: a single match, or a whole series (spec §8.8) */
	type HistoryCard =
		| { kind: 'match'; id: number; at: number; match: MatchLite }
		| { kind: 'series'; id: number; at: number; series: SeriesFull };
	type Evening = {
		key: string;
		start: Date;
		/** Every finished game of the evening, series games included: the stats table counts games */
		games: MatchLite[];
		cards: HistoryCard[];
		playerStats: PlayerStat[];
	};

	/** Every finished game, by its own date (stats table) */
	let games = $state<MatchLite[]>([]);
	/** Finished single matches (cards) */
	let matches = $state<MatchLite[]>([]);
	/** Finished series (one card each, in the evening of their first game) */
	let seriesList = $state<SeriesFull[]>([]);
	let loading = $state(true);
	let loadError = $state(false);
	/** Open state per evening; the most recent one starts open */
	let openGroups = $state<Record<string, boolean>>({});

	async function load() {
		loading = true;
		loadError = false;
		try {
			const [gamesRes, matchesRes, seriesRes] = await Promise.all([
				fetch('/api/match?finished=1'),
				fetch('/api/match?finished=1&standalone=1'),
				fetch('/api/series?status=FINISHED')
			]);
			if (!gamesRes.ok || !matchesRes.ok || !seriesRes.ok) throw new Error();
			games = await gamesRes.json();
			matches = await matchesRes.json();
			seriesList = await seriesRes.json();
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	// An evening runs from noon to noon: shift by 12h and use the local date
	function eveningStart(date: Date): Date {
		const shifted = new Date(date.getTime() - 12 * 60 * 60 * 1000);
		return new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate());
	}

	function playerStats(evening: MatchLite[]): PlayerStat[] {
		const stats: Record<string, PlayerStat> = {};
		const ensure = (name: string) =>
			(stats[name] ??= { name, wins: 0, games: 0, hits: 0, shots: 0 });
		for (const match of evening) {
			for (const { player } of match.teamAmineSide) {
				ensure(player.name).games++;
				if (match.winnerA) stats[player.name].wins++;
			}
			for (const { player } of match.teamRobinSide) {
				ensure(player.name).games++;
				if (match.winnerB) stats[player.name].wins++;
			}
			for (const s of match.shotStats) {
				ensure(s.playerName).hits += s.hits;
				stats[s.playerName].shots += s.total;
			}
		}
		return Object.values(stats).sort((a, b) => b.wins / b.games - a.wins / a.games);
	}

	const evenings = $derived.by<Evening[]>(() => {
		// Local scratch map, rebuilt on each run: no reactivity needed
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const byKey = new Map<string, Evening>();
		const eveningOf = (date: string) => {
			const start = eveningStart(new Date(date));
			const key = start.toISOString();
			if (!byKey.has(key)) byKey.set(key, { key, start, games: [], cards: [], playerStats: [] });
			return byKey.get(key)!;
		};
		for (const game of games) eveningOf(game.createdAt).games.push(game);
		for (const match of matches) {
			const at = new Date(match.createdAt).getTime();
			eveningOf(match.createdAt).cards.push({ kind: 'match', id: match.id, at, match });
		}
		for (const series of seriesList) {
			const at = new Date(series.createdAt).getTime();
			eveningOf(series.createdAt).cards.push({ kind: 'series', id: series.id, at, series });
		}
		return [...byKey.values()]
			.sort((a, b) => b.start.getTime() - a.start.getTime())
			.map((e) => ({
				...e,
				cards: e.cards.sort((a, b) => b.at - a.at),
				playerStats: playerStats(e.games)
			}));
	});

	function isOpen(key: string, index: number) {
		return openGroups[key] ?? index === 0;
	}

	function sideOf(match: MatchLite, side: Side) {
		return side === 'A' ? match.teamAmineSide : match.teamRobinSide;
	}

	function winner(match: MatchLite): Side | null {
		return match.winnerA ? 'A' : match.winnerB ? 'B' : null;
	}
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<HistoryIcon class="size-6 text-primary" aria-hidden="true" />
		Historique
	</h1>

	{#if loading}
		{#each { length: 3 }, i (i)}<Skeleton class="h-14 w-full rounded-xl" />{/each}
	{:else if loadError}
		<LoadError what="l'historique" onRetry={load} />
	{:else if evenings.length === 0}
		<Card.Root>
			<EmptyState icon={HistoryIcon} title="Aucune partie enregistrée">
				{#snippet action()}
					<Button onclick={() => goTo('/match/setup')}><Play /> Nouvelle partie</Button>
				{/snippet}
			</EmptyState>
		</Card.Root>
	{:else}
		{#each evenings as evening, index (evening.key)}
			{@const open = isOpen(evening.key, index)}
			<Collapsible.Root
				{open}
				onOpenChange={(value) => (openGroups = { ...openGroups, [evening.key]: value })}
				class="flex flex-col gap-3"
			>
				<Collapsible.Trigger
					class="flex min-h-14 w-full items-center gap-3 rounded-xl bg-card px-4 text-left shadow-sm ring-1 ring-border transition-colors duration-150 hover:bg-muted dark:shadow-none"
				>
					<Calendar class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
					<span class="flex-1 font-display text-lg font-semibold">
						{formatEvening(evening.start)}
					</span>
					<span class="text-sm text-muted-foreground">{plural(evening.games.length, 'partie')}</span
					>
					<ChevronDown
						class={cn(
							'size-5 text-muted-foreground transition-transform duration-200',
							open && 'rotate-180'
						)}
						aria-hidden="true"
					/>
				</Collapsible.Trigger>

				<Collapsible.Content class="flex flex-col gap-3">
					{#if evening.playerStats.length > 0}
						<Card.Root class="py-2 md:py-2">
							<Table.Root>
								<Table.Header>
									<Table.Row>
										<Table.Head class="pl-4">Joueur</Table.Head>
										<Table.Head class="text-right">Parties</Table.Head>
										<Table.Head class="text-right">Winrate</Table.Head>
										<Table.Head class="pr-4 text-right">Précision</Table.Head>
									</Table.Row>
								</Table.Header>
								<Table.Body>
									{#each evening.playerStats as stat (stat.name)}
										{@const winrate = (stat.wins / stat.games) * 100}
										<Table.Row>
											<Table.Cell class="max-w-36 truncate pl-4">{stat.name}</Table.Cell>
											<Table.Cell class="text-right tabular-nums"
												>{formatInt(stat.games)}</Table.Cell
											>
											<Table.Cell class={cn('text-right tabular-nums', winrateClass(winrate))}>
												{formatPercentInt(winrate)}
											</Table.Cell>
											<Table.Cell class="pr-4 text-right tabular-nums">
												{stat.shots ? formatPercent((stat.hits / stat.shots) * 100) : '—'}
											</Table.Cell>
										</Table.Row>
									{/each}
								</Table.Body>
							</Table.Root>
						</Card.Root>
					{/if}

					{#each evening.cards as card (`${card.kind}-${card.id}`)}
						{#if card.kind === 'series'}
							<HistorySeriesCard series={card.series} />
						{:else}
							{@const match = card.match}
							{@const won = winner(match)}
							<button
								type="button"
								onclick={() => goTo(`/match/${match.id}/recap`)}
								class="flex flex-col gap-3 rounded-xl bg-card p-4 text-left shadow-sm ring-1 ring-border transition-colors duration-150 hover:bg-muted dark:shadow-none"
							>
								<span
									class="flex w-full items-center justify-between text-sm text-muted-foreground"
								>
									<span class="tabular-nums">{formatTime(match.createdAt)}</span>
									<span>Partie #{match.id}</span>
								</span>
								<span class="grid w-full grid-cols-2 gap-3">
									{#each ['A', 'B'] as const as side (side)}
										<span
											class={cn(
												'flex flex-col gap-1.5 rounded-r-lg border-l-[3px] py-1 pl-3',
												SIDE_CLASSES[side].barColor,
												won === side && cn('ring-1', SIDE_CLASSES[side].ring)
											)}
										>
											{#each sideOf(match, side) as entry (entry.player.name)}
												<span class="flex items-center justify-between gap-2 pr-2 text-sm">
													<span class="truncate">{entry.player.name}</span>
													<Badge variant="neutral">{formatElo(entry.player.elo)}</Badge>
												</span>
											{/each}
										</span>
									{/each}
								</span>
								{#if won}
									<span class="flex items-center gap-2 font-medium">
										<Trophy class={cn('size-4', SIDE_CLASSES[won].text)} aria-hidden="true" />
										Victoire de {sideNameLabel(sideOf(match, won).map((e) => e.player.name))}
									</span>
								{/if}
							</button>
						{/if}
					{/each}
				</Collapsible.Content>
			</Collapsible.Root>
		{/each}
	{/if}
</div>
