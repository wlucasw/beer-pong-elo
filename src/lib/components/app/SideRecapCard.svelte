<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import type { Shot } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { sideNameLabel } from '$lib/players';
	import { formatInt, formatPercent, formatSigned } from '$lib/format';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import SideDot from './SideDot.svelte';
	import PlayerAccuracyList from './PlayerAccuracyList.svelte';

	// One side of a finished (or ongoing) match on the recap page
	let {
		side,
		players,
		shots,
		tags,
		result,
		eloVariation
	}: {
		side: Side;
		players: string[];
		shots: Shot[];
		tags: Map<string, string>;
		/** null while the match is still being played */
		result: 'win' | 'loss' | null;
		eloVariation: number | null;
	} = $props();

	const own = $derived(shots.filter((s) => s.team === side));
	// A bounce sinks two cups
	const cupsSunk = $derived(own.reduce((n, s) => n + (s.bounceCup ? 2 : s.hit ? 1 : 0), 0));
	const accuracy = $derived(
		own.length ? (own.filter((s) => s.hit).length / own.length) * 100 : null
	);
	const sidePlayers = $derived({
		A: side === 'A' ? players : [],
		B: side === 'B' ? players : []
	});
</script>

<Card.Root
	class={cn(
		'border-l-[3px]',
		result === 'win' && 'ring-2',
		SIDE_CLASSES[side].barColor,
		result === 'win' && SIDE_CLASSES[side].ring
	)}
>
	<Card.Header>
		<Card.Title class="flex items-center gap-2">
			<SideDot {side} />
			<span class="min-w-0 flex-1 truncate">{sideNameLabel(players)}</span>
			{#if result === 'win'}
				<Badge variant="victory"><Check /> Victoire</Badge>
			{:else if result === 'loss'}
				<Badge variant="defeat"><X /> Défaite</Badge>
			{/if}
		</Card.Title>
		{#if eloVariation !== null}
			<Card.Description>
				Elo
				<span
					class={cn(
						'font-semibold tabular-nums',
						eloVariation > 0 && 'text-hit',
						eloVariation < 0 && 'text-negative'
					)}>{formatSigned(eloVariation)}</span
				>
			</Card.Description>
		{/if}
	</Card.Header>
	<Card.Content class="flex flex-col gap-4">
		<dl class="grid grid-cols-3 gap-2">
			{#each [{ label: 'Tirs', value: formatInt(own.length) }, { label: 'Verres rentrés', value: formatInt(cupsSunk) }, { label: 'Précision', value: formatPercent(accuracy) }] as tile (tile.label)}
				<div class="rounded-lg bg-muted p-3">
					<dt class="text-xs text-muted-foreground">{tile.label}</dt>
					<dd class="text-xl font-semibold tabular-nums">{tile.value}</dd>
				</div>
			{/each}
		</dl>
		{#if own.length}
			<PlayerAccuracyList {shots} {sidePlayers} {tags} />
		{/if}
	</Card.Content>
</Card.Root>
