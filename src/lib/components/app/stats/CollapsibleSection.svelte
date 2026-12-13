<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import * as Collapsible from '$lib/components/ui/collapsible';
	import * as Card from '$lib/components/ui/card';
	import { cn } from '$lib/utils';

	// Collapsible stats section (style guide §9.2): Barlow title, rotating chevron, optional control
	let {
		title,
		icon,
		open = $bindable(false),
		actions,
		children
	}: {
		title: string;
		icon?: typeof ChevronDown;
		open?: boolean;
		actions?: Snippet;
		children: Snippet;
	} = $props();
</script>

<Card.Root class="gap-0 py-0">
	<Collapsible.Root bind:open>
		<div class="flex min-h-14 items-center gap-3 px-4 md:px-6">
			<Collapsible.Trigger
				class="flex min-h-11 flex-1 items-center gap-2 text-left font-display text-lg font-semibold"
			>
				{#if icon}{@const Icon = icon}<Icon class="size-5 text-muted-foreground" />{/if}
				{title}
				<ChevronDown
					class={cn(
						'size-5 text-muted-foreground transition-transform duration-200',
						open && 'rotate-180'
					)}
				/>
			</Collapsible.Trigger>
			{#if actions}<div class="flex shrink-0 items-center gap-2">{@render actions()}</div>{/if}
		</div>
		<Collapsible.Content>
			<div class="px-4 pb-4 md:px-6 md:pb-6">{@render children()}</div>
		</Collapsible.Content>
	</Collapsible.Root>
</Card.Root>
