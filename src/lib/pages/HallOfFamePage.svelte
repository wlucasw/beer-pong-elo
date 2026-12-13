<script lang="ts">
	import { onMount } from 'svelte';
	import Award from '@lucide/svelte/icons/award';
	import Hourglass from '@lucide/svelte/icons/hourglass';
	import Zap from '@lucide/svelte/icons/zap';
	import MoveVertical from '@lucide/svelte/icons/move-vertical';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Activity from '@lucide/svelte/icons/activity';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import Gem from '@lucide/svelte/icons/gem';
	import Flame from '@lucide/svelte/icons/flame';
	import Handshake from '@lucide/svelte/icons/handshake';
	import HeartCrack from '@lucide/svelte/icons/heart-crack';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import CircleOff from '@lucide/svelte/icons/circle-off';
	import Swords from '@lucide/svelte/icons/swords';
	import Skull from '@lucide/svelte/icons/skull';
	import Target from '@lucide/svelte/icons/target';
	import type {
		HallOfFameData,
		HallOfFameDuoEntry,
		HallOfFameMatchEntry,
		HallOfFameOpponentEntry
	} from '$lib/types';
	import { MIN_GAMES_FOR_CAREER_STAT, MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY } from '$lib/constants';
	import { formatDate, formatPercent, formatSigned, plural } from '$lib/format';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import HallOfFameCard, { type HofRow } from '$lib/components/app/stats/HallOfFameCard.svelte';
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

	const careerMin = `Min. ${plural(MIN_GAMES_FOR_CAREER_STAT, 'partie')}`;
	const duoMin = `${careerMin} ensemble`;
	const faceMin = `${careerMin} face à face`;

	function matchRow(e: HallOfFameMatchEntry, unit: string, prefix = ''): HofRow {
		// « 1 contre », « 3 contres »
		if (unit.endsWith('s') && Math.abs(e.value) <= 1) unit = unit.slice(0, -1);
		return {
			rank: e.rank,
			names: `${e.teamA.join(' & ')} vs ${e.teamB.join(' & ')}`,
			sub: formatDate(e.createdAt),
			value: `${prefix}${e.value}`,
			unit,
			href: `/match/${e.matchId}/recap`
		};
	}

	function duoRow(e: HallOfFameDuoEntry): HofRow {
		return {
			rank: e.rank,
			names: `${e.player1Name} & ${e.player2Name}`,
			sub: `${plural(e.games, 'partie')} ensemble`,
			value: formatSigned(e.valuePct),
			unit: ' pts'
		};
	}

	function opponentRow(e: HallOfFameOpponentEntry): HofRow {
		return {
			rank: e.rank,
			names: `${e.playerName} face à ${e.opponentName}`,
			sub: plural(e.games, 'partie'),
			value: formatSigned(e.valuePct),
			unit: ' pts',
			href: `/player/${e.playerId}`
		};
	}

	const categories = $derived(
		data
			? [
					{
						title: 'Parties les plus longues',
						icon: Hourglass,
						rows: data.longestGames.map((e) => matchRow(e, ' tirs'))
					},
					{
						title: 'Parties les plus courtes',
						icon: Zap,
						rows: data.shortestGames.map((e) => matchRow(e, ' tirs'))
					},
					{
						title: 'Plus de rebonds par partie',
						icon: MoveVertical,
						rows: data.mostBouncesPerGame.map((e) => ({
							rank: e.rank,
							names: e.playerName,
							value: String(e.value).replace('.', ','),
							unit: ' / partie',
							href: `/player/${e.playerId}`
						}))
					},
					{
						title: 'Plus de contres dans une partie',
						icon: Repeat,
						rows: data.mostCountersInGame.map((e) => matchRow(e, ' contres'))
					},
					{
						title: 'Plus grand choc Elo',
						icon: Activity,
						rows: data.biggestEloSwings.map((e) => matchRow(e, ' Elo', '±'))
					},
					{
						title: 'Meilleure précision de contre',
						subtitle: `Carrière · ${careerMin}`,
						icon: Crosshair,
						rows: data.bestCounterAccuracy.map((e) => ({
							rank: e.rank,
							names: e.playerName,
							value: formatPercent(e.value),
							href: `/player/${e.playerId}`
						}))
					},
					{
						title: 'Meilleure précision en une partie',
						subtitle: `Min. ${MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY} tirs dans la partie`,
						icon: Gem,
						rows: data.bestSingleGameAccuracy.map((e) => ({
							rank: e.rank,
							names: e.playerName,
							sub: formatDate(e.createdAt),
							value: formatPercent(e.value),
							href: `/match/${e.matchId}/recap`
						}))
					},
					{
						title: 'Plus de contres par un joueur',
						icon: Flame,
						rows: data.mostCountersScoredInGame.map((e) => ({
							rank: e.rank,
							names: e.playerName,
							sub: formatDate(e.createdAt),
							value: String(e.value),
							unit: e.value > 1 ? ' contres' : ' contre',
							href: `/match/${e.matchId}/recap`
						}))
					},
					{
						title: 'Duo qui booste le winrate',
						subtitle: duoMin,
						icon: Handshake,
						rows: data.bestDuoWinRate.map(duoRow)
					},
					{
						title: 'Duo qui plombe le winrate',
						subtitle: duoMin,
						icon: HeartCrack,
						rows: data.worstDuoWinRate.map(duoRow)
					},
					{
						title: 'Duo qui booste la précision',
						subtitle: duoMin,
						icon: Sparkles,
						rows: data.bestDuoAccuracy.map(duoRow)
					},
					{
						title: 'Duo qui plombe la précision',
						subtitle: duoMin,
						icon: CircleOff,
						rows: data.worstDuoAccuracy.map(duoRow)
					},
					{
						title: 'Meilleur winrate contre un adversaire',
						subtitle: faceMin,
						icon: Swords,
						rows: data.bestOpponentWinRate.map(opponentRow)
					},
					{
						title: 'Plus grande bête noire',
						subtitle: faceMin,
						icon: Skull,
						rows: data.worstOpponentWinRate.map(opponentRow)
					},
					{
						title: 'Plus précis contre un adversaire',
						subtitle: faceMin,
						icon: Target,
						rows: data.bestOpponentAccuracy.map(opponentRow)
					},
					{
						title: 'Moins précis contre un adversaire',
						subtitle: faceMin,
						icon: CircleOff,
						rows: data.worstOpponentAccuracy.map(opponentRow)
					}
				]
			: []
	);
</script>

<div class="mx-auto flex w-full max-w-4xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<Award class="size-6 text-primary" aria-hidden="true" />
		Hall of Fame
	</h1>

	{#if loading}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
			{#each { length: 4 }, i (i)}<Skeleton class="h-56 rounded-xl" />{/each}
		</div>
	{:else if loadError || !data}
		<LoadError what="le Hall of Fame" onRetry={load} />
	{:else}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
			{#each categories as category (category.title)}
				<HallOfFameCard {...category} />
			{/each}
		</div>
	{/if}
</div>
