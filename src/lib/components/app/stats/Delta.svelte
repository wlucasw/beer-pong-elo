<script lang="ts">
	import { cn } from '$lib/utils';
	import { deltaTone, TONE_CLASS } from '$lib/stat-colors';
	import { formatDeltaPts } from '$lib/format';

	// Signed delta with ▲/▼ (style guide §10): neutral under the band, coloured beyond it
	let {
		value,
		higherIsBetter = true,
		suffix = '',
		class: className = ''
	}: { value: number | null; higherIsBetter?: boolean; suffix?: string; class?: string } = $props();

	const tone = $derived(deltaTone(value, higherIsBetter));
</script>

{#if value === null || !Number.isFinite(value)}
	<span class={cn('text-faint', className)}>—</span>
{:else}
	<span class={cn('font-medium whitespace-nowrap tabular-nums', TONE_CLASS[tone], className)}>
		{#if tone !== 'neutral'}<span aria-hidden="true">{value > 0 ? '▲' : '▼'}</span>{/if}
		{formatDeltaPts(value)}{suffix}
	</span>
{/if}
