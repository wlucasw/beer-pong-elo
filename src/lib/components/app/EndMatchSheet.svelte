<script lang="ts">
	import Trophy from '@lucide/svelte/icons/trophy';
	import Flag from '@lucide/svelte/icons/flag';
	import Zap from '@lucide/svelte/icons/zap';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { Button } from '$lib/components/ui/button';
	import * as Tabs from '$lib/components/ui/tabs';
	import ResponsiveSheet from './ResponsiveSheet.svelte';
	import Stepper from './Stepper.svelte';
	import SideDot from './SideDot.svelte';

	// « Qui a gagné ? » sheet: normal end and quick end (style guide §9.12)
	let {
		open = $bindable(false),
		sideNames,
		busy = false,
		onConfirm,
		onForfeit
	}: {
		open?: boolean;
		/** « Ken & Noé » per side */
		sideNames: Record<Side, string>;
		busy?: boolean;
		onConfirm: (winner: Side, remainingA?: number, remainingB?: number) => void;
		/** Game of a series only: « Abandonner la série » opens the forfeit dialog (spec §8.3). */
		onForfeit?: () => void;
	} = $props();

	let mode = $state<'normal' | 'quick'>('normal');
	let remaining = $state<Record<Side, number | null>>({ A: null, B: null });
	const quickReady = $derived(remaining.A !== null && remaining.B !== null);

	$effect(() => {
		if (!open) {
			mode = 'normal';
			remaining = { A: null, B: null };
		}
	});

	function confirm(winner: Side) {
		if (mode === 'quick') onConfirm(winner, remaining.A ?? 0, remaining.B ?? 0);
		else onConfirm(winner);
	}
</script>

{#snippet winnerButton(side: Side, disabled: boolean)}
	<button
		type="button"
		{disabled}
		onclick={() => confirm(side)}
		class={cn(
			'flex h-16 w-full items-center gap-3 rounded-r-lg border-l-[3px] px-4 text-left text-base font-semibold transition-colors duration-150',
			SIDE_CLASSES[side].barColor,
			disabled
				? 'bg-muted text-muted-foreground'
				: cn(SIDE_CLASSES[side].soft, 'hover:brightness-110')
		)}
	>
		<Trophy
			class={cn('size-5 shrink-0', !disabled && SIDE_CLASSES[side].text)}
			aria-hidden="true"
		/>
		<span class="min-w-0 flex-1 truncate">Victoire de {sideNames[side]}</span>
	</button>
{/snippet}

<ResponsiveSheet bind:open title="Qui a gagné ?">
	<Tabs.Root bind:value={mode} class="flex flex-col gap-4">
		<Tabs.List class="grid h-11! w-full grid-cols-2">
			<Tabs.Trigger value="normal" class="text-base"><Flag /> Fin de partie</Tabs.Trigger>
			<Tabs.Trigger value="quick" class="text-base"><Zap /> Fin rapide</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="normal" class="flex flex-col gap-3">
			{@render winnerButton('A', busy)}
			{@render winnerButton('B', busy)}
		</Tabs.Content>

		<Tabs.Content value="quick" class="flex flex-col gap-4">
			<p class="text-sm text-muted-foreground">
				Indique les verres restants de chaque côté, puis choisis le gagnant.
			</p>
			{#each ['A', 'B'] as const as side (side)}
				<div class="flex items-center justify-between gap-3">
					<div class="min-w-0">
						<p class="flex items-center gap-2 font-semibold">
							<SideDot {side} />
							<span class="truncate">{sideNames[side]}</span>
						</p>
						<p class="text-sm text-muted-foreground">Verres restants</p>
					</div>
					<Stepper
						bind:value={remaining[side]}
						min={0}
						max={10}
						label={`Verres restants de ${sideNames[side]}`}
					/>
				</div>
			{/each}
			{@render winnerButton('A', busy || !quickReady)}
			{@render winnerButton('B', busy || !quickReady)}
			{#if !quickReady}
				<p class="text-center text-sm text-muted-foreground">
					Renseigne les verres restants des deux côtés.
				</p>
			{/if}
		</Tabs.Content>
	</Tabs.Root>

	{#snippet footer()}
		<Button variant="ghost" class="w-full" onclick={() => (open = false)}>Annuler</Button>
		{#if onForfeit}
			<Button
				variant="ghost"
				class="w-full text-destructive"
				disabled={busy}
				onclick={() => {
					open = false;
					onForfeit();
				}}
			>
				<Flag /> Abandonner la série
			</Button>
		{/if}
	{/snippet}
</ResponsiveSheet>
