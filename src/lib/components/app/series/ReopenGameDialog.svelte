<script lang="ts">
	import { toast } from 'svelte-sonner';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { goTo } from '$lib/router';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';

	// « Rouvrir la partie » confirmation (spec §3.7, §8.4): the last finished game goes back in progress
	let {
		open = $bindable(false),
		seriesId,
		onConflict
	}: {
		open?: boolean;
		seriesId: number;
		/** Called when the server refuses (e.g. the next game has shots): reload the page's data. */
		onConflict?: () => void;
	} = $props();

	let busy = $state(false);

	async function reopen() {
		if (busy) return;
		busy = true;
		try {
			const res = await fetch(`/api/series/${seriesId}/reopen`, { method: 'POST' });
			const body = await res.json().catch(() => null);
			if (res.status === 409) {
				toast.error(body?.error ?? 'Impossible de rouvrir la partie.');
				open = false;
				onConflict?.();
				return;
			}
			if (!res.ok) throw new Error();
			open = false;
			goTo(`/match/${body.matchId}/record`);
		} catch {
			toast.error('Impossible de rouvrir la partie. Vérifie ta connexion et réessaie.');
		} finally {
			busy = false;
		}
	}
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Rouvrir la partie ?</AlertDialog.Title>
			<AlertDialog.Description>
				La partie repassera en cours et son résultat sera effacé.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel variant="ghost">Annuler</AlertDialog.Cancel>
			<AlertDialog.Action disabled={busy} onclick={reopen}>
				<RotateCcw /> Rouvrir
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
