import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { ApiError, errorResponse } from '$lib/server/http';
import { isBestOf } from '$lib/server/series';
import {
	createGame,
	loadSeries,
	seriesInclude,
	toSeriesFull,
	toSeriesSummary
} from '$lib/server/seriesStore';
import { parseBalls, parseTeams } from '$lib/server/validation';

// GET /api/series?status=ONGOING|FINISHED → SeriesFull[], newest first
export const GET: RequestHandler = async ({ url }) => {
	const status = url.searchParams.get('status');
	if (status !== null && status !== 'ONGOING' && status !== 'FINISHED') {
		return json({ error: 'Statut invalide (ONGOING ou FINISHED).' }, { status: 400 });
	}
	const series = await prisma.series.findMany({
		where: status ? { status } : undefined,
		orderBy: { createdAt: 'desc' },
		include: seriesInclude
	});
	return json(series.map(toSeriesFull));
};

// POST /api/series { teamAmine, teamRobin, bestOf, numberOfShotByMatch }
// → 201 { series, matchId }: the series and its game 1 (team 1 = teamAmine, on side A)
export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json().catch(() => null);
		if (!body) throw new ApiError(400, 'Requête invalide.');
		const { teamA, teamB } = parseTeams(body.teamAmine, body.teamRobin);
		if (!isBestOf(body.bestOf)) {
			throw new ApiError(400, 'Le format doit être BO3, BO5, BO7, BO9 ou BO11.');
		}
		const numberOfShotByMatch = parseBalls(body.numberOfShotByMatch);

		const known = await prisma.player.count({ where: { id: { in: [...teamA, ...teamB] } } });
		if (known !== teamA.length + teamB.length) throw new ApiError(400, 'Joueur introuvable.');

		const { seriesId, matchId } = await prisma.$transaction(async (tx) => {
			const series = await tx.series.create({
				data: {
					bestOf: body.bestOf,
					players: {
						create: [
							...teamA.map((playerId) => ({ playerId, team: 1 })),
							...teamB.map((playerId) => ({ playerId, team: 2 }))
						]
					}
				},
				select: { id: true }
			});
			const game = await createGame(
				tx,
				{ id: series.id, rosters: { 1: teamA, 2: teamB } },
				1,
				numberOfShotByMatch
			);
			return { seriesId: series.id, matchId: game.id };
		});

		const series = await loadSeries(prisma, seriesId);
		return json({ series: toSeriesSummary(series!), matchId }, { status: 201 });
	} catch (err) {
		return errorResponse(err);
	}
};
