<script lang="ts">
	import type { Snippet } from 'svelte';
	import type Inbox from '@lucide/svelte/icons/inbox';

	// Empty state (style guide §9.7): 32px muted icon, one-line title, one action
	let {
		icon: Icon,
		title,
		action
	}: { icon: typeof Inbox; title: string; action?: Snippet } = $props();
</script>

<div class="flex flex-col items-center gap-3 py-10 text-center">
	<Icon class="size-8 text-muted-foreground" aria-hidden="true" />
	<p class="text-muted-foreground">{title}</p>
	{#if action}{@render action()}{/if}
</div>
