<script lang="ts">
	import * as Tabs from '$lib/components/ui/tabs';
	import HScroll from './HScroll.svelte';

	// Page tabs (style guide §9.17): amber underline, one line that scrolls sideways on phone.
	// Goes inside a Tabs.Root.
	let {
		tabs,
		value,
		label
	}: { tabs: readonly { value: string; label: string }[]; value: string; label: string } = $props();

	let list = $state<HTMLElement | null>(null);

	$effect(() => {
		list
			?.querySelector(`[data-value="${value}"]`)
			?.scrollIntoView({ inline: 'center', block: 'nearest' });
	});
</script>

<HScroll fadeClass="from-background">
	<Tabs.List
		bind:ref={list}
		variant="line"
		aria-label={label}
		class="h-11 min-w-full justify-start border-b border-border p-0"
	>
		{#each tabs as tab (tab.value)}
			<Tabs.Trigger
				value={tab.value}
				class="h-full flex-none px-3 after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary focus-visible:ring-inset data-active:text-primary dark:data-active:text-primary"
			>
				{tab.label}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
</HScroll>
