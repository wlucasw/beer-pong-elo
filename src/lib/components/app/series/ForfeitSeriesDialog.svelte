<script lang="ts">
	import { toast } from 'svelte-sonner';
	import Flag from '@lucide/svelte/icons/flag';
	import type { SeriesTeam } from '$lib/types';
	import { goTo } from '$lib/router';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';

	// « Abandonner la série ? » (spec §3.8, §8.6). The team button is the destructive confirmation.
	let {
		open = $bindable(false),
		seriesId,
		teams,
		onDone
	}: {
		open?: boolean;
		seriesId: number;
		/** Label and colour of each team, in the order to show them. */
		teams: { team: SeriesTeam; label: string; color: Side }[];
		/** After success; by default, opens the series page. */
		onDone?: () => void;
	} = $props();

	let busy = $state(false);

	async function forfeit(team: SeriesTeam) {
		if (busy) return;
		busy = true;
		try {
			const res = await fetch(`/api/series/${seriesId}/forfeit`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ forfeitingTeam: team })
			});
			const body = await res.json().catch(() => null);
			if (res.status === 409) {
				toast.info(body?.error ?? 'La série est déjà terminée.');
			} else if (!res.ok) {
				throw new Error();
			} else {
				toast.success('Série terminée par forfait.');
			}
			open = false;
			if (onDone) onDone();
			else goTo(`/series/${seriesId}`);
		} catch {
			toast.error("Impossible d'abandonner la série. Vérifie ta connexion et réessaie.");
		} finally {
			busy = false;
		}
	}
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Abandonner la série ?</AlertDialog.Title>
			<AlertDialog.Description>
				L'autre équipe remporte la série et l'Elo est mis à jour. Cette action est définitive.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<div class="flex flex-col gap-3">
			{#each teams as { team, label, color } (team)}
				<button
					type="button"
					disabled={busy}
					onclick={() => forfeit(team)}
					class={cn(
						'flex min-h-14 w-full items-center gap-3 rounded-r-lg border-l-[3px] bg-destructive/10 px-4 text-left font-semibold text-destructive transition-colors duration-150 hover:bg-destructive/20 disabled:opacity-50',
						SIDE_CLASSES[color].barColor
					)}
				>
					<Flag class="size-5 shrink-0" aria-hidden="true" />
					<span class="min-w-0 flex-1 truncate">{label} abandonne</span>
				</button>
			{/each}
		</div>
		<AlertDialog.Footer>
			<AlertDialog.Cancel variant="ghost">Annuler</AlertDialog.Cancel>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
