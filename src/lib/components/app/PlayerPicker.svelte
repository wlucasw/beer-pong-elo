<script lang="ts">
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import X from '@lucide/svelte/icons/x';
	import * as Popover from '$lib/components/ui/popover';
	import * as Command from '$lib/components/ui/command';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, SIDE_NAME, type Side } from '$lib/sides';
	import type { Player } from '$lib/types';

	// Searchable multi-select of players for one side (style guide §9.5)
	let {
		side,
		players,
		tags,
		selected = $bindable<number[]>([]),
		takenByOther = [],
		id,
		invalid = false,
		describedBy
	}: {
		side: Side;
		players: Player[];
		tags: Map<string, string>;
		selected?: number[];
		/** Players already on the other side: shown disabled. */
		takenByOther?: number[];
		id?: string;
		invalid?: boolean;
		describedBy?: string;
	} = $props();

	let open = $state(false);
	const otherLabel = $derived(SIDE_NAME[side === 'A' ? 'B' : 'A']);
	const byId = $derived(new Map(players.map((p) => [p.id, p])));
	const selectedPlayers = $derived(
		selected.map((pid) => byId.get(pid)).filter((p): p is Player => !!p)
	);

	function toggle(pid: number) {
		selected = selected.includes(pid) ? selected.filter((s) => s !== pid) : [...selected, pid];
	}
</script>

<div class="flex flex-col gap-2">
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<button
					{...props}
					{id}
					type="button"
					role="combobox"
					aria-expanded={open}
					aria-invalid={invalid || undefined}
					aria-describedby={describedBy}
					class={cn(
						'flex h-11 w-full items-center justify-between rounded-lg border bg-card px-3 text-base text-muted-foreground transition-colors duration-150 hover:bg-muted',
						invalid ? 'border-destructive' : 'border-input'
					)}
				>
					{selected.length
						? `${selected.length} joueur${selected.length > 1 ? 's' : ''}`
						: 'Choisir les joueurs'}
					<ChevronsUpDown class="size-4" aria-hidden="true" />
				</button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-(--bits-popover-anchor-width) min-w-64 p-0" align="start">
			<Command.Root>
				<Command.Input placeholder="Rechercher un joueur" class="text-base" />
				<Command.List class="max-h-72">
					<Command.Empty>Aucun joueur trouvé</Command.Empty>
					{#each players as player (player.id)}
						{@const taken = takenByOther.includes(player.id)}
						{@const checked = selected.includes(player.id)}
						<Command.Item
							value={`${player.name} ${player.id}`}
							disabled={taken}
							data-checked={checked}
							class="min-h-11 text-base"
							onSelect={() => toggle(player.id)}
						>
							<span
								class="w-10 font-display font-bold tracking-wide text-muted-foreground uppercase"
							>
								{tags.get(player.name)}
							</span>
							<span class="truncate">{player.name}</span>
							{#if taken}
								<span class="ml-auto text-xs text-muted-foreground">Déjà {otherLabel}</span>
							{/if}
						</Command.Item>
					{/each}
				</Command.List>
			</Command.Root>
		</Popover.Content>
	</Popover.Root>

	{#if selectedPlayers.length}
		<ul class="flex flex-wrap gap-2" aria-label="Joueurs sélectionnés">
			{#each selectedPlayers as player (player.id)}
				<li
					class={cn(
						'flex h-9 items-center gap-1.5 rounded-full border bg-card pr-1 pl-3 text-sm',
						SIDE_CLASSES[side].border
					)}
				>
					<span class="font-display font-bold tracking-wide uppercase">{tags.get(player.name)}</span
					>
					<span>{player.name}</span>
					<button
						type="button"
						class="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
						aria-label={`Retirer ${player.name}`}
						onclick={() => toggle(player.id)}
					>
						<X class="size-4" />
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
