import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const { matchId, playerId, cups, team, sequence, round, isCounter } = await request.json();

		if (!matchId || !playerId || !cups || cups.length !== 2) {
			return json({ error: 'Two cups required for bounce' }, { status: 400 });
		}

		await prisma.shot.create({
			data: {
				matchId,
				playerId,
				hit: true,
				cup: cups[0],
				bounceCup: cups[1],
				team,
				sequence,
				// Same round/counter fields as a normal shot; older clients that don't send them
				// keep the schema defaults (round -1, not a counter)
				round: Number.isInteger(round) ? round : undefined,
				isCounter: typeof isCounter === 'boolean' ? isCounter : undefined
			}
		});

		return json({ success: true });
	} catch (err) {
		console.error(err);
		return json({ error: 'Server error' }, { status: 500 });
	}
};
