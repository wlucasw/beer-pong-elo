<script lang="ts">
	import { toast } from 'svelte-sonner';
	import Play from '@lucide/svelte/icons/play';
	import { goTo } from '$lib/router';
	import { gameLabel } from '$lib/seriesView';
	import { Button } from '$lib/components/ui/button';
	import ResponsiveSheet from '../ResponsiveSheet.svelte';
	import Stepper from '../Stepper.svelte';

	// « Partie suivante » sheet (spec §8.4): balls per round of the next game, then start it
	let {
		open = $bindable(false),
		seriesId,
		bestOf,
		gameNumber,
		defaultBalls,
		minBalls,
		onConflict
	}: {
		open?: boolean;
		seriesId: number;
		bestOf: number;
		/** Number of the game this sheet starts. */
		gameNumber: number;
		/** The previous game's value. */
		defaultBalls: number;
		/** Size of the bigger team: each player shoots at least once per round. */
		minBalls: number;
		/** Called when the server refuses (a game started meanwhile): reload the page's data. */
		onConflict?: () => void;
	} = $props();

	let balls = $state<number | null>(1);
	let busy = $state(false);

	$effect(() => {
		if (open) balls = Math.max(defaultBalls, minBalls);
	});

	async function start() {
		if (busy || !balls) return;
		busy = true;
		try {
			const res = await fetch(`/api/series/${seriesId}/games`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ numberOfShotByMatch: balls })
			});
			const body = await res.json().catch(() => null);
			if (res.status === 409) {
				toast.info(body?.error ?? 'Une partie de la série est déjà en cours.');
				open = false;
				onConflict?.();
				return;
			}
			if (!res.ok) throw new Error();
			open = false;
			goTo(`/match/${body.matchId}/record`);
		} catch {
			toast.error('Impossible de démarrer la partie. Vérifie ta connexion et réessaie.');
		} finally {
			busy = false;
		}
	}
</script>

<ResponsiveSheet bind:open title={gameLabel(bestOf, gameNumber)}>
	<div class="flex items-center justify-between gap-4">
		<div>
			<p class="text-sm text-muted-foreground">Nombre de balles</p>
			<p class="text-xs text-muted-foreground">Balles par manche et par côté</p>
		</div>
		<Stepper bind:value={balls} min={minBalls} max={10} label="Nombre de balles" />
	</div>

	{#snippet footer()}
		<Button class="w-full" size="lg" disabled={busy || !balls} onclick={start}>
			<Play /> Démarrer
		</Button>
		<Button variant="ghost" class="w-full" onclick={() => (open = false)}>Annuler</Button>
	{/snippet}
</ResponsiveSheet>
