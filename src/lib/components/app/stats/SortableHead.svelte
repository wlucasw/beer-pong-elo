<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import * as Table from '$lib/components/ui/table';
	import { cn } from '$lib/utils';

	// Sortable column header (style guide §9.3): arrow on the active column, aria-sort set
	let {
		active,
		ascending,
		onSort,
		align = 'left',
		class: className = '',
		children
	}: {
		active: boolean;
		ascending: boolean;
		onSort: () => void;
		align?: 'left' | 'right';
		class?: string;
		children: Snippet;
	} = $props();
</script>

<Table.Head
	class={cn('p-0', className)}
	aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}
>
	<button
		type="button"
		onclick={onSort}
		class={cn(
			'group flex h-10 w-full items-center gap-1 px-2 uppercase hover:text-foreground',
			align === 'right' && 'flex-row-reverse text-right',
			active && 'text-foreground'
		)}
	>
		{@render children()}
		{#if active}
			{#if ascending}<ArrowUp class="size-3.5" />{:else}<ArrowDown class="size-3.5" />{/if}
		{:else}
			<ArrowUpDown class="size-3.5 opacity-0 group-hover:opacity-60" />
		{/if}
	</button>
</Table.Head>
