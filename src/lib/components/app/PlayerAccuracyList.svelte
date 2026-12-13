<script lang="ts">
	import type { Shot } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { formatPercent } from '$lib/format';

	// Live accuracy per player (style guide §9.11 « below the fold »)
	let {
		shots,
		sidePlayers,
		tags
	}: {
		shots: Shot[];
		sidePlayers: Record<Side, string[]>;
		tags: Map<string, string>;
	} = $props();

	function stats(name: string) {
		const own = shots.filter((s) => s.player === name);
		const hits = own.filter((s) => s.hit).length;
		return { hits, total: own.length, pct: own.length ? (hits / own.length) * 100 : null };
	}
</script>

<ul class="flex flex-col">
	{#each ['A', 'B'] as const as side (side)}
		{#each sidePlayers[side] as name (name)}
			{@const s = stats(name)}
			<li
				class={cn(
					'flex min-h-11 items-center gap-3 border-b border-l-[3px] border-b-border py-1 pl-3 last:border-b-0',
					SIDE_CLASSES[side].barColor
				)}
			>
				<span class="w-10 font-display font-bold tracking-wide uppercase">{tags.get(name)}</span>
				<span class="min-w-0 flex-1 truncate text-muted-foreground">{name}</span>
				<span class="text-sm text-muted-foreground tabular-nums">{s.hits}/{s.total}</span>
				<span class="w-16 text-right font-semibold tabular-nums">{formatPercent(s.pct)}</span>
			</li>
		{/each}
	{/each}
</ul>
