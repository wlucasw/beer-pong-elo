import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { MatchFull } from '$lib/types';
import { loadSeries, seriesInfoForGame } from '$lib/server/seriesStore';

// GET /api/match/:id → MatchFull, with `series` set for a game of a series
export const GET: RequestHandler = async ({ params }) => {
	const match = await prisma.match.findUnique({
		where: { id: Number(params.id) },
		include: {
			teamAmineSide: { include: { player: true } },
			teamRobinSide: { include: { player: true } }
		}
	});
	if (!match) return json(null);

	const series =
		match.seriesId !== null && match.gameNumber !== null
			? await loadSeries(prisma, match.seriesId)
			: null;
	const data = {
		...match,
		series: series ? seriesInfoForGame(series, match.gameNumber!) : null
	};
	return json(data as unknown as MatchFull);
};
