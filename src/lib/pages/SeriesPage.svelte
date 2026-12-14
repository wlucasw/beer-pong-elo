<script lang="ts">
	import { onMount } from 'svelte';
	import Swords from '@lucide/svelte/icons/swords';
	import Play from '@lucide/svelte/icons/play';
	import SkipForward from '@lucide/svelte/icons/skip-forward';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Flag from '@lucide/svelte/icons/flag';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { SeriesFull, SeriesGame, SeriesShot, SeriesTeam } from '$lib/types';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES } from '$lib/sides';
	import { playerTags, sideNameLabel } from '$lib/players';
	import { sideOfTeam, teamOnSide } from '$lib/series';
	import { formatLongDate, formatPercent, formatSigned, formatTime } from '$lib/format';
	import { eloDeltaClass } from '$lib/stat-colors';
	import { TEAM_COLOR, TEAMS, teamElo, teamLabel, teamPlayers, teamScore } from '$lib/seriesView';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LedNumber from '$lib/components/app/LedNumber.svelte';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';
	import TeamRecapCard from '$lib/components/app/series/TeamRecapCard.svelte';
	import SeriesResult from '$lib/components/app/series/SeriesResult.svelte';
	import NextGameSheet from '$lib/components/app/series/NextGameSheet.svelte';
	import ReopenGameDialog from '$lib/components/app/series/ReopenGameDialog.svelte';
	import ForfeitSeriesDialog from '$lib/components/app/series/ForfeitSeriesDialog.svelte';

	// Series page (spec §8.5): score, team stats over every game, the games, and actions
	let { params = {} }: { params?: { id?: string } } = $props();

	let series = $state<SeriesFull | null>(null);
	let shots = $state<SeriesShot[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	let nextOpen = $state(false);
	let reopenOpen = $state(false);
	let forfeitOpen = $state(false);

	const routeId = () =>
		params?.id ??
		(typeof window !== 'undefined' ? window.location.pathname.split('/')[2] : undefined);

	async function load() {
		loading = series === null;
		loadError = false;
		try {
			const id = routeId();
			const [seriesRes, shotsRes] = await Promise.all([
				fetch(`/api/series/${id}`),
				fetch(`/api/series/${id}/shots`)
			]);
			if (!seriesRes.ok || !shotsRes.ok) throw new Error();
			series = await seriesRes.json();
			shots = (await shotsRes.json()) ?? [];
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const tags = $derived(
		playerTags(series ? [...series.team1, ...series.team2].map((p) => p.name) : [])
	);
	const isOngoing = $derived(series?.status === 'ONGOING');
	const ongoingGame = $derived(series?.games.find((g) => g.status === 'ONGOING'));
	const lastGame = $derived(series?.games.at(-1));
	const lastFinished = $derived(series?.games.filter((g) => g.status === 'FINISHED').at(-1));
	// Reopen: only while a later game, if any, has no shots (spec §3.7)
	const canReopen = $derived.by(() => {
		if (!series || !isOngoing || !lastFinished) return false;
		const laterIds = series.games
			.filter((g) => g.gameNumber > lastFinished.gameNumber)
			.map((g) => g.id);
		return !shots.some((s) => laterIds.includes(s.matchId));
	});
	const nextNumber = $derived(Math.max(0, ...(series?.games.map((g) => g.gameNumber) ?? [])) + 1);
	const minBalls = $derived(Math.max(1, series?.team1.length ?? 1, series?.team2.length ?? 1));

	function result(team: SeriesTeam): 'win' | 'loss' | null {
		if (!series?.winnerTeam) return null;
		return series.winnerTeam === team ? 'win' : 'loss';
	}

	function gameWinner(game: SeriesGame): SeriesTeam | null {
		if (game.status !== 'FINISHED') return null;
		if (game.winnerA) return teamOnSide(game.gameNumber, 'A');
		if (game.winnerB) return teamOnSide(game.gameNumber, 'B');
		return null;
	}

	function cupsLeft(game: SeriesGame, team: SeriesTeam): number | null {
		return sideOfTeam(game.gameNumber, team) === 'A'
			? game.teamARemainingCups
			: game.teamBRemainingCups;
	}

	function gameAccuracy(game: SeriesGame, team: SeriesTeam): number | null {
		const side = sideOfTeam(game.gameNumber, team);
		const own = shots.filter((s) => s.matchId === game.id && s.team === side);
		return own.length ? (own.filter((s) => s.hit).length / own.length) * 100 : null;
	}

	function openGame(game: SeriesGame) {
		goTo(game.status === 'ONGOING' ? `/match/${game.id}/record` : `/match/${game.id}/recap`);
	}
</script>

<div class="mx-auto flex w-full max-w-md flex-col gap-4">
	{#if loading}
		<Skeleton class="h-9 w-48" />
		<Skeleton class="h-6 w-64" />
		<Skeleton class="h-32 w-full rounded-xl" />
		<Skeleton class="h-56 w-full rounded-xl" />
	{:else if loadError || !series}
		<LoadError what="la série" onRetry={load} />
	{:else}
		<header class="flex flex-col gap-1">
			<div class="flex flex-wrap items-center gap-2">
				<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
					<Swords class="size-6 text-primary" aria-hidden="true" />
					Série #{series.id}
				</h1>
				<Badge variant="neutral">BO{series.bestOf}</Badge>
				{#if isOngoing}
					<Badge variant="live">
						<span class="size-1.5 animate-pulse rounded-full bg-counter"></span>
						En cours
					</Badge>
				{:else if series.forfeit}
					<Badge variant="defeat">Par forfait</Badge>
				{:else}
					<Badge variant="neutral">Terminée</Badge>
				{/if}
			</div>
			<p class="text-sm text-muted-foreground first-letter:uppercase">
				{formatLongDate(series.createdAt)} · {formatTime(series.createdAt)}
			</p>
		</header>

		<Card.Root>
			<Card.Content class="flex flex-col gap-4">
				<div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
					{#each TEAMS as team (team)}
						{@const elo = teamElo(series, team)}
						<div
							class={cn(
								'flex min-w-0 flex-col gap-0.5',
								team === 1
									? cn('border-l-[3px] pl-2', SIDE_CLASSES[TEAM_COLOR[1]].barColor)
									: cn('order-last items-end border-r-[3px] pr-2 text-right', 'border-r-side-b')
							)}
						>
							<span class="w-full truncate font-semibold">{teamLabel(series, team)}</span>
							{#if elo !== null}
								<span class={cn('text-sm font-semibold tabular-nums', eloDeltaClass(elo))}>
									Elo {formatSigned(elo)}
								</span>
							{/if}
						</div>
						{#if team === 1}
							<div class="flex items-center gap-2">
								<LedNumber
									value={teamScore(series, 1)}
									digits={1}
									label={`${teamLabel(series, 1)} : ${teamScore(series, 1)}`}
									class="led-md"
								/>
								<span class="font-display text-2xl text-muted-foreground" aria-hidden="true">–</span
								>
								<LedNumber
									value={teamScore(series, 2)}
									digits={1}
									label={`${teamLabel(series, 2)} : ${teamScore(series, 2)}`}
									class="led-md"
								/>
							</div>
						{/if}
					{/each}
				</div>
				<SeriesResult {series} showElo={false} />
			</Card.Content>
		</Card.Root>

		{#if isOngoing}
			<div class="flex flex-col gap-2">
				{#if ongoingGame}
					<Button size="lg" class="w-full" onclick={() => openGame(ongoingGame)}>
						<Play /> Reprendre la partie {ongoingGame.gameNumber}
					</Button>
				{:else}
					<Button size="lg" class="w-full" onclick={() => (nextOpen = true)}>
						<SkipForward /> Partie suivante
					</Button>
				{/if}
				{#if canReopen}
					<Button variant="secondary" class="w-full" onclick={() => (reopenOpen = true)}>
						<RotateCcw /> Rouvrir la dernière partie
					</Button>
				{/if}
				<Button
					variant="ghost"
					class="w-full text-destructive"
					onclick={() => (forfeitOpen = true)}
				>
					<Flag /> Abandonner la série
				</Button>
			</div>
		{/if}

		<Card.Root>
			<Card.Header>
				<Card.Title>Parties</Card.Title>
			</Card.Header>
			<Card.Content>
				{#if series.games.length === 0}
					<p class="text-muted-foreground">Aucune partie jouée.</p>
				{:else}
					<ul class="flex flex-col">
						{#each series.games as game (game.id)}
							{@const winner = gameWinner(game)}
							{@const cups1 = cupsLeft(game, 1)}
							{@const cups2 = cupsLeft(game, 2)}
							{@const acc1 = gameAccuracy(game, 1)}
							{@const acc2 = gameAccuracy(game, 2)}
							{@const details = [
								cups1 !== null && cups2 !== null ? `Verres ${cups1} – ${cups2}` : null,
								acc1 !== null || acc2 !== null
									? `Précision ${formatPercent(acc1)} – ${formatPercent(acc2)}`
									: null
							].filter(Boolean)}
							<li class="border-b border-border last:border-b-0">
								<button
									type="button"
									class="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-colors duration-150 hover:bg-muted"
									onclick={() => openGame(game)}
								>
									<div class="flex min-w-0 flex-1 flex-col gap-0.5">
										<span class="flex min-w-0 items-center gap-2">
											<span class="font-semibold whitespace-nowrap">Partie {game.gameNumber}</span>
											{#if winner}
												<span class={cn('truncate text-sm', SIDE_CLASSES[TEAM_COLOR[winner]].text)}>
													Victoire de {teamLabel(series, winner)}
												</span>
											{:else if game.status === 'ONGOING'}
												<Badge variant="live">En cours</Badge>
											{:else if game.status === 'ABANDONED'}
												<Badge variant="neutral">Abandonnée</Badge>
											{/if}
										</span>
										{#if details.length}
											<span class="text-sm text-muted-foreground tabular-nums">
												{details.join(' · ')}
											</span>
										{/if}
									</div>
									<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>

		{#each TEAMS as team (team)}
			<TeamRecapCard
				{team}
				color={TEAM_COLOR[team]}
				players={teamPlayers(series, team)}
				{shots}
				{tags}
				result={result(team)}
				eloVariation={teamElo(series, team)}
			/>
		{/each}

		{#if isOngoing}
			<NextGameSheet
				bind:open={nextOpen}
				seriesId={series.id}
				bestOf={series.bestOf}
				gameNumber={nextNumber}
				defaultBalls={lastGame?.numberOfShotByMatch ?? minBalls}
				{minBalls}
				onConflict={load}
			/>
			<ReopenGameDialog bind:open={reopenOpen} seriesId={series.id} onConflict={load} />
			<ForfeitSeriesDialog
				bind:open={forfeitOpen}
				seriesId={series.id}
				teams={TEAMS.map((team) => ({
					team,
					label: sideNameLabel(teamPlayers(series!, team).map((p) => p.name)),
					color: TEAM_COLOR[team]
				}))}
				onDone={load}
			/>
		{/if}
	{/if}
</div>
