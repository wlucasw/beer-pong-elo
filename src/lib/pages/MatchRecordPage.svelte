<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { goTo } from '$lib/router';
	import type { Shot, ShotPost } from '$lib/types';
	import type { Side } from '$lib/sides';
	import { SIDE_CLASSES } from '$lib/sides';
	import { cn } from '$lib/utils';
	import { playerTags, sideNameLabel, sideTagLabel } from '$lib/players';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import Scoreboard from '$lib/components/app/Scoreboard.svelte';
	import TurnBanner from '$lib/components/app/TurnBanner.svelte';
	import CupRack from '$lib/components/app/CupRack.svelte';
	import ShotButtons from '$lib/components/app/ShotButtons.svelte';
	import EndMatchSheet from '$lib/components/app/EndMatchSheet.svelte';
	import RecapGrid from '$lib/components/app/RecapGrid.svelte';
	import PlayerAccuracyList from '$lib/components/app/PlayerAccuracyList.svelte';
	import SideDot from '$lib/components/app/SideDot.svelte';
	import ForfeitSeriesDialog from '$lib/components/app/series/ForfeitSeriesDialog.svelte';
	import { teamOnSide } from '$lib/series';
	import { gameLabel } from '$lib/seriesView';

	export let params: { id?: string } = {};
	let isTeamAmineFirst: boolean | undefined;
	// Untyped on purpose for now (frontend caveat 5): typing it touches every round helper
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let match: any = null;
	let loading = true;
	let loadError = false;
	let selectedCups: number[] = [];
	/** Side picked to shoot first, before the first shot is recorded. */
	let startingSide: Side | null = null;
	/** A shot / undo / end request is in flight: block double taps. */
	let saving = false;
	let ending = false;

	const SAVE_ERROR = "Impossible d'enregistrer le tir. Vérifie ta connexion et réessaie.";

	let shots: Shot[] = [];

	const cups = [[1], [3, 2], [6, 5, 4], [10, 9, 8, 7]];
	const routeId = () =>
		params?.id ??
		(typeof window !== 'undefined' ? window.location.pathname.split('/')[2] : undefined);

	let currentRound = 0;
	let areAllShotsInRoundHits = true;
	let numberOfShotsInCurrentRound = 0;
	let isFirstShot = true;
	let showWinnerModal = false;
	/** « Abandonner la série ? » (game of a series only) */
	let forfeitOpen = false;
	let isCounter = false;
	let numberToCounter = 0;
	let numberToBeCountered = 0;
	let isToBeCounter = false;

	// Reactive function props: rebuilt when `shots` changes, so the rack re-renders
	// eslint-disable-next-line svelte/no-reactive-functions
	$: isHitA = (cup: number) =>
		shots.some((s) => (s.cup === cup || s.bounceCup === cup) && s.team === 'A' && s.hit);
	// eslint-disable-next-line svelte/no-reactive-functions
	$: isHitB = (cup: number) =>
		shots.some((s) => (s.cup === cup || s.bounceCup === cup) && s.team === 'B' && s.hit);
	$: isTeamRobinTurn =
		isTeamAmineFirst !== undefined && isTeamAmineFirst === true
			? currentRound % 2 === 1
			: currentRound % 2 === 0;

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function computeCounterState(loadedShots: Shot[], matchData: any) {
		let _isCounter = false;
		let _numberToCounter = 0;
		let _isToBeCounter = false;
		let _numberToBeCountered = 0;
		let _areAllShotsInRoundHits = true;
		let _numberOfShotsInCurrentRound = 0;

		for (let i = 0; i < loadedShots.length; i++) {
			const shot = loadedShots[i];
			_areAllShotsInRoundHits = shot.hit && _areAllShotsInRoundHits;
			_numberOfShotsInCurrentRound += 1;

			const numberOfHitsForTeam = loadedShots
				.slice(0, i + 1)
				.filter((s) => s.team === shot.team)
				.reduce<number>((count, s) => (s.bounceCup ? count + 2 : s.hit ? count + 1 : count), 0);

			if (shot.hit && _numberToCounter > 0) {
				_numberToCounter -= 1;
				if (_numberToCounter === 0) _isCounter = false;
			}
			if (shot.hit && numberOfHitsForTeam >= 10) {
				_isToBeCounter = true;
				_numberToBeCountered += 1;
			}

			if (
				(_isToBeCounter && _numberToBeCountered >= matchData.numberOfShotByMatch) ||
				(!_areAllShotsInRoundHits &&
					_numberOfShotsInCurrentRound >= matchData.numberOfShotByMatch) ||
				matchData.numberOfShotByMatch === 1
			) {
				_isCounter = _isToBeCounter;
				_isToBeCounter = false;
				_numberToCounter = _numberToBeCountered;
				_numberToBeCountered = 0;
				_areAllShotsInRoundHits = true;
				_numberOfShotsInCurrentRound = 0;
			}
		}

		return {
			isCounter: _isCounter,
			numberToCounter: _numberToCounter,
			isToBeCounter: _isToBeCounter,
			numberToBeCountered: _numberToBeCountered
		};
	}

	function advanceRoundIfNeeded() {
		if (
			(isToBeCounter && numberToBeCountered >= match.numberOfShotByMatch) ||
			(!areAllShotsInRoundHits && numberOfShotsInCurrentRound >= match.numberOfShotByMatch) ||
			match.numberOfShotByMatch === 1
		) {
			if (numberToCounter > 0) {
				showWinnerModal = true;
			}
			currentRound += 1;
			areAllShotsInRoundHits = true;
			numberOfShotsInCurrentRound = 0;
			isCounter = isToBeCounter;
			isToBeCounter = false;
			numberToCounter = numberToBeCountered;
			numberToBeCountered = 0;
		}
	}

	onMount(load);

	async function load() {
		loading = true;
		loadError = false;
		const id = routeId();
		try {
			const res = await fetch(`/api/match/${id}`);
			if (!res.ok) throw new Error();
			match = await res.json();
			const recapRes = await fetch(`/api/match/${id}/recap`);
			if (!recapRes.ok) throw new Error();
			const recapData: Shot[] = await recapRes.json();
			shots = recapData || [];
		} catch {
			loadError = true;
			loading = false;
			return;
		}
		currentRound = shots.length ? Math.max(...shots.map((s) => s.round)) : 0;
		isTeamAmineFirst = shots.length ? shots[0].team === 'A' : undefined;
		isFirstShot = shots.length === 0;
		numberOfShotsInCurrentRound = shots.filter((s) => s.round === currentRound).length;
		areAllShotsInRoundHits = shots.filter((s) => s.round === currentRound).every((s) => s.hit);
		if (shots.length > 0) advanceRoundIfNeeded();
		({ isCounter, numberToCounter, isToBeCounter, numberToBeCountered } = computeCounterState(
			shots,
			match
		));
		loading = false;
	}

	async function recordShot(playerId: number, hit: boolean, team: 'A' | 'B') {
		if (saving) return false;
		const cups = [...selectedCups];
		const lastShot = shots
			.filter((s) => s.team === team)
			.sort((a, b) => b.sequence - a.sequence)[0];
		const nextSequence = lastShot ? lastShot.sequence + 1 : 1;

		saving = true;
		try {
			const res = await fetch('/api/shot', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					matchId: match.id,
					playerId,
					hit,
					cup: hit ? cups[0] : null,
					team,
					round: currentRound,
					isCounter,
					sequence: nextSequence
				} as ShotPost)
			});
			if (!res.ok) throw new Error();
		} catch {
			toast.error(SAVE_ERROR);
			return false;
		} finally {
			saving = false;
		}

		if (isFirstShot) {
			isTeamAmineFirst = team === 'A';
			isFirstShot = false;
		}
		areAllShotsInRoundHits = hit && areAllShotsInRoundHits;
		numberOfShotsInCurrentRound += 1;

		shots = [
			...shots,
			{
				player: playerName(playerId),
				cup: hit ? cups[0] : null,
				hit,
				team,
				sequence: nextSequence,
				round: currentRound,
				isCounter
			}
		];
		selectedCups = [];
		const numberOfHitsForTeam = shots
			.filter((s) => s.team === team)
			.reduce(
				(count, s) => (s.team === team && s.bounceCup ? count + 2 : s.hit ? count + 1 : count),
				0
			);

		if (hit && numberToCounter > 0) {
			numberToCounter -= 1;
			if (numberToCounter === 0) {
				isCounter = false;
			}
		}
		if (hit && numberOfHitsForTeam >= 10) {
			isToBeCounter = true;
			numberToBeCountered += 1;
		}
		advanceRoundIfNeeded();
		return true;
	}

	function playerName(playerId: number): string {
		return (
			match.teamAmineSide.find((p: { playerId: number }) => p.playerId === playerId)?.player.name ||
			match.teamRobinSide.find((p: { playerId: number }) => p.playerId === playerId)?.player.name
		);
	}

	function isLastStandingCup(cup: number, team: 'A' | 'B') {
		const teamShots = shots.reduce<number[]>((acc, s) => {
			if (s.bounceCup && s.team === team) acc.push(s.bounceCup);
			return s.team === team && s.hit ? [...acc, s.cup ?? -1] : acc;
		}, []);
		if (teamShots.length < 10) return false;
		const lastHit = shots
			.filter((s) => s.team === team && s.hit)
			.sort((a, b) => b.sequence - a.sequence)[0];
		return lastHit && lastHit.cup === cup;
	}

	async function endGame(
		winner: 'A' | 'B',
		teamARemainingCups?: number,
		teamBRemainingCups?: number
	) {
		if (ending) return;
		ending = true;
		try {
			const res = await fetch(`/api/match/${match.id}/end`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ winner, teamARemainingCups, teamBRemainingCups })
			});
			if (res.status === 409) {
				toast.info('Cette partie est déjà terminée.');
			} else if (!res.ok) {
				throw new Error();
			}
		} catch {
			toast.error('Impossible de terminer la partie. Vérifie ta connexion et réessaie.');
			ending = false;
			return;
		}
		goTo(`/match/${match.id}/recap`);
	}

	async function undoLastShot() {
		if (shots.length === 0 || saving) return;
		const lastShot = shots[shots.length - 1];
		shots = shots.slice(0, -1);
		saving = true;
		try {
			const undoRes = await fetch(`/api/match/${match.id}/undo`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sequence: lastShot.sequence, team: lastShot.team })
			});
			if (!undoRes.ok) throw new Error();
			const recapRes = await fetch(`/api/match/${match.id}/recap`);
			if (!recapRes.ok) throw new Error();
			const recapData = await recapRes.json();
			shots = recapData || [];
			currentRound = shots.length ? Math.max(...shots.map((s) => s.round)) : 0;
			numberOfShotsInCurrentRound = shots.filter((s) => s.round === currentRound).length;
			areAllShotsInRoundHits = shots.filter((s) => s.round === currentRound).every((s) => s.hit);
			if (shots.length > 0) advanceRoundIfNeeded();
			({ isCounter, numberToCounter, isToBeCounter, numberToBeCountered } = computeCounterState(
				shots,
				match
			));
			if (shots.length === 0) {
				isTeamAmineFirst = undefined;
				isFirstShot = true;
				startingSide = (lastShot.team as Side) ?? null;
			}
			selectedCups = [];
			toast('Tir annulé', { duration: 2000 });
		} catch (err) {
			console.error('Undo failed:', err);
			shots = [...shots, lastShot];
			toast.error("Impossible d'annuler le tir. Vérifie ta connexion et réessaie.");
		} finally {
			saving = false;
		}
	}

	async function recordBounce(playerId: number, team: 'A' | 'B') {
		if (saving) return false;
		const cups = [...selectedCups];
		const lastShot = shots
			.filter((s) => s.team === team)
			.sort((a, b) => b.sequence - a.sequence)[0];
		const nextSequence = lastShot ? lastShot.sequence + 1 : 1;

		saving = true;
		try {
			const res = await fetch('/api/shot/bounce', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					matchId: match.id,
					playerId,
					cups,
					team,
					round: currentRound,
					isCounter,
					sequence: nextSequence
				})
			});
			if (!res.ok) throw new Error();
		} catch {
			toast.error(SAVE_ERROR);
			return false;
		} finally {
			saving = false;
		}

		if (isFirstShot) {
			isTeamAmineFirst = team === 'A';
			isFirstShot = false;
		}
		numberOfShotsInCurrentRound += 1;

		shots = [
			...shots,
			{
				player: playerName(playerId),
				cup: cups[0],
				bounceCup: cups[1],
				hit: true,
				team,
				round: currentRound,
				sequence: nextSequence,
				isCounter
			}
		];
		selectedCups = [];
		const numberOfHitsForTeam = shots
			.filter((s) => s.team === team)
			.reduce(
				(count, s) => (s.team === team && s.bounceCup ? count + 2 : s.hit ? count + 1 : count),
				0
			);

		if (numberToCounter > 0) {
			numberToCounter -= 1;
			if (numberToCounter === 0) {
				isCounter = false;
			}
		}
		if (numberOfHitsForTeam >= 10) {
			isToBeCounter = true;
			numberToBeCountered += 1;
		}
		advanceRoundIfNeeded();
		return true;
	}

	// ---------- View state ----------

	type MatchEntry = { playerId: number; player: { name: string } };

	$: namesBySide = match
		? {
				A: (match.teamAmineSide as MatchEntry[]).map((e) => e.player.name),
				B: (match.teamRobinSide as MatchEntry[]).map((e) => e.player.name)
			}
		: { A: [], B: [] };
	$: tags = playerTags([...namesBySide.A, ...namesBySide.B]);
	$: sideNames = { A: sideNameLabel(namesBySide.A), B: sideNameLabel(namesBySide.B) };
	// Game of a series: compact series line on the scoreboard, and the forfeit dialog's teams
	$: seriesLine = match?.series
		? {
				label: gameLabel(match.series.bestOf, match.series.gameNumber),
				wins: { A: match.series.score.sideA, B: match.series.score.sideB }
			}
		: null;
	$: forfeitTeams = match?.series
		? (['A', 'B'] as const).map((side) => ({
				team: teamOnSide(match.series.gameNumber, side),
				label: sideNames[side],
				color: side
			}))
		: [];
	$: scoreboardSides = {
		A: { tagLabel: sideTagLabel(namesBySide.A, tags), names: namesBySide.A },
		B: { tagLabel: sideTagLabel(namesBySide.B, tags), names: namesBySide.B }
	};
	$: scores = {
		A: cups.flat().filter((cup) => isHitA(cup)).length,
		B: cups.flat().filter((cup) => isHitB(cup)).length
	};

	/** Side shooting now; before the first shot, the side picked to start. */
	$: activeSide = (isFirstShot ? startingSide : isTeamRobinTurn ? 'B' : 'A') as Side | null;
	$: shooters =
		match && activeSide
			? ((activeSide === 'A' ? match.teamAmineSide : match.teamRobinSide) as MatchEntry[]).map(
					(e) => ({ playerId: e.playerId, name: e.player.name, tag: tags.get(e.player.name) ?? '' })
				)
			: [];
	$: ballsLeft = match
		? match.numberOfShotByMatch - (numberOfShotsInCurrentRound % match.numberOfShotByMatch)
		: 0;
	$: counterCups = isCounter ? numberToCounter : 0;

	// The rack shown is the target: the cups the shooting side aims at
	// eslint-disable-next-line svelte/no-reactive-functions
	$: rackIsHit = (cup: number) =>
		activeSide === 'A'
			? isHitA(cup) && !isLastStandingCup(cup, 'A')
			: isHitB(cup) && !isLastStandingCup(cup, 'B');
	// eslint-disable-next-line svelte/no-reactive-functions
	$: rackLastStanding = (cup: number) =>
		activeSide === 'A'
			? isHitA(cup) && !!isLastStandingCup(cup, 'A')
			: isHitB(cup) && !!isLastStandingCup(cup, 'B');

	function toggleCup(cup: number) {
		if (rackIsHit(cup)) return;
		selectedCups = selectedCups.includes(cup)
			? selectedCups.filter((c) => c !== cup)
			: [...selectedCups, cup];
	}

	function pickStartingSide(side: Side) {
		if (startingSide !== side) selectedCups = [];
		startingSide = side;
	}

	function onShot(playerId: number, kind: 'hit' | 'miss' | 'bounce') {
		if (!activeSide) return false;
		if (kind === 'bounce') return recordBounce(playerId, activeSide);
		return recordShot(playerId, kind === 'hit', activeSide);
	}

	// Desktop shortcuts (style guide §12): 1–0 cups, T/R/B shots, Ctrl+Z undo
	function onKeydown(event: KeyboardEvent) {
		if (loading || !match || showWinnerModal) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, [contenteditable], [role="dialog"]')) return;

		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
			event.preventDefault();
			undoLastShot();
			return;
		}
		if (event.ctrlKey || event.metaKey || event.altKey || !activeSide) return;

		if (/^[0-9]$/.test(event.key)) {
			toggleCup(event.key === '0' ? 10 : Number(event.key));
			return;
		}
		// Shot shortcuts only when one player shoots: otherwise we can't know who it is
		if (shooters.length !== 1) return;
		const key = event.key.toLowerCase();
		const shooter = shooters[0].playerId;
		if (key === 't' && selectedCups.length === 1) onShot(shooter, 'hit');
		else if (key === 'r') onShot(shooter, 'miss');
		else if (key === 'b' && selectedCups.length === 2) onShot(shooter, 'bounce');
	}
</script>

<svelte:window on:keydown={onKeydown} />

<div class="mx-auto flex w-full max-w-md flex-col gap-4">
	{#if loading}
		<Skeleton class="h-40 w-full rounded-xl" />
		<Skeleton class="h-12 w-full" />
		<Skeleton class="h-80 w-full rounded-xl" />
	{:else if loadError || !match}
		<Card.Root>
			<Card.Content class="flex flex-col items-start gap-3">
				<p>Impossible de charger la partie. Vérifie ta connexion et réessaie.</p>
				<Button variant="secondary" onclick={load}>Réessayer</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<Scoreboard
			matchId={match.id}
			round={Math.floor(currentRound / 2) + 1}
			sides={scoreboardSides}
			{scores}
			{activeSide}
			canUndo={shots.length > 0 && !saving}
			onBack={() => goTo('/')}
			onUndo={undoLastShot}
			series={seriesLine}
			onEnd={() => (showWinnerModal = true)}
		/>

		{#if isFirstShot && !startingSide}
			<Card.Root>
				<Card.Header>
					<Card.Title>Qui commence ?</Card.Title>
				</Card.Header>
				<Card.Content class="grid grid-cols-2 gap-2">
					{#each ['A', 'B'] as const as side (side)}
						<button
							type="button"
							onclick={() => pickStartingSide(side)}
							class={cn(
								'flex h-14 items-center gap-2 rounded-r-lg border-l-[3px] px-3 text-left font-semibold transition-colors duration-150',
								SIDE_CLASSES[side].barColor,
								SIDE_CLASSES[side].soft,
								SIDE_CLASSES[side].text
							)}
						>
							<SideDot {side} />
							<span class="min-w-0 truncate">{sideNames[side]}</span>
						</button>
					{/each}
				</Card.Content>
			</Card.Root>
		{:else if activeSide && counterCups > 0}
			<!-- Only shown in counter: whose turn it is is already on the scoreboard -->
			<TurnBanner side={activeSide} names={sideNames[activeSide]} {ballsLeft} {counterCups} />
		{/if}

		{#if activeSide}
			<Card.Root>
				<Card.Header>
					<Card.Title>Verres visés</Card.Title>
				</Card.Header>
				<Card.Content class="flex flex-col gap-5">
					<CupRack
						{selectedCups}
						isHit={rackIsHit}
						isLastStanding={rackLastStanding}
						onSelect={toggleCup}
					/>
					<ShotButtons
						side={activeSide}
						players={shooters}
						selectedCount={selectedCups.length}
						busy={saving}
						{onShot}
					/>
				</Card.Content>
			</Card.Root>
		{/if}

		{#if shots.length}
			<Card.Root>
				<Card.Header>
					<Card.Title>Récapitulatif</Card.Title>
				</Card.Header>
				<Card.Content>
					<RecapGrid {shots} sidePlayers={namesBySide} {currentRound} followLatest />
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>Précision</Card.Title>
				</Card.Header>
				<Card.Content>
					<PlayerAccuracyList {shots} sidePlayers={namesBySide} {tags} />
				</Card.Content>
			</Card.Root>
		{/if}

		<EndMatchSheet
			bind:open={showWinnerModal}
			{sideNames}
			busy={ending}
			onConfirm={endGame}
			onForfeit={match.series ? () => (forfeitOpen = true) : undefined}
		/>
		{#if match.series}
			<ForfeitSeriesDialog
				bind:open={forfeitOpen}
				seriesId={match.series.id}
				teams={forfeitTeams}
			/>
		{/if}
	{/if}
</div>
