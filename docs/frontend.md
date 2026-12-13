# Frontend documentation

A client-side single-page app: Svelte 5 pages in `src/lib/pages/`, routed in the browser by `sv-router`, styled with Tailwind CSS 4 and flowbite-svelte, charts drawn with d3. Domain vocabulary is defined in [glossary.md](glossary.md). The API the pages call is described in [backend.md](backend.md#3-endpoints).

- [1. Front architecture](#1-front-architecture)
- [2. Routing table](#2-routing-table)
- [3. UI kit / design system](#3-ui-kit--design-system)
- [4. Features by EPIC](#4-features-by-epic)
  - [EPIC 1: Leaderboard & players](#epic-1-leaderboard--players)
  - [EPIC 2: Evening list (whitelist)](#epic-2-evening-list-whitelist)
  - [EPIC 3: Match setup](#epic-3-match-setup)
  - [EPIC 4: Shot recording](#epic-4-shot-recording)
  - [EPIC 5: Ending a match](#epic-5-ending-a-match)
  - [EPIC 6: Match recap](#epic-6-match-recap)
  - [EPIC 7: History](#epic-7-history)
  - [EPIC 8: Player page](#epic-8-player-page)
  - [EPIC 9: Hall of Fame](#epic-9-hall-of-fame)
  - [EPIC 10: Navigation & home](#epic-10-navigation--home)
- [5. Known caveats](#5-known-caveats)
- [6. How to add a feature](#how-to-add-a-feature)

---

## 1. Front architecture

### Stack

| Concern           | Library                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework         | Svelte 5. Most pages use the **legacy** syntax (`export let`, `$:`); `HomePage`, `HomeCard` and the layout use runes (`$props()`, `$state()`). |
| Routing           | `sv-router` 0.13 (`src/lib/router.ts`), inside one SvelteKit catch-all page with `ssr = false`                                                 |
| HTTP              | native `fetch('/api/...')`, called directly from pages and components                                                                          |
| State             | none shared: each page keeps its own variables and fetches on mount                                                                            |
| Component library | flowbite-svelte (`Card`, `Button`, `Input`, `MultiSelect`, `Toggle`, `Table*`, `Badge`, `Spinner`)                                             |
| Styling           | Tailwind CSS 4, plugins `forms`, `typography`, `flowbite/plugin` (`src/app.css`)                                                               |
| Charts            | d3 7 (`EloVariationChart`, `CupAccuracyChart`). `apexcharts` / `svelte-apexcharts` are installed but unused.                                   |
| Icons             | lucide-svelte (home page), emojis elsewhere                                                                                                    |

### How a page is served

```mermaid
flowchart LR
    URL["Browser URL<br/>/player/3"] --> SK["SvelteKit<br/>src/routes/[...spa]/+page.svelte<br/>(ssr = false)"]
    SK --> L["+layout.svelte<br/>header + main"]
    L --> R["&lt;Router /&gt; from sv-router"]
    R --> M["routes map<br/>src/lib/router.ts"]
    M --> P["PlayerPage.svelte"]
    P -- "fetch('/api/...')" --> API[(API)]
```

`src/routes/[...spa]/+page.ts` sets `ssr = false` and `prerender = false`, so every non-API URL returns the same empty shell and the router picks the page in the browser.

### Folder layout (`src/`)

```
app.html, app.css        HTML shell, Tailwind entry + theme colours
routes/
  +layout.svelte         header (title + Classement / Historique / Hall of Fame)
  [...spa]/              catch-all page rendering <Router />
  api/                   JSON endpoints (see backend.md)
lib/
  router.ts              path → page map, exports navigate()
  pages/                 one component per route
  components/            reusable pieces (cards, tables, charts, modals)
  types.ts               API response types shared with the endpoints
  constants.ts           Hall of Fame thresholds
  server/                server-only code (never import in a page)
  prisma.ts              server-only Prisma client (never import in a page)
types/d3.d.ts            `declare module 'd3'` (d3 is untyped here)
```

### Data flow

```mermaid
flowchart LR
    P["Page<br/>(src/lib/pages)"] -- "onMount: fetch GET" --> A["API endpoint"]
    P -- "user action: fetch POST" --> A
    P -- "props / callbacks / bind:" --> C["Components<br/>(src/lib/components)"]
    C -- "some fetch themselves<br/>(matchups, recalculate)" --> A
    A --> DB[(Prisma / PostgreSQL)]
```

**Rules the code follows**

1. **Pages fetch** in `onMount`, often several endpoints in parallel with `Promise.all`, and keep the results in local variables.
2. **Types** of API responses come from `$lib/types` (`PlayerLeaderboard`, `MatchFull`, `Shot`…).
3. **Route params:** pages accept `export let params` and fall back to parsing `window.location.pathname` (`routeId()`).
4. **Loading state:** a `loading` flag showing « Chargement... ».
5. **After a write**, pages update their local list or refetch (undo and recalculation refetch the recap).
6. **Errors** are rarely shown: the whitelist page and Hall of Fame show a message, most other pages only log or ignore.

---

## 2. Routing table

Routes are declared in `src/lib/router.ts`.

| Path                | Page              | API calls                                                                                                      | Purpose                                       |
| ------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `/`                 | `HomePage`        | none                                                                                                           | Five action cards                             |
| `/players`          | `PlayersPage`     | `GET /api/player`, `GET /api/player/whitelist`, `POST /api/player`                                             | Leaderboard and « + Ajouter »                 |
| `/player/:id`       | `PlayerPage`      | `GET /api/player/:id`, `.../statistics`, `.../cup-accuracy`, `.../matchups/opponents`, `.../matchups/partners` | Player card, charts, matchups, recent matches |
| `/history`          | `HistoryPage`     | `GET /api/match?finished=1`                                                                                    | Finished matches grouped by evening           |
| `/hall-of-fame`     | `HallOfFamePage`  | `GET /api/halloffame`                                                                                          | Records                                       |
| `/whitelist`        | `WhitelistPage`   | `GET /api/player`, `GET/POST /api/player/whitelist`                                                            | Tonight's players                             |
| `/match/setup`      | `MatchSetupPage`  | `GET /api/player`, `GET /api/player/whitelist`, `POST /api/match`                                              | Create a match                                |
| `/match/:id/record` | `MatchRecordPage` | `GET /api/match/:id`, `.../recap`, `POST /api/shot`, `POST /api/shot/bounce`, `POST .../undo`, `POST .../end`  | Live scoring                                  |
| `/match/:id/recap`  | `MatchRecapPage`  | `GET /api/match/:id`, `.../recap`, `POST .../recalculate`                                                      | Match stats, shot grid                        |

There is no 404 route and no guard.

**Navigating in code:** `navigate('/path')` from `$lib/router` (used by setup, record, player pages), or `window.history.pushState({}, '', path)` followed by `window.dispatchEvent(new PopStateEvent('popstate'))` (layout, home, leaderboard, history, Hall of Fame). Both work; prefer `navigate()` in new code.

---

## 3. UI kit / design system

There is no in-house kit: pages use **flowbite-svelte** with Tailwind classes, plus the project components below.

### Building blocks

| Need   | Use                                                                                                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------- |
| Panel  | `Card` (`p-4` / `p-6`); `CollapsibleCard` for sections closed by default                                               |
| Button | `Button` with `color`: `red`, `yellow`, `blue`, `gray`, `pink`, `purple`, `dark`; `size="xs"` for per-player actions   |
| Inputs | `Input`, `MultiSelect` (`items: { value: string, name: string }[]`), `Toggle`, plain `<input type="checkbox">`         |
| Table  | `Table`, `TableHead`, `TableHeadCell`, `TableBody`, `TableBodyRow`, `TableBodyCell`; sortable headers show ` ▲` / ` ▼` |
| Label  | `Badge` (`blue`, `red`, `green`, `gray`)                                                                               |
| Modal  | hand-made overlay `fixed inset-0 z-50 … bg-black bg-opacity-40` with a white box (flowbite `Modal` isn't used)         |
| Icons  | `lucide-svelte` on the home page, emojis in titles and buttons                                                         |

### Project components (`src/lib/components/`)

| Component                          | Props                                                                                                                                      | Role                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HomeCard`                         | `icon`, `iconClass`, `title`, `label`, `color`, `href`, `loading`, `onNavigate`                                                            | Home action card (runes)                                                                                                                                         |
| `CupTriangle`                      | `cups`, `selectedCups`, `onSelectCup`, `isHit`                                                                                             | 10 round cup buttons. Yellow = selected, dark grey = hit, light grey = standing. Hit cups can't be clicked.                                                      |
| `TeamRecordCard`                   | `teamName`, `team`, `players`, `cups`, `selectedCups` (bind), `selectedSide` (bind), `isHit`, `isMyTurn`, `onRecordShot`, `onRecordBounce` | One side on the record page: triangle + « ✅ Touché » / « ❌ Raté » / « 🏓 Rebond » per player. Shows and uses the selection only if `selectedSide` is its side. |
| `EndGameModal`                     | `match`, `onConfirm(winner)`, `onClose`                                                                                                    | « Fin de partie »: one button per side                                                                                                                           |
| `QuickEndModal`                    | `match`, `onConfirm(winner, cupsA, cupsB)`, `onClose`                                                                                      | « Fin rapide »: two « Ecocups restante » inputs, one button per side                                                                                             |
| `AccurracyCard`                    | `playersTeamA`, `playersTeamB` (`{ name, accuracy }[]`)                                                                                    | Live accuracy per player on the record page                                                                                                                      |
| `GameRecap`                        | `shots`                                                                                                                                    | Shot grid by turn (see [rounds.md §7](rounds.md#7-display)); delegates to `GameRecapLegacy` when no shot has a round; « Quick games have no recap » when empty   |
| `GameRecapLegacy`                  | `shots`                                                                                                                                    | One column per shot, with a warning that rounds couldn't be computed                                                                                             |
| `TeamRecapCard`                    | `teamName`, `players`, `shots`, `team`, `isWinner`                                                                                         | Recap per side: shots, hits, accuracy, per-player line; gold border and 👑 for the winner                                                                        |
| `RecalculateRoundsButton`          | `matchId`, `initialShotsByMatch`; event `done: { match, shots }`                                                                           | ⚙️ floating button + popup to recompute or reset rounds                                                                                                          |
| `CollapsibleCard`                  | `title`, `defaultOpen`, `className`; slots default and `actions`                                                                           | Card with a clickable title and chevron                                                                                                                          |
| `EloVariationChart`                | `matches` (`{ createdAt, eloVariation }[]`), `startingElo`, `height`, `margin`, `xMode` (`'index' \| 'date'`)                              | d3 line chart with tooltip, redrawn on resize                                                                                                                    |
| `CupAccuracyChart`                 | `data: CupAccuracyPoint[]`, `height`, `margin`                                                                                             | d3 bar chart, accuracy per cups remaining, coloured red → green                                                                                                  |
| `MatchupTable`                     | `title`, `nameHeader`, `items`, `loading`, `isOpponent`                                                                                    | Sortable matchup table inside a `CollapsibleCard`                                                                                                                |
| `PlayerMatchup` / `PartnerMatchup` | `playerId`                                                                                                                                 | Fetch `.../matchups/opponents` or `/partners` and render a `MatchupTable`                                                                                        |
| `HallOfFameCard`                   | `title`, `subtitle`, `entries: HallOfFameCardEntry[]`                                                                                      | Top 3 with 🥇🥈🥉, rows clickable when `onClick` is set                                                                                                          |

### Colours

| Use                | Value                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------- |
| Side A (« Amine ») | blue (`text-blue-600`, `Badge color="blue"`)                                                          |
| Side B (« Robin ») | red                                                                                                   |
| Ratio colouring    | `hsl(120 × percent / 100, 70%, 45%)`: red at 0 %, green at 100 % (win rate, accuracy, clutch, charts) |
| Differences        | green when good for the player, red when bad (for opponents' accuracy, lower is good)                 |
| Recap grid         | see [rounds.md §7](rounds.md#7-display)                                                               |
| Leaderboard podium | `bg-yellow-200`, `bg-gray-200`, `bg-amber-700/30` for the top 3 **by Elo**, whatever the sort         |
| Theme scales       | `--color-primary-*` (orange), `--color-secondary-*` (sky) in `src/app.css`                            |

### UI conventions

- Page body: `<main class="flex flex-col items-center space-y-6 p-6">`, title `h1.text-2xl.font-bold` starting with an emoji.
- Content width capped per card (`max-w-lg`, `max-w-3xl`, `max-w-4xl`).
- Labels are French; a few leftovers are English (« Players », « Team Amine won! », « Quick games have no recap »).

---

## 4. Features by EPIC

### EPIC 1: Leaderboard & players

| View          | Where                         |
| ------------- | ----------------------------- |
| `PlayersPage` | `/players`, « 🏆 Classement » |

- Columns: `#`, « Joueur », « ELO », « Parties », « Winrate », « Précision ». The four number columns sort on click (default Elo descending); `#` is the position in the current sort.
- Only whitelisted players are shown, unless « Afficher tous les joueurs » is on.
- Click a row → `/player/:id`.
- « + Ajouter » (or Enter) creates a player (Elo 1000). Blank names are ignored. No edit or delete.

### EPIC 2: Evening list (whitelist)

| View            | Where                                |
| --------------- | ------------------------------------ |
| `WhitelistPage` | `/whitelist`, « ⚙️ Liste de soirée » |

- All players sorted by name, with a search box and a checkbox each. « Enregistrer » sends the ticked names (`POST /api/player/whitelist`) and shows « Liste de soirée enregistrée ».
- The list is shared by everyone and kept in server memory: it returns to the defaults when the server restarts.

### EPIC 3: Match setup

| View             | Where                                         |
| ---------------- | --------------------------------------------- |
| `MatchSetupPage` | `/match/setup`, « 🎯 Configuration du match » |

| Field                | Control                                                        | Sent as               |
| -------------------- | -------------------------------------------------------------- | --------------------- |
| « Côté Amine »       | `MultiSelect` of players (whitelisted unless the toggle is on) | `teamAmine: string[]` |
| « Côté Robin »       | same                                                           | `teamRobin: string[]` |
| « Nombre de balles » | number, min 1                                                  | `numberOfShotByMatch` |

« Valider » → `POST /api/match` → `navigate('/match/:id/record')`. On failure only the console logs it. The same player can be picked on both sides.

### EPIC 4: Shot recording

| View                            | Where                                   |
| ------------------------------- | --------------------------------------- |
| `MatchRecordPage`               | `/match/:id/record`, « 🎯 Partie #id »  |
| `TeamRecordCard`, `CupTriangle` | the side(s) that can shoot              |
| `GameRecap`, `AccurracyCard`    | under the buttons, once there is a shot |

**Layout:** title, then « Score a - b » (cups sunk by A and by B), then:

- **before the first shot**, both side cards (whoever shoots first starts);
- **afterwards**, only the card of the side whose turn it is ([rounds.md](rounds.md)).

**Recording a throw**

| Step              | Rule                                                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Select cup(s)  | Click cups in a triangle; click again to unselect. Clicking a cup in the other triangle starts a new selection there.                                      |
| 2a. « ✅ Touché » | Enabled with **exactly 1** cup selected in this side's triangle.                                                                                           |
| 2b. « ❌ Raté »   | Always enabled.                                                                                                                                            |
| 2c. « 🏓 Rebond » | Enabled with **exactly 2** cups selected in this side's triangle.                                                                                          |
| 3.                | The shot is saved with its `sequence`, `round` and `isCounter`, the selection clears, the round/counter state updates and the next side's card may appear. |

« ↩️ Défaire » removes the last shot (locally, then on the server), refetches the shots and rebuilds the round state. Reloading the page restores the match from the server.

### EPIC 5: Ending a match

| Trigger                                                     | Popup                                                                                                                              | Sends                                                |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| « 🏁 Fin de partie », or automatically when a counter fails | `EndGameModal`: « Sélectionnez l'équipe gagnante », one button per side listing its players                                        | `{ winner }`                                         |
| « ⚡ Fin rapide »                                           | `QuickEndModal`: two « Ecocups restante » inputs, then one button per side (A's enabled once A's input is filled, B's once B's is) | `{ winner, teamARemainingCups, teamBRemainingCups }` |

Both have « Annuler ». After `POST .../end` the page goes to the recap, without checking the response.

### EPIC 6: Match recap

| View             | Where                                        |
| ---------------- | -------------------------------------------- |
| `MatchRecapPage` | `/match/:id/recap`, « 📊 Récapitulatif #id » |

| Block                                 | Content                                                                                                                            |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Side cards (`TeamRecapCard`)          | « Nombre de tirs », « Verre mis », « Précision », per-player `hits/shots (rate%)`; winner with gold border and 👑                  |
| Grid (`GameRecap`)                    | Shots by turn, colours for hit / miss / counter                                                                                    |
| ⚙️ button (`RecalculateRoundsButton`) | « Recalculer les manches » with a number of balls, or « Réinitialiser les manches »; updates the page with the new match and shots |

Elo variations aren't shown here (see the player page).

### EPIC 7: History

| View          | Where                                     |
| ------------- | ----------------------------------------- |
| `HistoryPage` | `/history`, « 📜 Historique des parties » |

- Finished matches, grouped by **evening** (noon to noon), newest first. Each group is a collapsible header « 🗓 dd/mm-dd/mm yyyy · n parties ».
- Under each header, a per-evening player table: « Joueur », « Nb games », « Winrate » (green ≥ 50 %), « Précision », sorted by win rate.
- Then one card per match: date and time, players of each side with their **current** Elo, and « 🏆 Team Amine won! » / « 🏆 Team Robin won! ». Click → recap.

### EPIC 8: Player page

| View         | Where         |
| ------------ | ------------- |
| `PlayerPage` | `/player/:id` |

| Block                                                           | Content                                                                                                                                                                                                     |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title                                                           | Name, with hard-coded extras: « Chef de projet : » before « Robin », « 👑 » after « Amine »                                                                                                                 |
| Player card                                                     | Elo; « Joués », « Victoire », « Défaites », « Winrate », « Précision », « Score de défense », « Rebonds par game », « Précision de contre », « Clutch (≤3 verres) » ([glossary › Stats](glossary.md#stats)) |
| « 📈 Elo au fil du temps »                                      | `EloVariationChart`; toggle « Afficher les parties par date » switches the x axis from match index to date                                                                                                  |
| « 🎯 Précision par verres restantes »                           | `CupAccuracyChart`                                                                                                                                                                                          |
| « 🔁 Matchups par adversaire » / « 🤝 Matchups par partenaire » | `MatchupTable`: « V-D », « Mon WR », « Ma préc. », « Préc. adverse / part. », « Δ Préc. », « Δ WR »                                                                                                         |
| « 🕹️ Parties récentes »                                         | Every finished match: date, « Adversaire(s) », « Victoire » / « Défaite », « Variation d'Elo ». Click → recap.                                                                                              |

All sections except the card are collapsed by default.

### EPIC 9: Hall of Fame

| View             | Where                                |
| ---------------- | ------------------------------------ |
| `HallOfFamePage` | `/hall-of-fame`, « 🏆 Hall of Fame » |

16 `HallOfFameCard`s in a 2-column grid, each a top 3 from `GET /api/halloffame` (see [backend.md › Hall of Fame](backend.md#hall-of-fame)): longest / shortest games (in shots), bounces per game, counters in one game (match and player), biggest Elo swing, career counter accuracy, best single-game accuracy, best / worst duos (win rate and accuracy) and best / worst opponents (win rate and accuracy). Thresholds are shown as subtitles. Rows open the match recap or the player page.

### EPIC 10: Navigation & home

- **Header** (`src/routes/+layout.svelte`, every page): « 🍺 Beer Pong Tracker » (→ `/`), « Classement », « Historique », « Hall of Fame ».
- **Home** (`HomePage`): « Démarrer un match », « Classement », « Historique des matches », then « Liste de soirée » and « Hall of Fame ». A click disables all five cards and shows « Chargement... ».

---

## 5. Known caveats

| #   | Caveat                                                                                                                                                                                         | Where                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | Two ways to navigate (`navigate()` and `pushState` + `popstate`).                                                                                                                              | layout, pages               |
| 2   | Per-player figures are keyed by **player name** (live accuracy, recap, grid, history stats): two players with the same name are merged.                                                        | record, recap, history      |
| 3   | Most failed requests aren't shown to the user; `endGame` navigates to the recap even if the end request failed.                                                                                | setup, record               |
| 4   | « Rebonds par game » is `NaN` for a player with no finished match (division by 0).                                                                                                             | `PlayerPage`                |
| 5   | The Elo chart starts at 1000 and adds stored variations; matches without one count as 0.                                                                                                       | [elo.md §7](elo.md#7-chart) |
| 6   | Hard-coded names: side labels « Team Amine » / « Robin Side », the title extras on the player page, the default whitelist.                                                                     | several                     |
| 7   | Dynamic Tailwind classes (`w-{6 * n}` in `GameRecap`) aren't generated by Tailwind and have no effect.                                                                                         | `GameRecap`                 |
| 8   | Leftovers: `console.log` in `TeamRecapCard`, unused `favicon` import in the layout, unused `p` import in `[...spa]/+page.svelte`, empty `src/lib/index.ts`, unused apexcharts dependencies.    | n/a                         |
| 9   | In `npm run dev` on a Windows drive under WSL, the first load of the home page is very slow (lucide-svelte's icon index). Importing icons one by one (`lucide-svelte/icons/trophy`) avoids it. | `HomePage`                  |
| 10  | Many `any` types on the record page (`match`).                                                                                                                                                 | `MatchRecordPage`           |
| 11  | The `#` column counts players hidden by the whitelist filter, so numbering has gaps when « Afficher tous les joueurs » is off.                                                                 | `PlayersPage`               |

---

## How to add a feature

### Checklist

1. **API first.** Check the endpoint exists in [backend.md §3](backend.md#3-endpoints); if not, add it ([backend.md › How to add a feature](backend.md#10-how-to-add-a-feature)) and its response type in `src/lib/types.ts`.
2. **Page.** Create `src/lib/pages/XxxPage.svelte` and add it to `routes` in `src/lib/router.ts`. Use `:param` segments for ids and read them with the `params` prop (with the `routeId()` fallback used by other pages).
3. **Load data** in `onMount` with a `loading` flag. Use `Promise.all` for several endpoints.
4. **Never import `$lib/server/*` or `$lib/prisma` in a page or component**: they are server-only.
5. **UI.** flowbite-svelte components, the colour conventions of [§3](#3-ui-kit--design-system) (blue for side A, red for side B, red → green for ratios), `CollapsibleCard` for secondary sections. Reusable pieces go in `src/lib/components/`.
6. **Feedback.** Check `res.ok` and show something on failure.
7. **Navigation.** Use `navigate()` from `$lib/router`. Add a link in the header (`src/routes/+layout.svelte`) and/or a `HomeCard` if it's a main entry point.
8. **Syntax.** Runes (`$props()`, `$state()`, `$derived()`) are fine in new files, like `HomePage`; keep one style per file.
9. **Document** the feature under its EPIC in [§4](#4-features-by-epic) and the route in [§2](#2-routing-table).

### Skeleton of a new page

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { Card } from 'flowbite-svelte';
	import { navigate } from '$lib/router';
	import type { PlayerLeaderboard } from '$lib/types';

	let players: PlayerLeaderboard[] = $state([]);
	let loading = $state(true);
	let error = $state('');

	onMount(async () => {
		const res = await fetch('/api/player');
		if (res.ok) players = await res.json();
		else error = 'Impossible de charger les joueurs.';
		loading = false;
	});
</script>

<main class="flex flex-col items-center space-y-6 p-6">
	<h1 class="text-2xl font-bold">🍺 Titre de la page</h1>

	{#if loading}
		<p>Chargement...</p>
	{:else if error}
		<p class="text-red-600">{error}</p>
	{:else}
		<Card class="w-full max-w-2xl p-4">
			{#each players as player (player.id)}
				<button class="block hover:underline" onclick={() => navigate(`/player/${player.id}`)}>
					{player.name}
				</button>
			{/each}
		</Card>
	{/if}
</main>
```

Then in `src/lib/router.ts`: `import XxxPage from './pages/XxxPage.svelte';` and `'/xxx': XxxPage` in `routes`.
