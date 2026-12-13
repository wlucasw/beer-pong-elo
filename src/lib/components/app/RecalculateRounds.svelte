<script lang="ts">
	import Settings2 from '@lucide/svelte/icons/settings-2';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { Shot, MatchFull } from '$lib/types';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import ResponsiveSheet from './ResponsiveSheet.svelte';
	import Stepper from './Stepper.svelte';

	// « Recalculer les manches » (replaces RecalculateRoundsButton). Reset = destructive, confirmed.
	let {
		matchId,
		initialShotsByMatch,
		onDone
	}: {
		matchId: number;
		initialShotsByMatch: number;
		onDone: (match: MatchFull, shots: Shot[]) => void;
	} = $props();

	let open = $state(false);
	let confirmReset = $state(false);
	let busy = $state(false);
	let error = $state('');
	let shotsByMatch = $state<number | null>(2);

	function openSheet() {
		shotsByMatch = initialShotsByMatch;
		error = '';
		open = true;
	}

	async function submit(numberOfShots: number) {
		error = '';
		busy = true;
		try {
			const res = await fetch(`/api/match/${matchId}/recalculate`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ numberOfShotByMatch: numberOfShots })
			});
			if (!res.ok) throw new Error();
			const match: MatchFull = await res.json();
			const shotsRes = await fetch(`/api/match/${matchId}/recap`);
			if (!shotsRes.ok) throw new Error();
			onDone(match, await shotsRes.json());
			open = false;
			confirmReset = false;
		} catch {
			error = 'Impossible de recalculer les manches. Vérifie ta connexion et réessaie.';
			confirmReset = false;
		} finally {
			busy = false;
		}
	}
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
				size="icon"
				aria-label="Recalculer les manches"
				onclick={openSheet}
			>
				<Settings2 />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>Recalculer les manches</Tooltip.Content>
</Tooltip.Root>

<ResponsiveSheet
	bind:open
	title="Recalculer les manches"
	description="Recalcule les manches et les contres à partir de l'ordre des tirs."
>
	<div class="flex items-center justify-between gap-4">
		<p class="text-sm text-muted-foreground">Nombre de balles par manche</p>
		<Stepper bind:value={shotsByMatch} min={1} max={10} label="Nombre de balles par manche" />
	</div>
	{#if error}
		<p class="mt-3 text-sm text-destructive">{error}</p>
	{/if}

	{#snippet footer()}
		<Button
			class="w-full"
			disabled={busy || !shotsByMatch}
			onclick={() => submit(shotsByMatch ?? 2)}
		>
			<Settings2 /> Recalculer
		</Button>
		<Button
			variant="ghost"
			class="w-full text-destructive"
			disabled={busy}
			onclick={() => (confirmReset = true)}
		>
			<RotateCcw /> Réinitialiser les manches
		</Button>
		<Button variant="ghost" class="w-full" onclick={() => (open = false)}>Annuler</Button>
	{/snippet}
</ResponsiveSheet>

<AlertDialog.Root bind:open={confirmReset}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Réinitialiser les manches ?</AlertDialog.Title>
			<AlertDialog.Description>
				La partie repassera en mode sans manches : les contres ne compteront plus.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel variant="ghost">Annuler</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" disabled={busy} onclick={() => submit(-1)}>
				<RotateCcw /> Réinitialiser
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
