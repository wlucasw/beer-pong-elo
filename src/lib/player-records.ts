// Tiles of the « Records » section of the player page.
import { STARTING_ELO } from './constants';
import { EMPTY, formatDate, formatElo, formatPeriod, plural } from './format';
import { entryHref } from './recent';
import type { EloRecord, PlayerRecordsData, SingleMatchRecord, StreakRecord } from './types';

export type RecordTile = {
	label: string;
	value: string;
	info: string;
	/** Date or period, under the value */
	sub?: string;
	/** Recap or series page of the record */
	href?: string;
};
type TileValue = Pick<RecordTile, 'value' | 'sub' | 'href'>;

/** A player who never went above (or below) the starting Elo has it as their record. */
function eloTile(record: EloRecord | null, hasPlayed: boolean): TileValue {
	if (!record) return { value: hasPlayed ? formatElo(STARTING_ELO) : EMPTY };
	return {
		value: formatElo(record.elo),
		sub: formatDate(record.date),
		href: entryHref(record.source)
	};
}

function streakTile(record: StreakRecord | null): TileValue {
	if (!record) return { value: EMPTY };
	return {
		value: String(record.length),
		sub: formatPeriod(record.from, record.to, record.ongoing)
	};
}

function matchTile(
	record: SingleMatchRecord | null,
	format: (value: number) => string = String
): TileValue {
	if (!record) return { value: EMPTY };
	return {
		value: format(record.value),
		sub: formatDate(record.date),
		href: entryHref({ kind: 'match', id: record.matchId })
	};
}

export function playerRecordTiles(records: PlayerRecordsData, hasPlayed: boolean): RecordTile[] {
	return [
		{
			label: 'Elo le plus haut',
			info: 'Ton Elo le plus élevé après une partie ou une série. Tout le monde commence à 1 000.',
			...eloTile(records.highestElo, hasPlayed)
		},
		{
			label: 'Elo le plus bas',
			info: 'Ton Elo le plus faible après une partie ou une série. Tout le monde commence à 1 000.',
			...eloTile(records.lowestElo, hasPlayed)
		},
		{
			label: 'Série de victoires',
			info: "Tes victoires consécutives, d'une soirée à l'autre. Au moins 2.",
			...streakTile(records.longestWinStreak)
		},
		{
			label: 'Série de défaites',
			info: "Tes défaites consécutives, d'une soirée à l'autre. Au moins 2.",
			...streakTile(records.longestLosingStreak)
		},
		{
			label: "Tirs réussis d'affilée",
			info: 'Tes tirs réussis à la suite dans une même partie, contres inclus. Un rebond compte pour un tir.',
			...matchTile(records.mostHitsInARow)
		},
		{
			label: "Tirs ratés d'affilée",
			info: 'Tes tirs ratés à la suite dans une même partie, contres inclus.',
			...matchTile(records.mostMissesInARow)
		},
		{
			label: 'Plus belle remontée',
			info: 'Plus gros retard en verres dans une partie que tu as gagnée.',
			...matchTile(records.biggestComeback, (cups) => plural(cups, 'verre'))
		}
	];
}
