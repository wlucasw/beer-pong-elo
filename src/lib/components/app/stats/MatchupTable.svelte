<script lang="ts">
	import Swords from '@lucide/svelte/icons/swords';
	import Handshake from '@lucide/svelte/icons/handshake';
	import type { MatchupApiRow } from '$lib/types';
	import { cn } from '$lib/utils';
	import { formatPercent, formatPercentInt, formatRecord } from '$lib/format';
	import { winrateClass } from '$lib/stat-colors';
	import * as Table from '$lib/components/ui/table';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import CollapsibleSection from './CollapsibleSection.svelte';
	import SortableHead from './SortableHead.svelte';
	import HScroll from './HScroll.svelte';
	import Delta from './Delta.svelte';

	// Matchups by opponent or by partner (replaces MatchupTable + PlayerMatchup + PartnerMatchup)
	let { playerId, kind }: { playerId: number; kind: 'opponents' | 'partners' } = $props();

	type SortKey = 'name' | 'games' | 'winRate' | 'myAcc' | 'theirAcc' | 'accDiff' | 'wrDiff';

	let items = $state<MatchupApiRow[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let open = $state(false);
	let sortKey = $state<SortKey>('games');
	let sortAsc = $state(false);

	const isOpponent = $derived(kind === 'opponents');
	const naming = $derived(isOpponent ? 'adv.' : 'part.');

	$effect(() => {
		const id = playerId;
		const which = kind;
		loading = true;
		failed = false;
		fetch(`/api/player/${id}/matchups/${which}`)
			.then((res) => (res.ok ? res.json() : Promise.reject()))
			.then((data: MatchupApiRow[]) => (items = data ?? []))
			.catch(() => {
				items = [];
				failed = true;
			})
			.finally(() => (loading = false));
	});

	function values(s: MatchupApiRow) {
		const myWin = s.games > 0 ? (s.wins / s.games) * 100 : null;
		const myAcc = s.shotsTotal > 0 ? (s.shotsHit / s.shotsTotal) * 100 : null;
		const theirAcc = s.theirShotsTotal > 0 ? (s.theirShotsHit / s.theirShotsTotal) * 100 : null;
		const accDiff = theirAcc !== null ? theirAcc - s.theirGlobalAccuracyPct : null;
		const wrDiff = s.games > 0 ? s.theirWinPercentVsUs - s.theirGlobalWinPercent : null;
		return { myWin, myAcc, theirAcc, accDiff, wrDiff };
	}

	function sortValue(s: MatchupApiRow): number | string {
		const v = values(s);
		switch (sortKey) {
			case 'name':
				return s.name.toLowerCase();
			case 'games':
				return s.games;
			case 'winRate':
				return v.myWin ?? -1;
			case 'myAcc':
				return v.myAcc ?? -1;
			case 'theirAcc':
				return v.theirAcc ?? -1;
			case 'accDiff':
				return v.accDiff ?? -Infinity;
			case 'wrDiff':
				return v.wrDiff ?? -Infinity;
		}
	}

	const sorted = $derived(
		[...items].sort((a, b) => {
			const va = sortValue(a);
			const vb = sortValue(b);
			const cmp = va < vb ? -1 : va > vb ? 1 : 0;
			return sortAsc ? cmp : -cmp;
		})
	);

	function setSort(key: SortKey) {
		if (sortKey === key) sortAsc = !sortAsc;
		else {
			sortKey = key;
			sortAsc = key === 'name';
		}
	}

	const columns = $derived<{ key: SortKey; label: string }[]>([
		{ key: 'games', label: 'V–D' },
		{ key: 'winRate', label: 'Winrate' },
		{ key: 'myAcc', label: 'Ma préc.' },
		{ key: 'theirAcc', label: `Préc. ${naming}` },
		{ key: 'accDiff', label: `Δ préc. ${naming}` },
		{ key: 'wrDiff', label: `Δ WR ${naming}` }
	]);
</script>

<CollapsibleSection
	title={isOpponent ? 'Par adversaire' : 'Par partenaire'}
	icon={isOpponent ? Swords : Handshake}
	bind:open
>
	{#if loading}
		<div class="flex flex-col gap-2">
			{#each { length: 4 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
		</div>
	{:else if failed}
		<p class="text-muted-foreground">
			Impossible de charger les matchups. Vérifie ta connexion et réessaie.
		</p>
	{:else if items.length === 0}
		<p class="text-muted-foreground">Pas encore de données.</p>
	{:else}
		<p class="mb-2 text-xs text-muted-foreground">
			{isOpponent
				? "Δ : écart avec la moyenne de l'adversaire. En vert : il fait moins bien contre toi."
				: 'Δ : écart avec la moyenne du partenaire. En vert : il fait mieux avec toi.'}
		</p>
		<HScroll>
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<SortableHead
							class="sticky left-0 z-10 bg-card"
							active={sortKey === 'name'}
							ascending={sortAsc}
							onSort={() => setSort('name')}
						>
							{isOpponent ? 'Adversaire' : 'Partenaire'}
						</SortableHead>
						{#each columns as col (col.key)}
							<SortableHead
								align="right"
								active={sortKey === col.key}
								ascending={sortAsc}
								onSort={() => setSort(col.key)}
							>
								{col.label}
							</SortableHead>
						{/each}
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each sorted as s (s.id)}
						{@const v = values(s)}
						<Table.Row class="group">
							<Table.Cell class="sticky left-0 z-10 max-w-32 truncate bg-card group-hover:bg-muted">
								{s.name}
							</Table.Cell>
							<Table.Cell class="text-right tabular-nums"
								>{formatRecord(s.wins, s.losses)}</Table.Cell
							>
							<Table.Cell class={cn('text-right tabular-nums', winrateClass(v.myWin))}>
								{formatPercentInt(v.myWin)}
							</Table.Cell>
							<Table.Cell class="text-right tabular-nums">{formatPercent(v.myAcc)}</Table.Cell>
							<Table.Cell class="text-right tabular-nums">{formatPercent(v.theirAcc)}</Table.Cell>
							<Table.Cell class="text-right">
								<Delta value={v.accDiff} higherIsBetter={!isOpponent} />
							</Table.Cell>
							<Table.Cell class="text-right">
								<Delta value={v.wrDiff} higherIsBetter={!isOpponent} />
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</HScroll>
	{/if}
</CollapsibleSection>
