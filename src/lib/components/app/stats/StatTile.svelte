<script lang="ts">
	import type { Snippet } from 'svelte';
	import Info from '@lucide/svelte/icons/info';
	import * as Popover from '$lib/components/ui/popover';

	// Neutral stat tile (style guide §9.14): label above, value below, optional definition
	let {
		label,
		value,
		info,
		extra
	}: {
		label: string;
		value: string;
		/** Definition from the glossary, shown on tap / hover */
		info?: string;
		/** Small comparison line under the value, e.g. a coloured delta */
		extra?: Snippet;
	} = $props();
</script>

<div class="flex min-w-0 flex-col gap-1 rounded-lg bg-muted p-3">
	<div class="flex items-center gap-1 text-xs text-muted-foreground">
		<span class="truncate">{label}</span>
		{#if info}
			<Popover.Root>
				<Popover.Trigger
					class="-m-2 flex size-8 shrink-0 items-center justify-center rounded-full hover:text-foreground"
					aria-label={`Définition : ${label}`}
				>
					<Info class="size-3.5" />
				</Popover.Trigger>
				<Popover.Content class="w-64 text-sm">{info}</Popover.Content>
			</Popover.Root>
		{/if}
	</div>
	<p class="text-xl font-semibold tabular-nums">{value}</p>
	{#if extra}<div class="text-xs">{@render extra()}</div>{/if}
</div>
