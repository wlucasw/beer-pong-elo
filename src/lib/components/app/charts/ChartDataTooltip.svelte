<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { Tooltip } from 'layerchart';

	// Tooltip card (shadcn chart look) that renders the hovered data point itself
	let { point }: { point: Snippet<[T]> } = $props();
</script>

<Tooltip.Root variant="none">
	{#snippet children({ data })}
		<div
			class="grid min-w-32 gap-1 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl"
		>
			{@render point(data as T)}
		</div>
	{/snippet}
</Tooltip.Root>
