import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { ApiError, errorResponse, parseId } from '$lib/server/http';
import { deleteEmptyGame, loadSeries, lockSeries } from '$lib/server/seriesStore';
import { refreshStatistics } from '$lib/server/statistics';

// POST /api/series/:id/reopen → { matchId } of the reopened game (§3.7)
// Puts the last finished game back in progress, to fix a wrong winner while the
// series is undecided. A next game with no shots is deleted; one with shots blocks it.
export const POST: RequestHandler = async ({ params }) => {
	try {
		const id = parseId(params.id);
		if (!id) throw new ApiError(400, 'Identifiant de série invalide.');

		const { matchId, playerIds } = await prisma.$transaction(async (tx) => {
			await lockSeries(tx, id);
			const series = (await loadSeries(tx, id))!;
			if (series.status !== 'ONGOING') {
				throw new ApiError(409, 'Une série terminée ne peut pas être rouverte.');
			}
			const last = series.games.filter((g) => g.status === 'FINISHED').at(-1);
			if (!last) throw new ApiError(409, 'Aucune partie terminée à rouvrir.');

			const later = series.games.filter((g) => (g.gameNumber ?? 0) > (last.gameNumber ?? 0));
			if (later.length) {
				const shots = await tx.shot.count({ where: { matchId: { in: later.map((g) => g.id) } } });
				if (shots > 0) throw new ApiError(409, 'La partie suivante a déjà commencé.');
				for (const game of later) await deleteEmptyGame(tx, game.id);
			}

			const { count } = await tx.match.updateMany({
				where: { id: last.id, status: 'FINISHED' },
				data: {
					status: 'ONGOING',
					winnerA: false,
					winnerB: false,
					teamARemainingCups: null,
					teamBRemainingCups: null
				}
			});
			if (count === 0) throw new ApiError(409, 'La partie a déjà été rouverte.');
			return { matchId: last.id, playerIds: series.players.map((p) => p.playerId) };
		});

		await refreshStatistics(playerIds);
		return json({ matchId });
	} catch (err) {
		return errorResponse(err);
	}
};
