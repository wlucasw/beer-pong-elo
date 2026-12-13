import { ApiError } from './http';

/**
 * Player ids of the two sides of a new match or series, as sent by the setup page
 * (`string[]` of ids). Throws 400 for an empty side, a bad id or a player on both sides.
 */
export function parseTeams(teamA: unknown, teamB: unknown): { teamA: number[]; teamB: number[] } {
	const parse = (value: unknown): number[] => {
		if (!Array.isArray(value) || value.length === 0) {
			throw new ApiError(400, 'Chaque côté doit avoir au moins un joueur.');
		}
		const ids = value.map((v) => Number(v));
		if (!ids.every((id) => Number.isInteger(id) && id > 0)) {
			throw new ApiError(400, 'Identifiant de joueur invalide.');
		}
		return [...new Set(ids)];
	};
	const a = parse(teamA);
	const b = parse(teamB);
	if (a.some((id) => b.includes(id))) {
		throw new ApiError(400, 'Un joueur ne peut pas être des deux côtés.');
	}
	return { teamA: a, teamB: b };
}

/** Balls per round: an integer ≥ 1. */
export function parseBalls(value: unknown): number {
	const balls = Number(value);
	if (!Number.isInteger(balls) || balls < 1) {
		throw new ApiError(400, 'Le nombre de balles doit être un entier supérieur ou égal à 1.');
	}
	return balls;
}
