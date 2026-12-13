import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import prisma from '$lib/prisma';
import type { PlayerDetail, RecentEntry, SeriesTeam } from '$lib/types';
import { otherTeam } from '$lib/server/series';
import { seriesInclude, toSeriesSummary } from '$lib/server/seriesStore';

// GET /api/player/:id → PlayerDetail
// Wins, losses and accuracy count every game (series games included).
// `recentMatches` lists single matches and whole series, newest first:
// games of a series are not listed on their own.
export const GET: RequestHandler = async ({ params }) => {
	const playerId = Number(params.id);

	const player = await prisma.player.findUnique({
		where: { id: playerId },
		select: { id: true, name: true, elo: true }
	});

	if (!player) {
		return json({ error: 'Player not found' }, { status: 404 });
	}

	const [matches, series, shots] = await Promise.all([
		prisma.match.findMany({
			where: {
				status: 'FINISHED',
				OR: [{ teamAmineSide: { some: { playerId } } }, { teamRobinSide: { some: { playerId } } }]
			},
			orderBy: { createdAt: 'desc' },
			include: {
				teamAmineSide: { include: { player: true } },
				teamRobinSide: { include: { player: true } }
			}
		}),
		prisma.series.findMany({
			where: { status: 'FINISHED', players: { some: { playerId } } },
			include: seriesInclude
		}),
		prisma.shot.findMany({ where: { playerId }, select: { hit: true } })
	]);

	const accuracy =
		shots.length > 0 ? (shots.filter((shot) => shot.hit).length / shots.length) * 100 : 0;

	let wins = 0;
	let losses = 0;
	const entries: { date: string; entry: RecentEntry }[] = [];

	for (const match of matches) {
		const isOnTeamA = match.teamAmineSide.some((p) => p.playerId === playerId);
		const won = (isOnTeamA && match.winnerA) || (!isOnTeamA && match.winnerB);
		if (won) wins++;
		else losses++;
		if (match.seriesId !== null) continue; // shown through its series

		const createdAt = match.createdAt.toISOString();
		entries.push({
			date: createdAt,
			entry: {
				kind: 'match',
				id: match.id,
				createdAt,
				opponents: (isOnTeamA ? match.teamRobinSide : match.teamAmineSide).map((p) => p.player),
				won,
				eloVariation: isOnTeamA ? match.eloVariationTeamA : match.eloVariationTeamB
			}
		});
	}

	for (const row of series) {
		const summary = toSeriesSummary(row);
		const team = row.players.find((p) => p.playerId === playerId)!.team as SeriesTeam;
		const opponentTeam = otherTeam(team);
		const endedAt = summary.endedAt ?? summary.createdAt;
		entries.push({
			date: endedAt,
			entry: {
				kind: 'series',
				id: summary.id,
				endedAt,
				bestOf: summary.bestOf,
				score: {
					own: team === 1 ? summary.score.team1 : summary.score.team2,
					opponent: team === 1 ? summary.score.team2 : summary.score.team1
				},
				forfeit: summary.forfeit,
				opponents: opponentTeam === 1 ? summary.team1 : summary.team2,
				won: summary.winnerTeam === team,
				eloVariation: team === 1 ? summary.eloVariationTeam1 : summary.eloVariationTeam2
			}
		});
	}

	const recentMatches = entries
		.sort((a, b) => b.date.localeCompare(a.date))
		.map(({ entry }) => entry);
	const matchesPlayed = wins + losses;

	const response: PlayerDetail = {
		...player,
		matchesPlayed,
		wins,
		losses,
		recentMatches,
		winPercent: matchesPlayed > 0 ? (wins / matchesPlayed) * 100 : 0,
		accuracy
	};

	return json(response);
};
