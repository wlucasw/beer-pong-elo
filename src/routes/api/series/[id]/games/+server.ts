import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { ApiError, errorResponse, parseId } from '$lib/server/http';
import { createGame, loadSeries, lockSeries, rosters } from '$lib/server/seriesStore';
import { parseBalls } from '$lib/server/validation';

// POST /api/series/:id/games { numberOfShotByMatch } → 201 { matchId }
// The next game, with the sides swapped (§3.6). At most one game is ongoing.
export const POST: RequestHandler = async ({ params, request }) => {
	try {
		const id = parseId(params.id);
		if (!id) throw new ApiError(400, 'Identifiant de série invalide.');
		const body = await request.json().catch(() => null);
		const numberOfShotByMatch = parseBalls(body?.numberOfShotByMatch);

		const matchId = await prisma.$transaction(async (tx) => {
			await lockSeries(tx, id);
			const series = (await loadSeries(tx, id))!;
			if (series.status !== 'ONGOING') throw new ApiError(409, 'La série est terminée.');
			if (series.games.some((g) => g.status === 'ONGOING')) {
				throw new ApiError(409, 'Une partie de la série est déjà en cours.');
			}
			const nextNumber = Math.max(0, ...series.games.map((g) => g.gameNumber ?? 0)) + 1;
			const game = await createGame(
				tx,
				{ id, rosters: rosters(series) },
				nextNumber,
				numberOfShotByMatch
			);
			return game.id;
		});
		return json({ matchId }, { status: 201 });
	} catch (err) {
		return errorResponse(err);
	}
};
