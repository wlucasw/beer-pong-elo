import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { SeriesShot } from '$lib/types';
import { parseId } from '$lib/server/http';

// GET /api/series/:id/shots → every shot of every game, by game then createdAt
export const GET: RequestHandler = async ({ params }) => {
	const id = parseId(params.id);
	if (!id) return json({ error: 'Identifiant de série invalide.' }, { status: 400 });
	const exists = await prisma.series.count({ where: { id } });
	if (!exists) return json({ error: 'Série introuvable.' }, { status: 404 });

	const shots = await prisma.shot.findMany({
		where: { match: { seriesId: id } },
		include: {
			player: { select: { name: true } },
			match: { select: { gameNumber: true } }
		},
		orderBy: [{ match: { gameNumber: 'asc' } }, { createdAt: 'asc' }]
	});
	const data: SeriesShot[] = shots.map((shot) => ({
		playerId: shot.playerId,
		player: shot.player.name,
		cup: shot.cup,
		bounceCup: shot.bounceCup,
		hit: shot.hit,
		team: shot.team,
		round: shot.round,
		sequence: shot.sequence,
		isCounter: shot.isCounter,
		matchId: shot.matchId,
		gameNumber: shot.match.gameNumber ?? 0
	}));
	return json(data);
};
