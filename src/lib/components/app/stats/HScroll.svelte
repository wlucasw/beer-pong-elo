<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/utils';

	// Wide content scrolls inside its card, never the page; right-edge fade while more is hidden
	let {
		children,
		/** Colour of the background it sits on */
		fadeClass = 'from-card'
	}: { children: Snippet; fadeClass?: string } = $props();

	let el = $state<HTMLDivElement>();
	let moreRight = $state(false);

	function update() {
		if (el) moreRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
	}

	$effect(() => {
		if (!el) return;
		update();
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	});
</script>

<div class="relative">
	<div bind:this={el} onscroll={update} class="overflow-x-auto">
		{@render children()}
	</div>
	{#if moreRight}
		<div
			class={cn('pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l', fadeClass)}
			aria-hidden="true"
		></div>
	{/if}
</div>
