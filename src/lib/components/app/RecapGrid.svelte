<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { Shot } from '$lib/types';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import { playerTags, sideNameLabel } from '$lib/players';

	// Shot-by-shot grid (style guide §9.13). Replaces GameRecap + GameRecapLegacy.
	let {
		shots,
		sidePlayers,
		currentRound = null,
		followLatest = false
	}: {
		shots: Shot[];
		/** Player names per side, in display order. Players without shots are skipped. */
		sidePlayers: Record<Side, string[]>;
		/** Round being played (record page): its turn gets an amber top border. */
		currentRound?: number | null;
		/** Keep the grid scrolled to the latest turn (record page). */
		followLatest?: boolean;
	} = $props();

	type Group = { label: string; width: number };

	const isLegacy = $derived(shots.length > 0 && shots.every((s) => s.round === -1));
	const tags = $derived(playerTags([...sidePlayers.A, ...sidePlayers.B]));

	const rowsBySide = $derived(
		(['A', 'B'] as const)
			.map((side) => ({
				side,
				players: sidePlayers[side].filter((name) =>
					shots.some((s) => s.player === name && s.team === side)
				)
			}))
			.filter((g) => g.players.length > 0)
	);

	function playerShots(name: string) {
		return shots.filter((s) => s.player === name).sort((a, b) => a.sequence - b.sequence);
	}

	/** Columns: one group per turn (rounds 2k and 2k+1), or one column per shot for legacy matches. */
	const groups = $derived.by<Group[]>(() => {
		const names = rowsBySide.flatMap((g) => g.players);
		if (isLegacy) {
			const max = Math.max(0, ...names.map((n) => playerShots(n).length));
			return Array.from({ length: max }, (_, i) => ({ label: String(i + 1), width: 1 }));
		}
		const maxRound = Math.max(0, ...shots.map((s) => s.round));
		return Array.from({ length: Math.floor(maxRound / 2) + 1 }, (_, k) => ({
			label: String(k + 1),
			width: Math.max(
				1,
				...names.map((n) => {
					const own = playerShots(n);
					return Math.max(
						own.filter((s) => s.round === 2 * k).length,
						own.filter((s) => s.round === 2 * k + 1).length
					);
				})
			)
		}));
	});

	/** Cells of one player, group by group (null = no shot). */
	function cells(name: string): (Shot | null)[][] {
		const own = playerShots(name);
		if (isLegacy) return groups.map((_, i) => [own[i] ?? null]);
		return groups.map((group, k) => {
			const inTurn = own.filter((s) => s.round === 2 * k || s.round === 2 * k + 1);
			return Array.from({ length: group.width }, (_, i) => inTurn[i] ?? null);
		});
	}

	const currentGroup = $derived(
		currentRound === null || isLegacy ? -1 : Math.floor(currentRound / 2)
	);

	function cellClass(shot: Shot | null) {
		if (!shot) return 'text-faint';
		const base = shot.hit
			? shot.bounceCup
				? 'bg-bounce text-on-hit'
				: 'bg-hit text-on-hit'
			: 'bg-muted text-muted-foreground';
		return cn(base, shot.isCounter && 'ring-2 ring-counter ring-inset');
	}

	function cellText(shot: Shot | null) {
		if (!shot) return '—';
		if (!shot.hit) return '×';
		if (shot.bounceCup) return `${shot.cup}·${shot.bounceCup}`;
		return String(shot.cup ?? '');
	}

	function cellLabel(shot: Shot | null) {
		if (!shot) return 'Pas de tir';
		const counter = shot.isCounter ? ' (contre)' : '';
		if (!shot.hit) return `Raté${counter}`;
		if (shot.bounceCup) return `Rebond, verres ${shot.cup} et ${shot.bounceCup}${counter}`;
		return `Touché, verre ${shot.cup}${counter}`;
	}

	// Horizontal scroll inside the card, with a right-edge fade while there's more to see
	let scroller = $state<HTMLDivElement>();
	let moreRight = $state(false);
	function updateFade() {
		if (!scroller) return;
		moreRight = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1;
	}
	$effect(() => {
		void shots.length;
		if (scroller && followLatest) scroller.scrollLeft = scroller.scrollWidth;
		updateFade();
	});
</script>

{#if isLegacy}
	<p
		class="mb-3 flex items-start gap-2 rounded-lg border-l-[3px] border-counter bg-counter-soft px-3 py-2 text-sm"
	>
		<TriangleAlert class="mt-0.5 size-4 shrink-0 text-counter" aria-hidden="true" />
		Manches non calculées : les contres ne comptent pas pour cette partie.
	</p>
{/if}

<div class="relative">
	<div bind:this={scroller} onscroll={updateFade} class="overflow-x-auto">
		<table class="border-separate border-spacing-0 text-sm">
			<thead>
				<tr>
					<th
						scope="col"
						class="sticky left-0 z-10 border-b border-border-strong bg-card pr-3 pb-1 text-left font-display text-xs font-semibold tracking-wide text-muted-foreground uppercase"
					>
						Joueur
					</th>
					{#each groups as group, k (k)}
						<th
							scope="colgroup"
							colspan={group.width}
							class={cn(
								'border-b border-l border-border-strong px-1 pb-1 text-center text-xs font-medium text-muted-foreground tabular-nums',
								k === currentGroup && 'border-t-2 border-t-counter text-counter'
							)}
						>
							{group.label}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rowsBySide as { side, players } (side)}
					<tr>
						<th
							scope="rowgroup"
							colspan={1 + groups.reduce((n, g) => n + g.width, 0)}
							class="p-0 pt-2 text-left font-normal"
						>
							<span
								class={cn(
									'sticky left-0 inline-block border-l-[3px] bg-card pl-2 text-xs font-semibold',
									SIDE_CLASSES[side].barColor,
									SIDE_CLASSES[side].text
								)}
							>
								{sideNameLabel(sidePlayers[side])}
							</span>
						</th>
					</tr>
					{#each players as name (name)}
						<tr>
							<th
								scope="row"
								class={cn(
									'sticky left-0 z-10 border-l-[3px] bg-card py-0.5 pr-3 pl-2 text-left font-normal whitespace-nowrap',
									SIDE_CLASSES[side].barColor
								)}
								title={name}
							>
								<span class="font-display font-bold tracking-wide uppercase">{tags.get(name)}</span>
							</th>
							{#each cells(name) as group, k (k)}
								{#each group as shot, i (i)}
									<td class={cn('p-0.5', i === 0 && 'border-l border-border')}>
										<span
											class={cn(
												'flex h-8 min-w-8 items-center justify-center rounded-sm px-1 text-xs font-semibold tabular-nums',
												cellClass(shot)
											)}
											aria-label={cellLabel(shot)}
											role="img"
										>
											{cellText(shot)}
										</span>
									</td>
								{/each}
							{/each}
						</tr>
					{/each}
				{/each}
			</tbody>
		</table>
	</div>
	{#if moreRight}
		<div
			class="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card"
			aria-hidden="true"
		></div>
	{/if}
</div>

<ul class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Légende">
	<li class="flex items-center gap-1.5"><span class="size-3 rounded-sm bg-hit"></span>Touché</li>
	<li class="flex items-center gap-1.5"><span class="size-3 rounded-sm bg-bounce"></span>Rebond</li>
	<li class="flex items-center gap-1.5">
		<span class="size-3 rounded-sm bg-muted ring-1 ring-border-strong"></span>Raté
	</li>
	<li class="flex items-center gap-1.5">
		<span class="size-3 rounded-sm ring-2 ring-counter ring-inset"></span>Contre
	</li>
</ul>
