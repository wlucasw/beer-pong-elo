<script lang="ts">
	import { cn } from '$lib/utils';

	// DSEG7 digits over unlit "8" segments (style guide §4, LED digit rules)
	let {
		value,
		digits = 2,
		class: className = '',
		label
	}: {
		value: number;
		/** Width of the display, in digits; the ghost layer shows this many 8s. */
		digits?: number;
		class?: string;
		/** Accessible text, e.g. « 3 verres ». Defaults to the number. */
		label?: string;
	} = $props();

	const text = $derived(String(Math.round(value)));
	const ghost = $derived('8'.repeat(Math.max(digits, text.length)));
</script>

<span
	class={cn('relative inline-block font-led leading-none', className)}
	aria-label={label ?? text}
	role="img"
>
	<span class="text-led-ghost select-none" aria-hidden="true">{ghost}</span>
	{#key text}
		<span
			class="led-lit absolute inset-0 text-right text-led"
			style="text-shadow: var(--bp-led-glow)"
			aria-hidden="true">{text}</span
		>
	{/key}
</span>

<style>
	/* Score change: digits fade in over 400ms (disabled with reduced motion in app.css) */
	.led-lit {
		animation: led-in 400ms ease-out;
	}
	@keyframes led-in {
		from {
			opacity: 0.15;
		}
		to {
			opacity: 1;
		}
	}
</style>
