# Hall of Fame tabs, new records, and records on the player page

Spec for Claude Code. Scope: the `/hall-of-fame` page and `GET /api/halloffame`, plus a « Records » section on `/player/:id` with its own endpoint. No database change.

Read these before you start: `src/routes/api/halloffame/+server.ts`, `HallOfFamePage.svelte`, `HallOfFameCard.svelte`, `PlayerPage.svelte`, `StatTile.svelte`, `HallOfFameData` in `src/lib/types.ts`, `src/lib/format.ts` and `src/lib/evening.ts`. This spec was written from the documentation, not from the code.

## 1. Decisions

- The cards are split into **6 tabs**.
- **10 new records** are added; the 16 existing cards all stay.
- « Best » and « worst » cards stay separate, in their current categories.
- All-time only: no period filter.
- Each card stays a top 3.
- The player page shows the same records for one player (§6), with the same rules.

## 2. Tabs and cards

**New** marks a card to create. Keep the titles and units of the existing cards. Show cards in this order.

### « Parties »

| Card | Data key | Value |
| --- | --- | --- |
| Parties les plus longues | `longestGames` | |
| Parties les plus courtes | `shortestGames` | |
| Plus de contres dans une partie | `mostCountersInGame` | |
| Plus grand choc Elo | `biggestEloSwings` | |
| **New:** Plus grosses surprises | `biggestUpsets` | `8 %` « de chances », subtitle « Chances de victoire avant la partie » |

### « Exploits »

| Card | Data key | Value |
| --- | --- | --- |
| Meilleure précision en une partie | `bestSingleGameAccuracy` | |
| Contres réussis en une partie | `mostCountersScoredInGame` | |
| **New:** Plus de tirs réussis d'affilée | `mostHitsInARow` | `9 tirs`, subtitle « En une partie » |
| **New:** Plus belles remontées | `biggestComebacks` | `6 verres`, subtitle « Verres de retard avant de gagner » |

### « Carrière »

| Card | Data key | Value |
| --- | --- | --- |
| **New:** Elo le plus haut | `highestElo` | `1 312 Elo` |
| **New:** Plus longues séries de victoires | `longestWinStreaks` | `9 victoires` |
| **New:** Meilleures soirées | `bestEvenings` | `+214 Elo` |
| Meilleure précision de contre | `bestCounterAccuracy` | |
| Plus de rebonds par partie | `mostBouncesPerGame` | |

### « Duos »

The four existing cards: best / worst winrate, best / worst accuracy.

### « Face-à-face »

The four existing cards: best / worst winrate and accuracy against an opponent.

### « Hall of Shame »

| Card | Data key | Value |
| --- | --- | --- |
| **New:** Plus longues séries de défaites | `longestLosingStreaks` | `8 défaites` |
| **New:** Plus de tirs ratés d'affilée | `mostMissesInARow` | `14 tirs`, subtitle « En une partie » |
| **New:** Pires soirées | `worstEvenings` | `−198 Elo` |
| **New:** Elo le plus bas | `lowestElo` | `792 Elo` |

## 3. Rules for the new records

Only `FINISHED` matches count. The oldest record wins a tie.

| Record | Rule | Rows |
| --- | --- | --- |
| Highest / lowest Elo | Ratings replayed from 1000 with the stored variations. Only peaks above 1000, and lows below 1000. | One per player |
| Winning / losing streak | Consecutive matches of the player, across evenings. At least 2. | One per player: their longest |
| Best / worst evening | Sum of the player's Elo variations over an evening (noon to noon) | One per player and evening |
| Upset | Lowest win chance of the winning side before the match, from the average ratings and the formula in `elo.md` §3. Under 50 % only. | One per match |
| Comeback | Most cups the winner was behind at any moment. The winner's 10 cups must be in the shots, so partly recorded matches don't count. | One per match |
| Hits / misses in a row | The player's own shots in one match, counters included. A bounce is one hit. | One per player and match |

A match without a stored variation counts as 0 for the Elo and evenings, and is ignored for upsets.

## 4. Backend

### 4.1 `src/lib/server/hallOfFameRecords.ts` (new)

Pure functions, so there is no Prisma import. This code has been run against test cases and in three server time zones.

```ts
/** Hall of Fame records that need the matches replayed in order. Pure: no database access. */

export type RecordShot = {
	id: number;
	createdAt: Date;
	playerId: number;
	team: string;
	sequence: number;
	hit: boolean;
	bounceCup: number | null;
};

export type RecordMatch = {
	id: number;
	createdAt: Date;
	winnerA: boolean;
	eloVariationTeamA: number | null;
	eloVariationTeamB: number | null;
	teamA: number[];
	teamB: number[];
	shots: RecordShot[];
};

export type PlayerEloRecord = { playerId: number; matchId: number; date: Date; elo: number };
export type StreakRecord = {
	playerId: number;
	length: number;
	from: Date;
	to: Date;
	/** The player's latest match is part of the streak. */
	ongoing: boolean;
};
export type EveningRecord = {
	playerId: number;
	/** Day the evening starts, `YYYY-MM-DD`. */
	evening: string;
	variation: number;
	matches: number;
};
/** `value`: win chance before the match (0..1) for upsets, cups behind for comebacks. */
export type MatchRecord = { matchId: number; value: number };
export type ShotStreakRecord = { matchId: number; playerId: number; length: number };

export type ReplayRecords = {
	highestElo: PlayerEloRecord[];
	longestWinStreaks: StreakRecord[];
	bestEvenings: EveningRecord[];
	biggestUpsets: MatchRecord[];
	biggestComebacks: MatchRecord[];
	mostHitsInARow: ShotStreakRecord[];
	longestLosingStreaks: StreakRecord[];
	mostMissesInARow: ShotStreakRecord[];
	worstEvenings: EveningRecord[];
	lowestElo: PlayerEloRecord[];
};

const STARTING_ELO = 1000;
const CUPS = 10;

const parisParts = new Intl.DateTimeFormat('en-US', {
	timeZone: 'Europe/Paris',
	year: 'numeric',
	month: 'numeric',
	day: 'numeric',
	hour: 'numeric',
	hourCycle: 'h23'
});

/** Same noon-to-noon rule as `eveningStart()`, but in Paris time whatever the server's time zone. */
export function parisEvening(date: Date): string {
	const parts = Object.fromEntries(
		parisParts.formatToParts(date).map((p) => [p.type, Number(p.value)])
	);
	const day = parts.hour < 12 ? parts.day - 1 : parts.day;
	return new Date(Date.UTC(parts.year, parts.month - 1, day)).toISOString().slice(0, 10);
}

/** Sorting is stable, so the oldest record wins a tie. */
function top<T>(rows: T[], score: (row: T) => number, limit: number): T[] {
	return [...rows].sort((a, b) => score(b) - score(a)).slice(0, limit);
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Most cups the winner was behind at any moment, or null if the shots don't tell the whole match. */
function comeback(match: RecordMatch): number | null {
	const winner = match.winnerA ? 'A' : 'B';
	const shots = [...match.shots].sort((a, b) => +a.createdAt - +b.createdAt || a.id - b.id);
	let own = 0;
	let other = 0;
	let deficit = 0;
	for (const shot of shots) {
		if (!shot.hit) continue;
		const cups = shot.bounceCup === null ? 1 : 2;
		if (shot.team === winner) own = Math.min(CUPS, own + cups);
		else other = Math.min(CUPS, other + cups);
		deficit = Math.max(deficit, other - own);
	}
	return own === CUPS ? deficit : null;
}

/** Longest run of hits (or misses) of each player in the match, over the player's own shots. */
function shotStreaks(match: RecordMatch, hit: boolean): ShotStreakRecord[] {
	const current = new Map<number, number>();
	const best = new Map<number, number>();
	for (const shot of [...match.shots].sort((a, b) => a.sequence - b.sequence || a.id - b.id)) {
		const length = shot.hit === hit ? (current.get(shot.playerId) ?? 0) + 1 : 0;
		current.set(shot.playerId, length);
		best.set(shot.playerId, Math.max(best.get(shot.playerId) ?? 0, length));
	}
	return [...best]
		.filter(([, length]) => length > 0)
		.map(([playerId, length]) => ({ matchId: match.id, playerId, length }));
}

type Streak = { won: boolean; length: number; from: Date; to: Date };

/** `matches`: every FINISHED match, in any order. */
export function computeReplayRecords(matches: RecordMatch[], limit = 3): ReplayRecords {
	const sorted = [...matches].sort((a, b) => +a.createdAt - +b.createdAt || a.id - b.id);

	const elo = new Map<number, number>();
	const highest = new Map<number, PlayerEloRecord>();
	const lowest = new Map<number, PlayerEloRecord>();
	const streaks = new Map<number, Streak[]>();
	const evenings = new Map<string, EveningRecord>();
	const upsets: MatchRecord[] = [];
	const comebacks: MatchRecord[] = [];

	const eloOf = (playerId: number) => elo.get(playerId) ?? STARTING_ELO;

	for (const match of sorted) {
		const hasElo = match.eloVariationTeamA !== null && match.eloVariationTeamB !== null;

		if (hasElo && match.teamA.length > 0 && match.teamB.length > 0) {
			const eloA = average(match.teamA.map(eloOf));
			const eloB = average(match.teamB.map(eloOf));
			const gap = match.winnerA ? eloB - eloA : eloA - eloB;
			const chance = 1 / (1 + 10 ** (gap / 400));
			if (chance < 0.5) upsets.push({ matchId: match.id, value: chance });
		}

		const deficit = comeback(match);
		if (deficit) comebacks.push({ matchId: match.id, value: deficit });

		const evening = parisEvening(match.createdAt);
		const sides = [
			{ players: match.teamA, won: match.winnerA, variation: match.eloVariationTeamA ?? 0 },
			{ players: match.teamB, won: !match.winnerA, variation: match.eloVariationTeamB ?? 0 }
		];
		for (const { players, won, variation } of sides) {
			for (const playerId of players) {
				const value = eloOf(playerId) + variation;
				elo.set(playerId, value);
				const point = { playerId, matchId: match.id, date: match.createdAt, elo: value };
				if (value > (highest.get(playerId)?.elo ?? STARTING_ELO)) highest.set(playerId, point);
				if (value < (lowest.get(playerId)?.elo ?? STARTING_ELO)) lowest.set(playerId, point);

				const key = `${playerId}|${evening}`;
				const total = evenings.get(key) ?? { playerId, evening, variation: 0, matches: 0 };
				total.variation += variation;
				total.matches += 1;
				evenings.set(key, total);

				const list = streaks.get(playerId) ?? [];
				const last = list.at(-1);
				if (last?.won === won) {
					last.length += 1;
					last.to = match.createdAt;
				} else {
					list.push({ won, length: 1, from: match.createdAt, to: match.createdAt });
				}
				streaks.set(playerId, list);
			}
		}
	}

	/** Best streak of each player: one row per player. A single match isn't a streak. */
	const topStreaks = (won: boolean): StreakRecord[] => {
		const rows = [...streaks].flatMap(([playerId, list]) => {
			const best = top(
				list.filter((s) => s.won === won && s.length > 1),
				(s) => s.length,
				1
			)[0];
			if (!best) return [];
			const { length, from, to } = best;
			return [{ playerId, length, from, to, ongoing: best === list.at(-1) }];
		});
		rows.sort((a, b) => +a.to - +b.to);
		return top(rows, (s) => s.length, limit);
	};

	const eveningRows = [...evenings.values()];
	const chronological = (rows: Map<number, PlayerEloRecord>) =>
		[...rows.values()].sort((a, b) => +a.date - +b.date);

	return {
		highestElo: top(chronological(highest), (r) => r.elo, limit),
		longestWinStreaks: topStreaks(true),
		bestEvenings: top(
			eveningRows.filter((e) => e.variation > 0),
			(e) => e.variation,
			limit
		),
		biggestUpsets: top(upsets, (u) => -u.value, limit),
		biggestComebacks: top(comebacks, (c) => c.value, limit),
		mostHitsInARow: top(
			sorted.flatMap((m) => shotStreaks(m, true)),
			(s) => s.length,
			limit
		),
		longestLosingStreaks: topStreaks(false),
		mostMissesInARow: top(
			sorted.flatMap((m) => shotStreaks(m, false)),
			(s) => s.length,
			limit
		),
		worstEvenings: top(
			eveningRows.filter((e) => e.variation < 0),
			(e) => -e.variation,
			limit
		),
		lowestElo: top(chronological(lowest), (r) => -r.elo, limit)
	};
}

export type PlayerRecords = {
	/** Null if the player never went above (highest) or below (lowest) the starting Elo. */
	highestElo: PlayerEloRecord | null;
	lowestElo: PlayerEloRecord | null;
	longestWinStreak: StreakRecord | null;
	longestLosingStreak: StreakRecord | null;
	mostHitsInARow: ShotStreakRecord | null;
	mostMissesInARow: ShotStreakRecord | null;
	/** Only matches the player won. */
	biggestComeback: MatchRecord | null;
};

/** `matches`: every FINISHED match of this player. Same rules as the Hall of Fame. */
export function computePlayerRecords(matches: RecordMatch[], playerId: number): PlayerRecords {
	const all = computeReplayRecords(matches, Infinity);
	const own = <T extends { playerId: number }>(rows: T[]): T | null =>
		rows.find((row) => row.playerId === playerId) ?? null;
	const won = new Set(
		matches.filter((m) => (m.winnerA ? m.teamA : m.teamB).includes(playerId)).map((m) => m.id)
	);
	return {
		highestElo: own(all.highestElo),
		lowestElo: own(all.lowestElo),
		longestWinStreak: own(all.longestWinStreaks),
		longestLosingStreak: own(all.longestLosingStreaks),
		mostHitsInARow: own(all.mostHitsInARow),
		mostMissesInARow: own(all.mostMissesInARow),
		biggestComeback: all.biggestComebacks.find((c) => won.has(c.matchId)) ?? null
	};
}
```

`parisEvening` exists because the server may run in UTC, where `eveningStart()` from `src/lib/evening.ts` would cut the evening one or two hours late. Leave `eveningStart()` as it is for the browser.

### 4.2 `src/routes/api/halloffame/+server.ts`

1. Add one `prisma.match.findMany` to the existing parallel queries, with `where: { status: 'FINISHED' }` and a `select` limited to the fields of `RecordMatch`. For the sides, select `playerId` and the player's `name`.
2. Map the result to `RecordMatch[]` and call `computeReplayRecords`.
3. Turn ids into names, then add the 10 lists to the response. Leave the 16 existing lists unchanged.

### 4.3 `src/lib/types.ts`

Add the 10 keys to `HallOfFameData`. Reuse the existing row types where they fit. Each row needs:

| Records | Fields |
| --- | --- |
| `highestElo`, `lowestElo` | player id and name, match id, date, `elo` |
| `longestWinStreaks`, `longestLosingStreaks` | player id and name, `length`, `from`, `to`, `ongoing` |
| `bestEvenings`, `worstEvenings` | player id and name, `evening` (`YYYY-MM-DD`), `variation`, `matches` |
| `biggestUpsets` | match id, date, winners' names, losers' names, `chancePct` (0–100) |
| `biggestComebacks` | match id, date, winners' names, losers' names, `cups` |
| `mostHitsInARow`, `mostMissesInARow` | player id and name, match id, date, `length` |

### 4.4 `src/routes/api/player/[id]/records/+server.ts` (new)

`GET /api/player/:id/records`:

1. `400` for a bad id, like the other player endpoints.
2. Load the player's `FINISHED` matches (on either side) with the same `select` as §4.2. Share the query's `select` and the mapping to `RecordMatch` between the two endpoints, in `src/lib/server/`. The player's own matches are enough: the variations are stored per match.
3. Return `computePlayerRecords(matches, id)`. Add the response type to `src/lib/types.ts`: the shape of `PlayerRecords`, with dates as strings. For the shot streaks and the comeback, add the match date.

## 5. Hall of Fame page

### Tabs

- Use the shadcn `Tabs` in `components/ui/tabs`, under the page title. Active tab: amber text and a 2px amber underline. Height at least 44px.
- **Phone:** the tab bar scrolls sideways on one line, with a fade on the right edge (`stats/HScroll` if it fits). The active tab scrolls into view. The page itself never scrolls sideways.
- « Parties » is open by default. Remember the open tab in `sessionStorage` (inside `try/catch`), so coming back from a recap returns to the same tab.
- One request loads everything, as today. Changing tab doesn't fetch.
- Skeletons and `LoadError` stay as they are. The tab bar is visible while loading.
- Describe the tabs and cards in one array (tab → cards → title, icon, subtitle, rows) and loop over it, rather than writing 26 cards by hand.

### Rows (`HallOfFameCard`)

| Records | Main line | Second line | Click |
| --- | --- | --- | --- |
| Highest / lowest Elo | Player | Date | Player page |
| Streaks | Player | « du 14/03/2026 au 11/04/2026 », or « depuis le 12/12/2026 · en cours » | Player page |
| Evenings | Player | « Soirée du 11 au 12 avr. 2026 · 6 parties » | Player page |
| Upsets, comebacks | Winners « vs » losers, winners first | Date | Recap |
| Hits / misses in a row | Player | Date | Recap |

- For `formatEvening`, build the date with `` new Date(`${evening}T12:00:00`) ``.
- Values stay neutral, in Hall of Shame too. Elo changes keep their sign (`+214`, `−198`).
- A card with no rows shows « Pas encore de record » in muted text.

### Icons (lucide)

| Card | Icon |
| --- | --- |
| Surprises | `dices` |
| Tirs réussis d'affilée | `flame` |
| Remontées | `undo` |
| Elo le plus haut / le plus bas | `trending-up` / `trending-down` |
| Séries de victoires / de défaites | `trophy` / `cloud-rain` |
| Meilleures / pires soirées | `calendar-check` / `calendar-x` |
| Tirs ratés d'affilée | `x` |

### Small fixes on existing cards

These differ from `STYLE_GUIDE.md` in the current page:

- « Plus de rebonds par partie » shows `0,2`: per-game rates have 2 decimals, so `0,20` (§5).
- The same card has no threshold subtitle: add « Min. 5 parties » (§9.17).
- Counter cards use `swords`, and bounce cards `corner-right-down` (§8).

## 6. Player page: « Records » section

A `CollapsibleSection` titled « Records » (icon `award`), just after « Elo au fil du temps » and **open by default**. It holds a grid of `StatTile`s, 2 columns on phone and 4 on desktop, in this order, so that each high and low pair sits side by side on phone:

| Tile | Value | Under the value | Click |
| --- | --- | --- | --- |
| Elo le plus haut | `1 312` | Date | Recap |
| Elo le plus bas | `792` | Date | Recap |
| Série de victoires | `9` | « du 14/03/2026 au 11/04/2026 », or « depuis le 12/12/2026 · en cours » | – |
| Série de défaites | `6` | Same | – |
| Tirs réussis d'affilée | `9` | Date | Recap |
| Tirs ratés d'affilée | `14` | Date | Recap |
| Plus belle remontée | `6 verres` | Date | Recap |

- Each tile has the « i » definition, taken from the rules in §3. For the comeback: « Plus gros retard en verres dans une partie que tu as gagnée. »
- Values are neutral, like the other tiles.
- **Missing values:** a player who has played but never went above 1 000 shows `1 000` with no date (same for the lowest). Everything else shows `—`. With no finished match, every tile shows `—`.
- Fetch it in parallel with the page's other requests, with its own `Skeleton`s and `LoadError`, so a failure here doesn't block the rest of the page.
- Clickable tiles are real buttons with a focus ring. The « i » button must not open the recap, and must not be nested inside another button.

## 7. Acceptance criteria

1. Six tabs, 26 cards, each card in the tab listed in §2.
2. The 16 existing lists contain the same rows as before.
3. For one player, « Elo le plus haut » matches the highest point of their Elo chart in « Parties » mode.
4. For one evening, the Elo sum matches the start and end shown in the player's « Dates » chart tooltip.
5. For one streak, the history page shows that many wins in a row for the player.
6. For one comeback, the shots in the recap give the same cup gap.
7. Opening a recap and going back returns to the same tab.
8. At 360px wide: no sideways page scroll, all six tabs reachable, names wrap instead of being cut.
9. Tabs work with the keyboard (arrow keys), and dark and light themes are correct.
10. With no finished match, the page loads and every card shows its empty state.
11. If a player is in a Hall of Fame top 3 for one of these seven records, their player page shows the same value (for hits, misses and comebacks: the value of their best row).
12. The highest and lowest Elo tiles match the extremes of the player's Elo chart in « Parties » mode, starting point of 1 000 included.
13. The comeback tile never links to a match the player lost.
14. A player with no finished match, and one with a single match, show no error, `NaN` or `Infinity`.
15. `npm run check` and `npm run lint` pass.

The project has no automated tests: check these by hand, and don't add a test framework for this.

## 8. Documentation to update

- `backend.md` §3 (Hall of Fame): 26 lists and the 10 new keys. §3 (Player): `GET /api/player/:id/records`. §5: add `hallOfFameRecords.ts` to the server helpers.
- `frontend.md` EPIC 9: the tabs and their cards. EPIC 8: the « Records » section. §2: the new API call of `/player/:id`.
- `glossary.md` (Stats): streak, upset, comeback, evening variation.
- `STYLE_GUIDE.md` §8 (new icons) and §9.17 (tabs).
