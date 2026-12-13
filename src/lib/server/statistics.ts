import prisma from '$lib/prisma';

// Statistics table: one row per player, recomputed from scratch from shots and FINISHED
// matches. Every game of a series counts as a match here; ONGOING and ABANDONED games
// don't count in matches played, wins or losses, but their shots count for accuracy.
// ⚠ scripts/backfill-elo.js has its own copy (plus opponentsAccuracyDiff).

export async function upsertPlayerStatistics(playerId: number) {
	const [totalShots, hits, bounceShots, matchesPlayed, wins] = await Promise.all([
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
		})
	]);
	const losses = Math.max(0, matchesPlayed - wins);
	const accuracy = totalShots === 0 ? 0 : hits / totalShots;
	const counterShots = await prisma.shot.count({ where: { playerId, isCounter: true } });
	const counterHits = await prisma.shot.count({ where: { playerId, isCounter: true, hit: true } });
	const counterAccuracy = counterShots === 0 ? 0 : counterHits / counterShots;

	const data = { accuracy, matchesPlayed, wins, losses, bounceShots, counterAccuracy };
	await prisma.statistics.upsert({
		where: { playerId },
		update: data,
		create: { playerId, ...data }
	});
}

/** Recomputes the Statistics rows of several players (duplicates are ignored). */
export async function refreshStatistics(playerIds: number[]) {
	await Promise.all([...new Set(playerIds)].map((id) => upsertPlayerStatistics(id)));
}
