import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { loadPlayerRecords } from '$lib/server/records';

// GET /api/player/:id/records → PlayerRecordsData
export const GET: RequestHandler = async ({ params }) => {
	const playerId = Number(params.id);
	if (!Number.isInteger(playerId)) {
		return json({ error: 'Invalid player id' }, { status: 400 });
	}
	return json(await loadPlayerRecords(playerId));
};
