<script lang="ts">
	import { cn } from '$lib/utils';

	// Target rack: the opponent's cups (style guide §9.11, glossary caveat)
	let {
		selectedCups,
		isHit,
		isLastStanding,
		onSelect
	}: {
		selectedCups: number[];
		isHit: (cup: number) => boolean;
		/** Last standing cup after a full clear: shown with an amber dot. */
		isLastStanding: (cup: number) => boolean;
		onSelect: (cup: number) => void;
	} = $props();

	const rows = [[1], [3, 2], [6, 5, 4], [10, 9, 8, 7]];
</script>

<div class="flex flex-col items-center gap-2" role="group" aria-label="Verres visés">
	{#each rows as row, i (i)}
		<div class="flex gap-2">
			{#each row as cup (cup)}
				{@const hit = isHit(cup)}
				{@const selected = !hit && selectedCups.includes(cup)}
				<button
					type="button"
					disabled={hit}
					aria-pressed={selected}
					aria-label={hit ? `Verre ${cup}, déjà rentré` : `Verre ${cup}`}
					onclick={() => onSelect(cup)}
					class={cn(
						'relative flex size-12 items-center justify-center rounded-full border text-base font-semibold tabular-nums transition-colors duration-150',
						hit
							? 'cursor-default border-dashed border-border-strong bg-transparent text-muted-foreground'
							: selected
								? 'border-primary bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-card'
								: 'border-border-strong bg-muted text-foreground hover:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_8%)]'
					)}
				>
					{#if hit}
						<span aria-hidden="true">×</span>
					{:else}
						{cup}
					{/if}
					{#if !hit && isLastStanding(cup)}
						<span
							class="absolute top-0.5 right-0.5 size-2.5 rounded-full bg-counter"
							aria-hidden="true"
						></span>
					{/if}
				</button>
			{/each}
		</div>
	{/each}
</div>
