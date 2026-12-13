<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import CornerRightDown from '@lucide/svelte/icons/corner-right-down';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';

	type ShotKind = 'hit' | 'miss' | 'bounce';

	// One row of shot buttons per player of the shooting side (style guide §9.11)
	let {
		side,
		players,
		selectedCount,
		busy = false,
		onShot
	}: {
		side: Side;
		players: { playerId: number; name: string; tag: string }[];
		selectedCount: number;
		/** A shot is being saved: block double taps. */
		busy?: boolean;
		onShot: (playerId: number, kind: ShotKind) => Promise<boolean> | boolean;
	} = $props();

	let flash = $state<{ playerId: number; kind: ShotKind } | null>(null);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;

	async function shoot(playerId: number, kind: ShotKind) {
		const ok = await onShot(playerId, kind);
		if (!ok) return;
		navigator.vibrate?.(10);
		flash = { playerId, kind };
		clearTimeout(flashTimer);
		flashTimer = setTimeout(() => (flash = null), 400);
	}

	// Disabled stays readable: muted background + muted text (style guide §9.1)
	const SHOT =
		'inline-flex h-14 items-center justify-center gap-1.5 rounded-lg text-base font-semibold transition-colors duration-150 select-none active:translate-y-px disabled:pointer-events-none disabled:border-transparent disabled:bg-muted disabled:text-muted-foreground';

	const flashClass: Record<ShotKind, string> = {
		hit: 'bg-hit-soft',
		bounce: 'bg-bounce-soft',
		miss: 'bg-muted'
	};
</script>

<div class="flex flex-col gap-3">
	{#each players as player (player.playerId)}
		<div
			class={cn(
				'flex flex-col gap-2 rounded-lg p-2 transition-colors duration-150',
				flash?.playerId === player.playerId && flashClass[flash.kind]
			)}
		>
			<p class="flex items-baseline gap-2">
				<span
					class={cn(
						'font-display text-lg font-bold tracking-wide uppercase',
						SIDE_CLASSES[side].text
					)}>{player.tag}</span
				>
				<span class="truncate text-muted-foreground">{player.name}</span>
			</p>
			<div class="grid grid-cols-3 gap-2">
				<button
					type="button"
					class={cn(SHOT, 'bg-hit text-on-hit hover:bg-hit/90')}
					disabled={busy || selectedCount !== 1}
					onclick={() => shoot(player.playerId, 'hit')}
				>
					<Check class="size-5" aria-hidden="true" /> Touché
				</button>
				<button
					type="button"
					class={cn(
						SHOT,
						'border border-border-strong bg-transparent text-foreground hover:bg-muted'
					)}
					disabled={busy}
					onclick={() => shoot(player.playerId, 'miss')}
				>
					<X class="size-5" aria-hidden="true" /> Raté
				</button>
				<button
					type="button"
					class={cn(
						SHOT,
						'bg-bounce-soft text-bounce hover:bg-[color-mix(in_oklch,var(--bp-bounce-soft),var(--bp-bounce)_15%)]'
					)}
					disabled={busy || selectedCount !== 2}
					onclick={() => shoot(player.playerId, 'bounce')}
				>
					<CornerRightDown class="size-5" aria-hidden="true" /> Rebond
				</button>
			</div>
		</div>
	{/each}
</div>
