<script lang="ts">
	import type { Snippet } from 'svelte';
	import Info from '@lucide/svelte/icons/info';
	import * as Popover from '$lib/components/ui/popover';
	import { goTo } from '$lib/router';

	// Neutral stat tile (style guide §9.14): label above, value below, optional definition
	let {
		label,
		value,
		info,
		sub,
		href,
		extra
	}: {
		label: string;
		value: string;
		/** Definition from the glossary, shown on tap / hover */
		info?: string;
		/** Muted line under the value, e.g. a date */
		sub?: string;
		/** Page the whole tile opens */
		href?: string;
		/** Small comparison line under the value, e.g. a coloured delta */
		extra?: Snippet;
	} = $props();
</script>

<div class="relative flex min-w-0 flex-col gap-1 rounded-lg bg-muted p-3">
	{#if href}
		<!-- Covers the tile, under the « i » button, so that neither button contains the other -->
		<button
			type="button"
			onclick={() => goTo(href)}
			aria-label={`${label} : ${value}${sub ? `, ${sub}` : ''}. Ouvrir`}
			class="absolute inset-0 rounded-lg transition-colors duration-150 hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		></button>
	{/if}
	<div class="flex items-center gap-1 text-xs text-muted-foreground">
		<span class="min-w-0 break-words">{label}</span>
		{#if info}
			<Popover.Root>
				<Popover.Trigger
					class="relative -m-2 flex size-8 shrink-0 items-center justify-center rounded-full hover:text-foreground"
					aria-label={`Définition : ${label}`}
				>
					<Info class="size-3.5" />
				</Popover.Trigger>
				<Popover.Content class="w-64 text-sm">{info}</Popover.Content>
			</Popover.Root>
		{/if}
	</div>
	<p class="text-xl font-semibold tabular-nums">{value}</p>
	{#if sub}<p class="text-xs text-muted-foreground tabular-nums">{sub}</p>{/if}
	{#if extra}<div class="text-xs">{@render extra()}</div>{/if}
</div>
