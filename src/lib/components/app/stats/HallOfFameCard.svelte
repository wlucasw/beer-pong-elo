<script lang="ts" module>
	export type HofRow = {
		rank: number;
		/** Names; for a match, both sides are given and joined by « vs » */
		names: string;
		sub?: string;
		value: string;
		unit?: string;
		href?: string;
	};
</script>

<script lang="ts">
	import Medal from '@lucide/svelte/icons/medal';
	import type Award from '@lucide/svelte/icons/award';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import * as Card from '$lib/components/ui/card';

	// Hall of Fame category (style guide §9.17)
	let {
		title,
		subtitle,
		icon: Icon,
		rows
	}: { title: string; subtitle?: string; icon: typeof Award; rows: HofRow[] } = $props();

	const MEDAL_CLASS = ['text-gold', 'text-silver', 'text-bronze'];
</script>

<Card.Root class="gap-3">
	<Card.Header>
		<Card.Title class="flex items-center gap-2">
			<Icon class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
			{title}
		</Card.Title>
		{#if subtitle}<Card.Description>{subtitle}</Card.Description>{/if}
	</Card.Header>
	<Card.Content class="flex flex-col">
		{#if rows.length === 0}
			<p class="text-sm text-muted-foreground">Pas encore assez de données.</p>
		{/if}
		{#each rows as row (row.rank + row.names)}
			{#if row.href}
				<button
					type="button"
					onclick={() => goTo(row.href!)}
					class="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-muted"
				>
					{@render rowContent(row)}
				</button>
			{:else}
				<div class="-mx-2 flex min-h-12 items-center gap-3 px-2 py-2">
					{@render rowContent(row)}
				</div>
			{/if}
		{/each}
	</Card.Content>
</Card.Root>

{#snippet rowContent(row: HofRow)}
	<span class="flex w-9 shrink-0 items-center gap-0.5">
		<Medal
			class={cn('size-5', MEDAL_CLASS[row.rank - 1] ?? 'text-muted-foreground')}
			aria-hidden="true"
		/>
		<span class="font-display text-sm font-bold tabular-nums">{row.rank}</span>
	</span>
	<span class="flex min-w-0 flex-1 flex-col">
		<span class="line-clamp-2 text-sm font-medium break-words">{row.names}</span>
		{#if row.sub}<span class="text-xs text-muted-foreground">{row.sub}</span>{/if}
	</span>
	<span class="shrink-0 text-right whitespace-nowrap">
		<span class="text-lg font-semibold tabular-nums">{row.value}</span>
		{#if row.unit}<span class="text-sm text-muted-foreground">{row.unit}</span>{/if}
	</span>
{/snippet}
