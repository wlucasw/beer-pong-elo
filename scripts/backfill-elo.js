import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ⚠ Copies of src/lib/server/elo.ts and src/lib/server/series.ts (this script can't
// import $lib): change both sides together.

// Elo change of one team after a single match (src/lib/server/elo.ts › calculateMatchElo)
function calculateElo(
	playerElo,
	opponentElo,
	{ didWin, playerCupsRemaining, opponentCupsRemaining, k = 120 }
) {
	const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
	const outcome = didWin ? 1 : 0;
	const margin = Math.min(Math.abs(playerCupsRemaining - opponentCupsRemaining), 10) / 10;
	return Math.round(k * (outcome - expected) * (0.6 + 0.4 * margin));
}

// Elo change of one team when a series ends (src/lib/server/elo.ts › calculateSeriesElo)
function calculateSeriesElo(teamElo, opponentElo, { didWin, margin, bestOf, k = 120 }) {
	const expected = 1 / (1 + Math.pow(10, (opponentElo - teamElo) / 400));
	const outcome = didWin ? 1 : 0;
	const clamped = Math.min(Math.max(margin, 0), 1);
	return Math.round(Math.sqrt(bestOf) * k * (outcome - expected) * (0.6 + 0.4 * clamped));
}

// Singles floor (src/lib/server/elo.ts › seriesSinglesReplay, applySinglesFloor):
// a series never counts for less than its finished games would have as single matches
function seriesSinglesReplay(rating1, rating2, series) {
	let total = 0;
	for (const game of series.games) {
		const winner = gameWinner(game);
		if (!winner) continue;
		const change = calculateElo(rating1, rating2, {
			didWin: winner === 1,
			playerCupsRemaining: cupsLeft(game, 1) ?? 0,
			opponentCupsRemaining: cupsLeft(game, 2) ?? 0
		});
		total += change;
		rating1 += change;
		rating2 -= change;
	}
	return total;
}

const applySinglesFloor = (variation, singles, didWin) =>
	didWin ? Math.max(variation, singles) : Math.min(variation, singles);

// Series rules (src/lib/server/series.ts): sides swap every game, team 1 on A in odd games
const teamOnSide = (gameNumber, side) => ((gameNumber % 2 === 1) === (side === 'A') ? 1 : 2);
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

function gameWinner(game) {
	if (game.status !== 'FINISHED') return null;
	if (game.winnerA) return teamOnSide(game.gameNumber, 'A');
	if (game.winnerB) return teamOnSide(game.gameNumber, 'B');
	return null;
}

function cupsLeft(game, team) {
	return teamOnSide(game.gameNumber, 'A') === team
		? game.teamARemainingCups
		: game.teamBRemainingCups;
}

// seriesMargin: half games score, half cups left (signed for the winner, clamped at 0);
// 1 for a forfeit
function seriesMargin(series, winnerTeam) {
	if (series.forfeit) return 1;
	const loserTeam = winnerTeam === 1 ? 2 : 1;
	const finished = series.games.filter((g) => g.status === 'FINISHED');
	const winnerWins = finished.filter((g) => gameWinner(g) === winnerTeam).length;
	const loserWins = finished.filter((g) => gameWinner(g) === loserTeam).length;
	const gamesMargin = clamp01((winnerWins - loserWins) / ((series.bestOf + 1) / 2));
	let cupsDiff = 0;
	for (const game of finished) {
		const own = cupsLeft(game, winnerTeam);
		const their = cupsLeft(game, loserTeam);
		if (own !== null && their !== null) cupsDiff += own - their;
	}
	const cupsMargin = finished.length ? clamp01(cupsDiff / (10 * finished.length)) : 0;
	return 0.5 * gamesMargin + 0.5 * cupsMargin;
}

async function computeOpponentsAccuracyDiff(playerId) {
	const matches = await prisma.match.findMany({
		where: {
			status: 'FINISHED',
			OR: [{ teamAmineSide: { some: { playerId } } }, { teamRobinSide: { some: { playerId } } }]
		},
		include: {
			teamAmineSide: true,
			teamRobinSide: true
		}
	});
	if (matches.length === 0) return 0;
	const matchIds = [];
	const opponentIdsSet = new Set();
	for (const m of matches) {
		matchIds.push(m.id);
		const isOnA = m.teamAmineSide.some((t) => t.playerId === playerId);
		const opponents = isOnA ? m.teamRobinSide : m.teamAmineSide;
		for (const o of opponents) opponentIdsSet.add(o.playerId);
	}
	const opponentIds = Array.from(opponentIdsSet);
	if (opponentIds.length === 0) return 0;

	const allOpponentsShots = await prisma.shot.findMany({
		where: { playerId: { in: opponentIds } },
		select: { playerId: true, hit: true }
	});
	const allOpponentsAccuracy = new Map();
	for (const s of allOpponentsShots) {
		const agg = allOpponentsAccuracy.get(s.playerId) ?? { hits: 0, total: 0 };
		agg.total += 1;
		if (s.hit) agg.hits += 1;
		allOpponentsAccuracy.set(s.playerId, agg);
	}

	const shotOfOpponentVersusPlayer = await prisma.shot.findMany({
		where: { matchId: { in: matchIds }, playerId: { in: opponentIds } },
		select: { playerId: true, hit: true, matchId: true }
	});

	const allMatchPlayedIds = shotOfOpponentVersusPlayer.map((s) => s.matchId);
	const allMatchShotsAndHitsByOpponent = new Map();
	for (const matchId of allMatchPlayedIds) {
		const listOfShotsAndHitsByOpponent = allMatchShotsAndHitsByOpponent.get(matchId) ?? new Map();
		for (const s of shotOfOpponentVersusPlayer) {
			const agg = listOfShotsAndHitsByOpponent.get(s.playerId) ?? { hits: 0, total: 0 };
			agg.total += 1;
			if (s.hit) agg.hits += 1;
			listOfShotsAndHitsByOpponent.set(s.playerId, agg);
		}
		allMatchShotsAndHitsByOpponent.set(matchId, listOfShotsAndHitsByOpponent);
	}

	let accuracyDifferencesSum = 0;
	let sumOfPseudoMatches = 0;
	for (const matchId of allMatchPlayedIds) {
		for (const oppId of opponentIds) {
			const consideredShots = allMatchShotsAndHitsByOpponent.get(matchId)?.get(oppId) ?? {
				hits: 0,
				total: 0
			};
			const opponentGlobalShots = allOpponentsAccuracy.get(oppId);
			if (
				!consideredShots ||
				!opponentGlobalShots ||
				consideredShots.total === 0 ||
				opponentGlobalShots.total === 0
			)
				continue;
			const accuracyConsidered = consideredShots.hits / consideredShots.total;
			const accuracyGlobal = opponentGlobalShots.hits / opponentGlobalShots.total;
			const accuracyDifference = accuracyConsidered - accuracyGlobal;
			accuracyDifferencesSum += accuracyDifference;
			sumOfPseudoMatches += 1;
		}
	}
	return accuracyDifferencesSum === 0 ? 0 : accuracyDifferencesSum / sumOfPseudoMatches;
}

async function upsertPlayerStatistics(playerId) {
	const [totalShots, hits, bounceShots, matchesPlayed, wins, counterShots, counterHits] =
		await Promise.all([
			prisma.shot.count({ where: { playerId } }),
			prisma.shot.count({ where: { playerId, hit: true } }),
			prisma.shot.count({ where: { playerId, bounceCup: { not: null } } }),
			prisma.match.count({
				where: {
					status: 'FINISHED',
					OR: [{ teamAmineSide: { some: { playerId } } }, { teamRobinSide: { some: { playerId } } }]
				}
			}),
			prisma.match.count({
				where: {
					status: 'FINISHED',
					OR: [
						{ AND: [{ teamAmineSide: { some: { playerId } } }, { winnerA: true }] },
						{ AND: [{ teamRobinSide: { some: { playerId } } }, { winnerB: true }] }
					]
				}
			}),
			prisma.shot.count({ where: { playerId, isCounter: true } }),
			prisma.shot.count({ where: { playerId, isCounter: true, hit: true } })
		]);
	const losses = Math.max(0, matchesPlayed - wins);
	const accuracy = totalShots === 0 ? 0 : hits / totalShots;
	const opponentsAccuracyDiff = await computeOpponentsAccuracyDiff(playerId);
	const counterAccuracy = counterShots === 0 ? 0 : counterHits / counterShots;

	await prisma.$executeRaw`
		INSERT INTO "Statistics" ("playerId","accuracy","matchesPlayed","wins","losses","bounceShots","opponentsAccuracyDiff","counterAccuracy")
		VALUES (${playerId}, ${accuracy}, ${matchesPlayed}, ${wins}, ${losses}, ${bounceShots}, ${opponentsAccuracyDiff}, ${counterAccuracy})
		ON CONFLICT ("playerId") DO UPDATE SET
			"accuracy" = EXCLUDED."accuracy",
			"matchesPlayed" = EXCLUDED."matchesPlayed",
			"wins" = EXCLUDED."wins",
			"losses" = EXCLUDED."losses",
			"bounceShots" = EXCLUDED."bounceShots",
			"opponentsAccuracyDiff" = EXCLUDED."opponentsAccuracyDiff",
			"counterAccuracy" = EXCLUDED."counterAccuracy"
	`;
}

async function main() {
	console.log('Starting Elo backfill...');

	// Build in-memory elo map; everyone starts at 1000
	const players = await prisma.player.findMany({ select: { id: true } });
	const playerIdToElo = new Map(players.map((p) => [p.id, 1000]));

	const eloOf = (id) => playerIdToElo.get(id) ?? 1000;
	const average = (ids) => ids.reduce((sum, id) => sum + eloOf(id), 0) / ids.length;
	const addTo = (ids, variation) => {
		for (const id of ids) playerIdToElo.set(id, eloOf(id) + variation);
	};

	// One chronological list of events: finished single matches at their start,
	// finished series at their end. Games of a series are not replayed on their own.
	const [matches, allSeries] = await Promise.all([
		prisma.match.findMany({
			where: { status: 'FINISHED', seriesId: null },
			include: { teamAmineSide: true, teamRobinSide: true }
		}),
		prisma.series.findMany({
			where: { status: 'FINISHED' },
			include: { players: true, games: { orderBy: { gameNumber: 'asc' } } }
		})
	]);
	const events = [
		...matches.map((match) => ({ kind: 'match', at: match.createdAt, match })),
		...allSeries.map((series) => ({
			kind: 'series',
			at: series.endedAt ?? series.createdAt,
			series
		}))
	].sort((a, b) => a.at.getTime() - b.at.getTime());

	for (const event of events) {
		if (event.kind === 'series') {
			const { series } = event;
			const team1 = series.players.filter((p) => p.team === 1).map((p) => p.playerId);
			const team2 = series.players.filter((p) => p.team === 2).map((p) => p.playerId);
			if (team1.length === 0 || team2.length === 0 || !series.winnerTeam) {
				console.warn(`Skipping series ${series.id}: empty team or no winner.`);
				continue;
			}
			const margin = seriesMargin(series, series.winnerTeam);
			const rating1 = average(team1);
			const rating2 = average(team2);
			const singles1 = seriesSinglesReplay(rating1, rating2, series);
			const eloVariationTeam1 = applySinglesFloor(
				calculateSeriesElo(rating1, rating2, {
					didWin: series.winnerTeam === 1,
					margin,
					bestOf: series.bestOf
				}),
				singles1,
				series.winnerTeam === 1
			);
			const eloVariationTeam2 = applySinglesFloor(
				calculateSeriesElo(rating2, rating1, {
					didWin: series.winnerTeam === 2,
					margin,
					bestOf: series.bestOf
				}),
				-singles1,
				series.winnerTeam === 2
			);
			await prisma.series.update({
				where: { id: series.id },
				data: { eloVariationTeam1, eloVariationTeam2 }
			});
			addTo(team1, eloVariationTeam1);
			addTo(team2, eloVariationTeam2);
			continue;
		}

		const { match } = event;
		const teamAIds = match.teamAmineSide.map((t) => t.playerId);
		const teamBIds = match.teamRobinSide.map((t) => t.playerId);
		if (teamAIds.length === 0 || teamBIds.length === 0) {
			console.warn(`Skipping match ${match.id} due to empty team.`);
			continue;
		}

		// Remaining cups: stored since the series feature (exact for « Fin rapide »);
		// older matches fall back to the shots
		let teamARemainingCups = match.teamARemainingCups;
		let teamBRemainingCups = match.teamBRemainingCups;
		if (teamARemainingCups === null || teamBRemainingCups === null) {
			const shots = await prisma.shot.findMany({
				where: { matchId: match.id },
				select: { hit: true, bounceCup: true, team: true }
			});
			const sunkBy = (team) =>
				shots.filter((s) => s.hit && s.team === team).length +
				shots.filter((s) => s.bounceCup != null && s.team === team).length;
			const clampCups = (n) => Math.max(0, Math.min(10, n));
			teamARemainingCups = clampCups(10 - sunkBy('B'));
			teamBRemainingCups = clampCups(10 - sunkBy('A'));
		}

		const teamAElo = average(teamAIds);
		const teamBElo = average(teamBIds);
		const eloVariationTeamA = calculateElo(teamAElo, teamBElo, {
			didWin: match.winnerA,
			playerCupsRemaining: teamARemainingCups,
			opponentCupsRemaining: teamBRemainingCups
		});
		const eloVariationTeamB = calculateElo(teamBElo, teamAElo, {
			didWin: match.winnerB,
			playerCupsRemaining: teamBRemainingCups,
			opponentCupsRemaining: teamARemainingCups
		});

		await prisma.match.update({
			where: { id: match.id },
			data: { eloVariationTeamA, eloVariationTeamB }
		});
		addTo(teamAIds, eloVariationTeamA);
		addTo(teamBIds, eloVariationTeamB);
	}

	// Games of a series never carry an Elo change of their own
	await prisma.match.updateMany({
		where: { seriesId: { not: null } },
		data: { eloVariationTeamA: null, eloVariationTeamB: null }
	});

	// Persist final ELOs
	const updates = [];
	for (const [playerId, elo] of playerIdToElo.entries()) {
		updates.push(
			prisma.player.update({
				where: { id: playerId },
				data: { elo: Math.round(elo) }
			})
		);
	}
	await prisma.$transaction(updates);

	console.log('Elo backfill complete. Recomputing Statistics...');

	// Recompute and upsert Statistics for all players
	const allPlayers = await prisma.player.findMany({ select: { id: true } });
	await Promise.all(allPlayers.map((p) => upsertPlayerStatistics(p.id)));

	console.log('Statistics backfill complete.');
}

main()
	.catch((e) => {
		console.error(e);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
