<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Flag from '@lucide/svelte/icons/flag';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, SIDE_NAME, type Side } from '$lib/sides';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import * as Popover from '$lib/components/ui/popover';
	import LedNumber from './LedNumber.svelte';
	import SideDot from './SideDot.svelte';

	// Match scoreboard (style guide §9.10). Always dark: it sets `.dark` on itself.
	let {
		matchId,
		round,
		sides,
		scores,
		activeSide,
		canUndo,
		series = null,
		onBack,
		onUndo,
		onEnd
	}: {
		matchId: number;
		/** 1-based turn number shown as « Manche ». */
		round: number;
		sides: Record<Side, { tagLabel: string; names: string[] }>;
		scores: Record<Side, number>;
		activeSide: Side | null;
		canUndo: boolean;
		/** Game of a series: « BO3 · Partie 2/3 » and the series score by side (spec §8.2). */
		series?: { label: string; wins: Record<Side, number> } | null;
		onBack: () => void;
		onUndo: () => void;
		onEnd: () => void;
	} = $props();
</script>

{#snippet sideLabel(side: Side)}
	{@const active = activeSide === side}
	<Popover.Root>
		<Popover.Trigger
			class={cn(
				'flex min-h-11 max-w-full min-w-0 items-center gap-1.5 border-b-[3px] px-1 font-display text-base font-bold tracking-wide uppercase transition-colors duration-200',
				side === 'B' && 'flex-row-reverse',
				active
					? cn(SIDE_CLASSES[side].text, SIDE_CLASSES[side].border)
					: 'border-transparent text-muted-foreground'
			)}
			aria-label={`${SIDE_NAME[side]} : ${sides[side].names.join(', ')}`}
		>
			<SideDot {side} />
			<span class="truncate">{sides[side].tagLabel}</span>
		</Popover.Trigger>
		<Popover.Content class="dark w-auto text-base">
			{sides[side].names.join(', ')}
		</Popover.Content>
	</Popover.Root>
{/snippet}

{#snippet iconButton(label: string, Icon: typeof Flag, onclick: () => void, disabled = false)}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon" aria-label={label} {disabled} {onclick}>
					<Icon />
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>{label}</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

<section
	class="dark sticky top-0 z-30 -mx-4 border-b border-board-border bg-board px-2 pb-2 text-foreground md:mx-0 md:rounded-b-xl md:border-x"
	aria-label="Tableau des scores"
>
	<div class="flex items-center gap-1">
		{@render iconButton('Retour', ChevronLeft, onBack)}
		<p
			class="min-w-0 flex-1 truncate text-center font-display text-base font-semibold tracking-wide text-muted-foreground uppercase"
		>
			Partie #{matchId} · Manche {round}
		</p>
		{@render iconButton('Défaire le dernier tir', Undo2, onUndo, !canUndo)}
		{@render iconButton('Terminer la partie', Flag, onEnd)}
	</div>

	{#if series}
		<div
			class="-mt-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2"
			aria-label={`${series.label}, série ${series.wins.A} à ${series.wins.B}`}
		>
			<LedNumber
				value={series.wins.A}
				digits={1}
				class="-mt-2 -mb-0.5 justify-self-start text-[20px]"
			/>
			<p
				class="font-display text-sm font-semibold tracking-wide text-muted-foreground uppercase"
				aria-hidden="true"
			>
				{series.label}
			</p>
			<LedNumber
				value={series.wins.B}
				digits={1}
				class="-mt-2 -mb-0.5 justify-self-end text-[20px]"
			/>
		</div>
	{/if}

	<div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-1">
		<div class="flex min-w-0 justify-start">{@render sideLabel('A')}</div>
		<div class="flex items-center gap-2 lg:gap-6">
			<LedNumber
				value={scores.A}
				label={`${SIDE_NAME.A} : ${scores.A}`}
				class="led-md lg:text-[72px]"
			/>
			<span class="font-display text-2xl text-muted-foreground" aria-hidden="true">–</span>
			<LedNumber
				value={scores.B}
				label={`${SIDE_NAME.B} : ${scores.B}`}
				class="led-md lg:text-[72px]"
			/>
		</div>
		<div class="flex min-w-0 justify-end">{@render sideLabel('B')}</div>
	</div>
</section>
