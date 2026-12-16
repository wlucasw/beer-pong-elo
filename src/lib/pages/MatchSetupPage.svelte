<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import Play from '@lucide/svelte/icons/play';
	import { goTo } from '$lib/router';
	import type { Player } from '$lib/types';
	import { playerTags } from '$lib/players';
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, SIDE_NAME, type Side } from '$lib/sides';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import PlayerPicker from '$lib/components/app/PlayerPicker.svelte';
	import Stepper from '$lib/components/app/Stepper.svelte';
	import SideDot from '$lib/components/app/SideDot.svelte';

	let players = $state<Player[]>([]);
	let whitelist = $state<string[]>([]);
	let loading = $state(true);
	let loadError = $state(false);
	let showAllPlayers = $state(false);

	let sideA = $state<number[]>([]);
	let sideB = $state<number[]>([]);
	/** 1 = a single match; 3 to 11 = a best-of series (spec §3.1) */
	let bestOf = $state('1');
	const FORMATS = ['1', '3', '5', '7', '9', '11'];
	let ballNumber = $state<number | null>(1);
	/** Each player shoots at least once per turn: default and minimum = size of the biggest side */
	const minBalls = $derived(Math.max(1, sideA.length, sideB.length));
	let autoBalls = 1;
	$effect(() => {
		const min = minBalls;
		// Follow the minimum until the user picks another number; never go below it
		if (ballNumber === null || ballNumber === autoBalls || ballNumber < min) ballNumber = min;
		autoBalls = min;
	});
	let submitted = $state(false);
	let saving = $state(false);

	const visiblePlayers = $derived(
		showAllPlayers ? players : players.filter((p) => whitelist.includes(p.name))
	);
	const tags = $derived(playerTags(players.map((p) => p.name)));

	const errors = $derived({
		A: sideA.length === 0 ? `Ajoute au moins un joueur dans ${SIDE_NAME.A}.` : '',
		B: sideB.length === 0 ? `Ajoute au moins un joueur dans ${SIDE_NAME.B}.` : '',
		balls: !ballNumber ? 'Choisis le nombre de balles.' : ''
	});
	const isValid = $derived(!errors.A && !errors.B && !errors.balls);

	async function load() {
		loading = true;
		loadError = false;
		try {
			const [playersRes, whitelistRes] = await Promise.all([
				fetch('/api/player'),
				fetch('/api/player/whitelist')
			]);
			if (!playersRes.ok || !whitelistRes.ok) throw new Error();
			players = await playersRes.json();
			whitelist = (await whitelistRes.json()) ?? [];
			// No evening list yet: show everybody instead of an empty picker
			if (whitelist.length === 0) showAllPlayers = true;
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (!isValid || saving) return;
		saving = true;
		try {
			const teams = { teamAmine: sideA, teamRobin: sideB, numberOfShotByMatch: ballNumber };
			const isSeries = bestOf !== '1';
			// A series is created with its game 1 (team 1 = Amine side) in one request
			const res = await fetch(isSeries ? '/api/series' : '/api/match', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(isSeries ? { ...teams, bestOf: Number(bestOf) } : teams)
			});
			if (!res.ok) throw new Error();
			const created = await res.json();
			goTo(`/match/${isSeries ? created.matchId : created.id}/record`);
		} catch {
			toast.error('Impossible de créer la partie. Vérifie ta connexion et réessaie.');
		} finally {
			saving = false;
		}
	}

	const sides: Side[] = ['A', 'B'];
</script>

<div class="mx-auto flex w-full max-w-md flex-col gap-4">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<Play class="size-6 text-primary" aria-hidden="true" />
		Nouvelle partie
	</h1>

	{#if loading}
		<Skeleton class="h-10 w-full" />
		<Skeleton class="h-36 w-full rounded-xl" />
		<Skeleton class="h-36 w-full rounded-xl" />
		<Skeleton class="h-24 w-full rounded-xl" />
	{:else if loadError}
		<Card.Root>
			<Card.Content class="flex flex-col items-start gap-3">
				<p>Impossible de charger les joueurs. Vérifie ta connexion et réessaie.</p>
				<Button variant="secondary" onclick={load}>Réessayer</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<form class="flex flex-col gap-4" onsubmit={handleSubmit} novalidate>
			<div class="flex min-h-11 items-center justify-between gap-3">
				<Label for="show-all-players" class="text-base font-normal">Afficher tous les joueurs</Label
				>
				<Switch id="show-all-players" bind:checked={showAllPlayers} />
			</div>

			{#each sides as side (side)}
				{@const selected = side === 'A' ? sideA : sideB}
				{@const error = submitted ? errors[side] : ''}
				<Card.Root class={cn('border-l-[3px]', SIDE_CLASSES[side].barColor)}>
					<Card.Header>
						<Card.Title class="flex items-center gap-2">
							<SideDot {side} />
							<label for={`side-${side}`}>{SIDE_NAME[side]}</label>
						</Card.Title>
					</Card.Header>
					<Card.Content class="flex flex-col gap-2">
						{#if side === 'A'}
							<PlayerPicker
								side="A"
								id="side-A"
								players={visiblePlayers}
								{tags}
								bind:selected={sideA}
								takenByOther={sideB}
								invalid={!!error}
								describedBy={error ? 'side-A-error' : undefined}
							/>
						{:else}
							<PlayerPicker
								side="B"
								id="side-B"
								players={visiblePlayers}
								{tags}
								bind:selected={sideB}
								takenByOther={sideA}
								invalid={!!error}
								describedBy={error ? 'side-B-error' : undefined}
							/>
						{/if}
						{#if error && selected.length === 0}
							<p id={`side-${side}-error`} class="text-sm text-destructive">{error}</p>
						{/if}
					</Card.Content>
				</Card.Root>
			{/each}

			<Card.Root>
				<Card.Content class="flex flex-col gap-3">
					<div>
						<p class="text-sm text-muted-foreground" id="format-label">Format</p>
						<p class="text-xs text-muted-foreground">
							{bestOf === '1'
								? 'Une seule partie'
								: `Le premier à ${(Number(bestOf) + 1) / 2} victoires gagne la série`}
						</p>
					</div>
					<ToggleGroup.Root
						type="single"
						variant="outline"
						value={bestOf}
						onValueChange={(v) => v && (bestOf = v)}
						aria-labelledby="format-label"
						class="grid w-full grid-cols-6"
					>
						{#each FORMATS as format (format)}
							<ToggleGroup.Item
								value={format}
								class="h-11 px-0 font-display text-base font-semibold text-muted-foreground data-[state=on]:bg-primary/15 data-[state=on]:text-primary"
							>
								BO{format}
							</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Content class="flex items-center justify-between gap-4">
					<div>
						<p class="text-sm text-muted-foreground" id="balls-label">Nombre de balles</p>
						<p class="text-xs text-muted-foreground">Balles par manche et par côté</p>
					</div>
					<Stepper bind:value={ballNumber} min={minBalls} max={10} label="Nombre de balles" />
				</Card.Content>
			</Card.Root>
			{#if submitted && errors.balls}
				<p class="text-sm text-destructive">{errors.balls}</p>
			{/if}

			<Button type="submit" size="lg" class="w-full" disabled={saving}>
				<Play />
				Démarrer le match
			</Button>
		</form>
	{/if}
</div>
