<script lang="ts">
	import { cn } from '$lib/utils';

	// Rank chip (style guide §9.15): gold / silver / bronze fill for the podium, neutral otherwise
	let { rank, podium = true }: { rank: number; podium?: boolean } = $props();

	const PODIUM = ['bg-gold text-black', 'bg-silver text-black', 'bg-bronze text-black'];
</script>

<span
	class={cn(
		'inline-flex size-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold tabular-nums',
		podium && rank <= 3 ? PODIUM[rank - 1] : 'bg-muted text-muted-foreground'
	)}
>
	{rank}
</span>
