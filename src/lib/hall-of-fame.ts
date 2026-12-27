// Hall of Fame tabs and cards (style guide §9.17): one description, rendered by HallOfFamePage.
import Activity from '@lucide/svelte/icons/activity';
import CalendarCheck from '@lucide/svelte/icons/calendar-check';
import CalendarX from '@lucide/svelte/icons/calendar-x';
import CircleOff from '@lucide/svelte/icons/circle-off';
import CloudRain from '@lucide/svelte/icons/cloud-rain';
import CornerRightDown from '@lucide/svelte/icons/corner-right-down';
import Dices from '@lucide/svelte/icons/dices';
import Flame from '@lucide/svelte/icons/flame';
import Gem from '@lucide/svelte/icons/gem';
import Handshake from '@lucide/svelte/icons/handshake';
import HeartCrack from '@lucide/svelte/icons/heart-crack';
import Hourglass from '@lucide/svelte/icons/hourglass';
import Skull from '@lucide/svelte/icons/skull';
import Sparkles from '@lucide/svelte/icons/sparkles';
import Swords from '@lucide/svelte/icons/swords';
import Target from '@lucide/svelte/icons/target';
import TrendingDown from '@lucide/svelte/icons/trending-down';
import TrendingUp from '@lucide/svelte/icons/trending-up';
import Trophy from '@lucide/svelte/icons/trophy';
import Undo from '@lucide/svelte/icons/undo';
import X from '@lucide/svelte/icons/x';
import Zap from '@lucide/svelte/icons/zap';
import type { HofRow } from '$lib/components/app/stats/HallOfFameCard.svelte';
import { MIN_GAMES_FOR_CAREER_STAT, MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY } from './constants';
import {
	formatDate,
	formatDecimal,
	formatElo,
	formatEvening,
	formatPercent,
	formatPercentInt,
	formatPeriod,
	formatSigned,
	plural
} from './format';
import type {
	HallOfFameData,
	HallOfFameDuoEntry,
	HallOfFameEloEntry,
	HallOfFameEveningEntry,
	HallOfFameMatchEntry,
	HallOfFameOpponentEntry,
	HallOfFamePlayerEntry,
	HallOfFamePlayerMatchEntry,
	HallOfFameStreakEntry
} from './types';

export type HofCard = {
	title: string;
	subtitle?: string;
	icon: typeof Trophy;
	rows: (data: HallOfFameData) => HofRow[];
};
export type HofTab = { value: string; label: string; cards: HofCard[] };

const careerMin = `Min. ${plural(MIN_GAMES_FOR_CAREER_STAT, 'partie')}`;
const duoMin = `${careerMin} ensemble`;
const faceMin = `${careerMin} face à face`;
const IN_ONE_GAME = 'En une partie';

const playerHref = (id: number): string => `/player/${id}`;
const recapHref = (id: number): string => `/match/${id}/recap`;
/** « contre » for 0 or 1, « contres » above */
const unit = (value: number, singular: string): string =>
	` ${singular}${Math.abs(value) > 1 ? 's' : ''}`;

type MatchValue = (value: number) => Pick<HofRow, 'value' | 'unit'>;

const counted =
	(singular: string): MatchValue =>
	(value) => ({ value: String(value), unit: unit(value, singular) });

const matchRow =
	(format: MatchValue, { winnersFirst = false } = {}) =>
	(e: HallOfFameMatchEntry): HofRow => {
		const sides = [e.teamA.join(' & '), e.teamB.join(' & ')];
		if (winnersFirst && !e.winnerA) sides.reverse();
		return {
			rank: e.rank,
			names: sides.join(' vs '),
			sub: formatDate(e.createdAt),
			...format(e.value),
			href: recapHref(e.matchId)
		};
	};

const playerMatchRow =
	(format: MatchValue) =>
	(e: HallOfFamePlayerMatchEntry): HofRow => ({
		rank: e.rank,
		names: e.playerName,
		sub: formatDate(e.createdAt),
		...format(e.value),
		href: recapHref(e.matchId)
	});

const playerRow =
	(format: MatchValue) =>
	(e: HallOfFamePlayerEntry): HofRow => ({
		rank: e.rank,
		names: e.playerName,
		...format(e.value),
		href: playerHref(e.playerId)
	});

const eloRow = (e: HallOfFameEloEntry): HofRow => ({
	rank: e.rank,
	names: e.playerName,
	sub: formatDate(e.date),
	value: formatElo(e.elo),
	unit: ' Elo',
	href: playerHref(e.playerId)
});

const streakRow =
	(singular: string) =>
	(e: HallOfFameStreakEntry): HofRow => ({
		rank: e.rank,
		names: e.playerName,
		sub: formatPeriod(e.from, e.to, e.ongoing),
		value: String(e.length),
		unit: unit(e.length, singular),
		href: playerHref(e.playerId)
	});

const eveningRow = (e: HallOfFameEveningEntry): HofRow => ({
	rank: e.rank,
	names: e.playerName,
	sub: `${formatEvening(new Date(`${e.evening}T12:00:00`))} · ${plural(e.matches, 'partie')}`,
	value: formatSigned(e.variation),
	unit: ' Elo',
	href: playerHref(e.playerId)
});

const duoRow = (e: HallOfFameDuoEntry): HofRow => ({
	rank: e.rank,
	names: `${e.player1Name} & ${e.player2Name}`,
	sub: `${plural(e.games, 'partie')} ensemble`,
	value: formatSigned(e.valuePct),
	unit: ' pts'
});

const opponentRow = (e: HallOfFameOpponentEntry): HofRow => ({
	rank: e.rank,
	names: `${e.playerName} face à ${e.opponentName}`,
	sub: plural(e.games, 'partie'),
	value: formatSigned(e.valuePct),
	unit: ' pts',
	href: playerHref(e.playerId)
});

const percent: MatchValue = (value) => ({ value: formatPercent(value) });

export const HALL_OF_FAME_TABS: readonly HofTab[] = [
	{
		value: 'parties',
		label: 'Parties',
		cards: [
			{
				title: 'Parties les plus longues',
				icon: Hourglass,
				rows: (d) => d.longestGames.map(matchRow(counted('tir')))
			},
			{
				title: 'Parties les plus courtes',
				icon: Zap,
				rows: (d) => d.shortestGames.map(matchRow(counted('tir')))
			},
			{
				title: 'Plus de contres dans une partie',
				icon: Swords,
				rows: (d) => d.mostCountersInGame.map(matchRow(counted('contre')))
			},
			{
				title: 'Plus grand choc Elo',
				icon: Activity,
				rows: (d) => d.biggestEloSwings.map(matchRow((v) => ({ value: `±${v}`, unit: ' Elo' })))
			},
			{
				title: 'Plus grosses surprises',
				subtitle: 'Chances de victoire avant la partie',
				icon: Dices,
				rows: (d) =>
					d.biggestUpsets.map(
						matchRow((v) => ({ value: formatPercentInt(v), unit: ' de chances' }), {
							winnersFirst: true
						})
					)
			}
		]
	},
	{
		value: 'exploits',
		label: 'Exploits',
		cards: [
			{
				title: 'Meilleure précision en une partie',
				subtitle: `Min. ${MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY} tirs dans la partie`,
				icon: Gem,
				rows: (d) => d.bestSingleGameAccuracy.map(playerMatchRow(percent))
			},
			{
				title: 'Plus de contres par un joueur',
				icon: Swords,
				rows: (d) => d.mostCountersScoredInGame.map(playerMatchRow(counted('contre')))
			},
			{
				title: "Plus de tirs réussis d'affilée",
				subtitle: IN_ONE_GAME,
				icon: Flame,
				rows: (d) => d.mostHitsInARow.map(playerMatchRow(counted('tir')))
			},
			{
				title: 'Plus belles remontées',
				subtitle: 'Verres de retard avant de gagner',
				icon: Undo,
				rows: (d) => d.biggestComebacks.map(matchRow(counted('verre'), { winnersFirst: true }))
			}
		]
	},
	{
		value: 'carriere',
		label: 'Carrière',
		cards: [
			{ title: 'Elo le plus haut', icon: TrendingUp, rows: (d) => d.highestElo.map(eloRow) },
			{
				title: 'Plus longues séries de victoires',
				icon: Trophy,
				rows: (d) => d.longestWinStreaks.map(streakRow('victoire'))
			},
			{
				title: 'Meilleures soirées',
				icon: CalendarCheck,
				rows: (d) => d.bestEvenings.map(eveningRow)
			},
			{
				title: 'Meilleure précision de contre',
				subtitle: `Carrière · ${careerMin}`,
				icon: Swords,
				rows: (d) => d.bestCounterAccuracy.map(playerRow(percent))
			},
			{
				title: 'Plus de rebonds par partie',
				subtitle: careerMin,
				icon: CornerRightDown,
				rows: (d) =>
					d.mostBouncesPerGame.map(
						playerRow((v) => ({ value: formatDecimal(v), unit: ' / partie' }))
					)
			}
		]
	},
	{
		value: 'duos',
		label: 'Duos',
		cards: [
			{
				title: 'Duo qui booste le winrate',
				subtitle: duoMin,
				icon: Handshake,
				rows: (d) => d.bestDuoWinRate.map(duoRow)
			},
			{
				title: 'Duo qui plombe le winrate',
				subtitle: duoMin,
				icon: HeartCrack,
				rows: (d) => d.worstDuoWinRate.map(duoRow)
			},
			{
				title: 'Duo qui booste la précision',
				subtitle: duoMin,
				icon: Sparkles,
				rows: (d) => d.bestDuoAccuracy.map(duoRow)
			},
			{
				title: 'Duo qui plombe la précision',
				subtitle: duoMin,
				icon: CircleOff,
				rows: (d) => d.worstDuoAccuracy.map(duoRow)
			}
		]
	},
	{
		value: 'face-a-face',
		label: 'Face-à-face',
		cards: [
			{
				title: 'Meilleur winrate contre un adversaire',
				subtitle: faceMin,
				icon: Swords,
				rows: (d) => d.bestOpponentWinRate.map(opponentRow)
			},
			{
				title: 'Plus grande bête noire',
				subtitle: faceMin,
				icon: Skull,
				rows: (d) => d.worstOpponentWinRate.map(opponentRow)
			},
			{
				title: 'Plus précis contre un adversaire',
				subtitle: faceMin,
				icon: Target,
				rows: (d) => d.bestOpponentAccuracy.map(opponentRow)
			},
			{
				title: 'Moins précis contre un adversaire',
				subtitle: faceMin,
				icon: CircleOff,
				rows: (d) => d.worstOpponentAccuracy.map(opponentRow)
			}
		]
	},
	{
		value: 'hall-of-shame',
		label: 'Hall of Shame',
		cards: [
			{
				title: 'Plus longues séries de défaites',
				icon: CloudRain,
				rows: (d) => d.longestLosingStreaks.map(streakRow('défaite'))
			},
			{
				title: "Plus de tirs ratés d'affilée",
				subtitle: IN_ONE_GAME,
				icon: X,
				rows: (d) => d.mostMissesInARow.map(playerMatchRow(counted('tir')))
			},
			{ title: 'Pires soirées', icon: CalendarX, rows: (d) => d.worstEvenings.map(eveningRow) },
			{ title: 'Elo le plus bas', icon: TrendingDown, rows: (d) => d.lowestElo.map(eloRow) }
		]
	}
];

const TAB_KEY = 'hall-of-fame-tab';

/** Last open tab of this browser session, else the first one. */
export function loadHofTab(): string {
	try {
		const saved = sessionStorage.getItem(TAB_KEY);
		if (HALL_OF_FAME_TABS.some((tab) => tab.value === saved)) return saved!;
	} catch {
		// Storage unavailable: start on the first tab
	}
	return HALL_OF_FAME_TABS[0].value;
}

export function saveHofTab(value: string): void {
	try {
		sessionStorage.setItem(TAB_KEY, value);
	} catch {
		// Storage unavailable: the tab just isn't remembered
	}
}
