<script lang="ts">
	import Swords from '@lucide/svelte/icons/swords';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { plural } from '$lib/format';

	// Turn banner under the scoreboard (style guide §9.11)
	let {
		side,
		names,
		ballsLeft,
		counterCups = 0
	}: {
		side: Side;
		/** « Ken & Noé » */
		names: string;
		ballsLeft: number;
		/** Cups still to sink to counter; 0 when not in counter. */
		counterCups?: number;
	} = $props();
</script>

{#key `${side}-${counterCups > 0}`}
	<div
		role="status"
		class={cn(
			'banner flex min-h-12 items-center gap-2 rounded-r-lg border-l-[3px] px-3 py-2 text-base',
			counterCups > 0
				? 'counter border-counter bg-counter-soft text-foreground'
				: cn(SIDE_CLASSES[side].soft, SIDE_CLASSES[side].barColor)
		)}
	>
		{#if counterCups > 0}
			<Swords class="size-5 shrink-0 text-counter" aria-hidden="true" />
			<span>
				<span class="font-semibold">Contre</span> : {plural(counterCups, 'verre')} à rentrer · {names}
			</span>
		{:else}
			<span>
				Au tour de <span class={cn('font-semibold', SIDE_CLASSES[side].text)}>{names}</span> · {plural(
					ballsLeft,
					'balle'
				)}
			</span>
		{/if}
	</div>
{/key}

<style>
	/* Turn change: slides in over 200ms. Counter: pulses twice then stays still. */
	.banner {
		animation: banner-in 200ms ease-out;
	}
	.banner.counter {
		animation:
			banner-in 200ms ease-out,
			banner-pulse 600ms ease-in-out 200ms 2;
	}
	@keyframes banner-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@keyframes banner-pulse {
		50% {
			opacity: 0.55;
		}
	}
</style>
