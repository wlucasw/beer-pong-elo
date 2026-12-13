import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { SeriesTeam } from '$lib/types';
import { ApiError, errorResponse, parseId } from '$lib/server/http';
import {
	deleteEmptyGame,
	finishSeries,
	loadSeries,
	lockSeries,
	toSeriesSummary
} from '$lib/server/seriesStore';
import { refreshStatistics } from '$lib/server/statistics';

// POST /api/series/:id/forfeit { forfeitingTeam: 1 | 2 } → { series } (§3.8)
// The other team wins the series; Elo is applied with a margin of 1.
// A game in progress is deleted if it has no shots, otherwise marked ABANDONED.
export const POST: RequestHandler = async ({ params, request }) => {
	try {
		const id = parseId(params.id);
		if (!id) throw new ApiError(400, 'Identifiant de série invalide.');
		const body = await request.json().catch(() => null);
		const forfeitingTeam = body?.forfeitingTeam;
		if (forfeitingTeam !== 1 && forfeitingTeam !== 2) {
			throw new ApiError(400, "L'équipe qui abandonne doit être 1 ou 2.");
		}

		const playerIds = await prisma.$transaction(async (tx) => {
			await lockSeries(tx, id);
			const series = (await loadSeries(tx, id))!;
			if (series.status !== 'ONGOING') throw new ApiError(409, 'La série est déjà terminée.');

			for (const game of series.games.filter((g) => g.status === 'ONGOING')) {
				const shots = await tx.shot.count({ where: { matchId: game.id } });
				if (shots === 0) await deleteEmptyGame(tx, game.id);
				else await tx.match.update({ where: { id: game.id }, data: { status: 'ABANDONED' } });
			}
			await finishSeries(tx, id, { forfeitedBy: forfeitingTeam as SeriesTeam });
			return series.players.map((p) => p.playerId);
		});

		await refreshStatistics(playerIds);
		const series = await loadSeries(prisma, id);
		return json({ series: toSeriesSummary(series!) });
	} catch (err) {
		return errorResponse(err);
	}
};
