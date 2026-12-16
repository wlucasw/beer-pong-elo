import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Deletes every ONGOING single match and every ONGOING series with all its games
// (whatever their status), their shots, side rows and SeriesPlayer rows.
// Foreign keys are ON DELETE RESTRICT, so children go first.
async function main() {
	console.log('Deleting ongoing matches and series, with their related entries...');

	const [ongoingMatches, ongoingSeries] = await Promise.all([
		prisma.match.findMany({ where: { status: 'ONGOING', seriesId: null }, select: { id: true } }),
		prisma.series.findMany({
			where: { status: 'ONGOING' },
			select: { id: true, games: { select: { id: true } } }
		})
	]);

	const seriesIds = ongoingSeries.map((s) => s.id);
	const matchIds = [
		...ongoingMatches.map((m) => m.id),
		...ongoingSeries.flatMap((s) => s.games.map((g) => g.id))
	];

	if (matchIds.length === 0 && seriesIds.length === 0) {
		console.log('No ongoing matches or series found. Nothing to delete.');
		return;
	}
	console.log(`Ongoing single matches: [${ongoingMatches.map((m) => m.id).join(', ')}]`);
	console.log(`Ongoing series: [${seriesIds.join(', ')}] (${matchIds.length} matches in total)`);

	const [shots, teamA, teamB, matches, seriesPlayers, series] = await prisma.$transaction([
		prisma.shot.deleteMany({ where: { matchId: { in: matchIds } } }),
		prisma.matchTeamA.deleteMany({ where: { matchId: { in: matchIds } } }),
		prisma.matchTeamB.deleteMany({ where: { matchId: { in: matchIds } } }),
		prisma.match.deleteMany({ where: { id: { in: matchIds } } }),
		prisma.seriesPlayer.deleteMany({ where: { seriesId: { in: seriesIds } } }),
		prisma.series.deleteMany({ where: { id: { in: seriesIds } } })
	]);
	console.log(
		`Deleted ${shots.count} shots, ${teamA.count} + ${teamB.count} side rows, ${matches.count} matches, ` +
			`${seriesPlayers.count} series player rows, ${series.count} series.`
	);
	console.log('Cleanup complete.');
}

main()
	.catch((e) => {
		console.error('Error deleting ongoing matches:', e);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
