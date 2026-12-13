import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { MatchFull } from '$lib/types';
import { seriesInclude, toSeriesSummary } from '$lib/server/seriesStore';

// GET /api/ongoing → { matches, series }: what the home « Reprendre » button lists.
// Single matches in progress, and series in progress (whether or not a game is ongoing).
export const GET: RequestHandler = async () => {
	const [matches, series] = await Promise.all([
		prisma.match.findMany({
			where: { status: 'ONGOING', seriesId: null },
			orderBy: { createdAt: 'desc' },
			include: {
				teamAmineSide: { include: { player: true } },
				teamRobinSide: { include: { player: true } }
			}
		}),
		prisma.series.findMany({
			where: { status: 'ONGOING' },
			orderBy: { createdAt: 'desc' },
			include: seriesInclude
		})
	]);
	return json({
		matches: matches as unknown as MatchFull[],
		series: series.map(toSeriesSummary)
	});
};
