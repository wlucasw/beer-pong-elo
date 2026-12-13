import { REGULAR_PLAYERS } from '$lib/constants';

export type WhitelistState = {
	players: string[];
};

const defaultWhitelist: string[] = [...REGULAR_PLAYERS];

let state: WhitelistState = {
	players: [...defaultWhitelist]
};

export function getWhitelistedPlayers(): string[] {
	return state.players;
}

export function setWhitelistedPlayers(nextPlayers: string[]): void {
	state = { players: [...nextPlayers] };
}
