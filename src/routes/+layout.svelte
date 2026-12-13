<script lang="ts">
	import '../app.css';
	import { ModeWatcher } from 'mode-watcher';
	import { route } from '$lib/router';
	import { Toaster } from '$lib/components/ui/sonner';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import AppHeader from '$lib/components/app/AppHeader.svelte';
	import BottomNav from '$lib/components/app/BottomNav.svelte';

	let { children } = $props();

	// Full focus while scoring: the scoreboard replaces the header and the bottom tab bar (style guide §9.8)
	const isRecordPage = $derived(/^\/match\/[^/]+\/record/.test(route.pathname));
</script>

<ModeWatcher defaultMode="dark" />
<!-- Bottom, above the tab bar: toasts must never cover the scoreboard actions -->
<Toaster position="bottom-center" mobileOffset={{ bottom: 88 }} />

<Tooltip.Provider delayDuration={300}>
	{#if !isRecordPage}
		<AppHeader />
	{/if}

	<main class={isRecordPage ? 'px-4 pb-6' : 'px-4 pt-4 pb-24 md:pt-6 md:pb-6'}>
		{@render children?.()}
	</main>

	{#if !isRecordPage}
		<BottomNav />
	{/if}
</Tooltip.Provider>
