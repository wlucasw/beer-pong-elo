<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';

	// Number stepper « − 2 + » (style guide §9.5)
	let {
		value = $bindable<number | null>(null),
		min = 0,
		max = 10,
		id,
		label
	}: {
		value?: number | null;
		min?: number;
		max?: number;
		id?: string;
		/** Accessible name of the value, e.g. « Nombre de balles ». */
		label: string;
	} = $props();

	function step(delta: number) {
		const start = value ?? (delta > 0 ? min - 1 : max + 1);
		value = Math.max(min, Math.min(max, start + delta));
	}
</script>

<div class="inline-flex items-center gap-2" role="group" aria-label={label}>
	<Button
		variant="outline"
		size="icon"
		aria-label="Diminuer"
		disabled={value !== null && value <= min}
		onclick={() => step(-1)}
	>
		<Minus />
	</Button>
	<output
		{id}
		class="w-12 text-center text-xl font-semibold tabular-nums"
		aria-live="polite"
		aria-label={label}
	>
		{value ?? '—'}
	</output>
	<Button
		variant="outline"
		size="icon"
		aria-label="Augmenter"
		disabled={value !== null && value >= max}
		onclick={() => step(1)}
	>
		<Plus />
	</Button>
</div>
