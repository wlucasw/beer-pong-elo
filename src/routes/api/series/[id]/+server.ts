import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { parseId } from '$lib/server/http';
import { loadSeries, toSeriesFull } from '$lib/server/seriesStore';

// GET /api/series/:id → SeriesFull
export const GET: RequestHandler = async ({ params }) => {
	const id = parseId(params.id);
	if (!id) return json({ error: 'Identifiant de série invalide.' }, { status: 400 });
	const series = await loadSeries(prisma, id);
	if (!series) return json({ error: 'Série introuvable.' }, { status: 404 });
	return json(toSeriesFull(series));
};
