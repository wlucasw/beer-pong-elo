<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import type { Player, SeriesShot, SeriesTeam } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { sideNameLabel } from '$lib/players';
	import { sideOfTeam } from '$lib/series';
	import { formatInt, formatPercent, formatSigned } from '$lib/format';
	import { eloDeltaClass } from '$lib/stat-colors';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import SideDot from '../SideDot.svelte';

	// One team over all the games of a series: same layout as SideRecapCard (spec §8.5).
	// A team changes side every game, so its shots are those taken from its side of each game.
	let {
		team,
		color,
		players,
		shots,
		tags,
		result,
		eloVariation
	}: {
		team: SeriesTeam;
		/** Team colour on series screens (game 1 side). */
		color: Side;
		players: Player[];
		/** All shots of the series. */
		shots: SeriesShot[];
		tags: Map<string, string>;
		result: 'win' | 'loss' | null;
		eloVariation: number | null;
	} = $props();

	const own = $derived(shots.filter((s) => s.team === sideOfTeam(s.gameNumber, team)));
	const accuracyOf = (list: SeriesShot[]) =>
		list.length ? (list.filter((s) => s.hit).length / list.length) * 100 : null;
	const counter = $derived(own.filter((s) => s.isCounter));
	const tiles = $derived([
		{ label: 'Tirs', value: formatInt(own.length) },
		// A bounce sinks two cups
		{
			label: 'Verres rentrés',
			value: formatInt(own.reduce((n, s) => n + (s.bounceCup ? 2 : s.hit ? 1 : 0), 0))
		},
		{ label: 'Précision', value: formatPercent(accuracyOf(own)) },
		{ label: 'Précision de contre', value: formatPercent(accuracyOf(counter)) },
		{ label: 'Rebonds', value: formatInt(own.filter((s) => s.bounceCup).length) }
	]);
	// Grouped by player id, not by name (frontend caveat 1)
	const lines = $derived(
		players.map((player) => {
			const mine = own.filter((s) => s.playerId === player.id);
			const hits = mine.filter((s) => s.hit).length;
			return { player, hits, total: mine.length, pct: accuracyOf(mine) };
		})
	);
</script>

<Card.Root
	class={cn(
		'border-l-[3px]',
		result === 'win' && 'ring-2',
		SIDE_CLASSES[color].barColor,
		result === 'win' && SIDE_CLASSES[color].ring
	)}
>
	<Card.Header>
		<Card.Title class="flex items-center gap-2">
			<SideDot side={color} />
			<span class="min-w-0 flex-1 truncate">{sideNameLabel(players.map((p) => p.name))}</span>
			{#if result === 'win'}
				<Badge variant="victory"><Check /> Victoire</Badge>
			{:else if result === 'loss'}
				<Badge variant="defeat"><X /> Défaite</Badge>
			{/if}
		</Card.Title>
		{#if eloVariation !== null}
			<Card.Description>
				Elo
				<span class={cn('font-semibold tabular-nums', eloDeltaClass(eloVariation))}
					>{formatSigned(eloVariation)}</span
				>
			</Card.Description>
		{/if}
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		<dl class="grid grid-cols-3 gap-2">
			{#each tiles as tile (tile.label)}
				<div class="rounded-lg bg-muted p-3">
					<dt class="text-xs text-muted-foreground">{tile.label}</dt>
					<dd class="text-xl font-semibold tabular-nums">{tile.value}</dd>
				</div>
			{/each}
		</dl>
		{#if own.length}
			<ul class="flex flex-col">
				{#each lines as line (line.player.id)}
					<li
						class={cn(
							'flex min-h-11 items-center gap-3 border-b border-l-[3px] border-b-border py-1 pl-3 last:border-b-0',
							SIDE_CLASSES[color].barColor
						)}
					>
						<span class="w-10 font-display font-bold tracking-wide uppercase"
							>{tags.get(line.player.name)}</span
						>
						<span class="min-w-0 flex-1 truncate text-muted-foreground">{line.player.name}</span>
						<span class="text-sm text-muted-foreground tabular-nums">{line.hits}/{line.total}</span>
						<span class="w-16 text-right font-semibold tabular-nums">{formatPercent(line.pct)}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
	</Card.Content>
</Card.Root>
