# Frontend documentation

A client-side single-page app: Svelte 5 pages in `src/lib/pages/`, routed in the browser by `sv-router`, built with shadcn-svelte and Tailwind CSS 4 following [STYLE_GUIDE.md](STYLE_GUIDE.md), charts drawn with LayerChart. Domain vocabulary is defined in [glossary.md](glossary.md). The API the pages call is described in [backend.md](backend.md#3-endpoints).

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

| Concern           | Library                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework         | Svelte 5 with runes (`$props()`, `$state()`, `$derived()`). `MatchRecordPage` still uses the legacy syntax (`$:`) for its round logic.                        |
| Routing           | `sv-router` 0.13 (`src/lib/router.ts`), inside one SvelteKit catch-all page with `ssr = false`                                                                |
| HTTP              | native `fetch('/api/...')`, called directly from pages and components                                                                                         |
| State             | none shared: each page keeps its own variables and fetches on mount                                                                                           |
| Component library | shadcn-svelte (style « nova », bits-ui 2), copied into `src/lib/components/ui/`; vaul-svelte (drawers), svelte-sonner (toasts)                                |
| Styling           | Tailwind CSS 4 with the style guide tokens in `src/app.css`; mode-watcher for dark / light (dark by default)                                                  |
| Charts            | LayerChart 2 through the shadcn `Chart` component (`src/lib/components/app/charts/`), `d3-scale`, `d3-shape` and `d3-time` for scales, curves and month ticks |
| Icons             | `@lucide/svelte`, imported one by one (`@lucide/svelte/icons/trophy`)                                                                                         |
| Fonts             | Inter and Barlow Condensed (`@fontsource`), DSEG7 Classic for LED digits (`static/fonts/`)                                                                    |

The visual rules (colours, type, spacing, components, copy) live in [STYLE_GUIDE.md](STYLE_GUIDE.md), next to this page. This page says where they are implemented.

### How a page is served

```mermaid
flowchart LR
    URL["Browser URL<br/>/player/3"] --> SK["SvelteKit<br/>src/routes/[...spa]/+page.svelte<br/>(ssr = false)"]
    SK --> L["+layout.svelte<br/>AppHeader + BottomNav + main"]
    L --> R["&lt;Router /&gt; from sv-router"]
    R --> M["routes map<br/>src/lib/router.ts"]
    M --> P["PlayerPage.svelte"]
    P -- "fetch('/api/...')" --> API[(API)]
```

`src/routes/[...spa]/+page.ts` sets `ssr = false` and `prerender = false`, so every non-API URL returns the same empty shell and the router picks the page in the browser.

### Folder layout (`src/`)

```
app.html, app.css        HTML shell (dark theme set before paint), Tailwind entry + design tokens
routes/
  +layout.svelte         AppHeader + BottomNav (hidden on the record page), toasts, theme
  [...spa]/              catch-all page rendering <Router />
  api/                   JSON endpoints (see backend.md)
lib/
  router.ts              path → page map, exports navigate() and goTo()
  pages/                 one component per route
  components/ui/         shadcn-svelte primitives (generated, then restyled to the guide)
  components/app/        project components: match screens, nav, sheets
  components/app/stats/  stats building blocks (tables, tiles, sections, Hall of Fame card)
  components/app/charts/ LayerChart charts (Elo, cup accuracy)
  hooks/                 isPhone media query
  format.ts              French number / date formatting (formatPercent, formatElo, formatEvening…)
  evening.ts             eveningStart(): the noon-to-noon rule (history, Elo chart)
  elo-timeline.ts        groups matches and series into evenings for the « Dates » Elo chart
  hall-of-fame.ts        Hall of Fame tabs and cards
  player-records.ts      tiles of the player page « Records »
  players.ts             player tags (« LUC ») and side labels
  sides.ts               Side type, SIDE_NAME (« Amine side » / « Robin side »), side colour classes
  stat-colors.ts         colour rules for stats (style guide §10)
  utils.ts               cn() (clsx + tailwind-merge)
  types.ts               API response types shared with the endpoints
  constants.ts           Hall of Fame thresholds, colour bands, regular players
  server/                server-only code (never import in a page)
  prisma.ts              server-only Prisma client (never import in a page)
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

1. **Pages fetch** in `onMount` (or an `$effect` on the route id), often several endpoints in parallel with `Promise.all`, and keep the results in `$state`.
2. **Types** of API responses come from `$lib/types` (`PlayerLeaderboard`, `MatchFull`, `Shot`…).
3. **Route params:** pages take a `params` prop and fall back to parsing `window.location.pathname`.
4. **Loading state:** `Skeleton` placeholders shaped like the content.
5. **Errors:** a failed load shows `LoadError` (« Impossible de charger … » + « Réessayer »); a failed write shows an error toast and keeps the page as it was.
6. **After a write**, pages update their local list or refetch (undo and recalculation refetch the recap).

---

## 2. Routing table

Routes are declared in `src/lib/router.ts`.

| Path                | Page              | API calls                                                                                                                     | Purpose                                       |
| ------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `/`                 | `HomePage`        | `GET /api/player/whitelist`, `GET /api/match`                                                                                 | « Nouvelle partie », resume, page cards       |
| `/players`          | `PlayersPage`     | `GET /api/player`, `GET /api/player/whitelist`, `POST /api/player`                                                            | Leaderboard and « + Ajouter »                 |
| `/player/:id`       | `PlayerPage`      | `GET /api/player/:id`, `.../statistics`, `.../cup-accuracy`, `.../records`, `.../matchups/opponents`, `.../matchups/partners` | Player card, charts, matchups, recent matches |
| `/history`          | `HistoryPage`     | `GET /api/match?finished=1`                                                                                                   | Finished matches grouped by evening           |
| `/hall-of-fame`     | `HallOfFamePage`  | `GET /api/halloffame`                                                                                                         | Records                                       |
| `/whitelist`        | `WhitelistPage`   | `GET /api/player`, `GET/POST /api/player/whitelist`                                                                           | Tonight's players                             |
| `/match/setup`      | `MatchSetupPage`  | `GET /api/player`, `GET /api/player/whitelist`, `POST /api/match`                                                             | Create a match                                |
| `/match/:id/record` | `MatchRecordPage` | `GET /api/match/:id`, `.../recap`, `POST /api/shot`, `POST /api/shot/bounce`, `POST .../undo`, `POST .../end`                 | Live scoring                                  |
| `/match/:id/recap`  | `MatchRecapPage`  | `GET /api/match/:id`, `.../recap`, `POST .../recalculate`                                                                     | Match stats, shot grid                        |

There is no 404 route and no guard. The stats pages (`/players`, `/player/:id`, `/history`, `/hall-of-fame`, `/whitelist`) are lazy-loaded (`() => import(...)`), so the chart library is only downloaded when they open; the home page and match screens are in the main bundle.

**Navigating in code:** `navigate('/players')` from `$lib/router` for fixed paths; `goTo(`/match/${id}/recap`)` for paths built at runtime (the typed `navigate` only accepts declared routes).

---

## 3. UI kit / design system

The design system is [STYLE_GUIDE.md](STYLE_GUIDE.md). It is implemented in three layers: tokens in `src/app.css`, shadcn-svelte primitives in `src/lib/components/ui/`, and project components in `src/lib/components/app/`. Don't use raw Tailwind colours (`blue-600`, `gray-200`…) in pages: use the tokens below.

### Tokens (`src/app.css`)

| Kind            | Tailwind utilities                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces / text | `bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-faint`, `border-border`, `border-border-strong`                                     |
| Accent          | `bg-primary` / `text-primary` (amber): main action, active nav, selection                                                                                                     |
| Sides           | `bg-side-a`, `bg-side-a-soft`, `text-side-a-text`, `border-side-a` (blue), same with `side-b` (red). Use `SIDE_CLASSES[side]` from `$lib/sides` rather than spelling them out |
| Shots           | `bg-hit` / `text-hit` (green), `bg-bounce`, `text-counter` / `bg-counter-soft` (amber), `text-negative` (rose)                                                                |
| Podium          | `text-gold`, `text-silver`, `text-bronze` (and `bg-*`)                                                                                                                        |
| Scoreboard      | `bg-board`, `text-led`, `text-led-ghost`, `font-led`, `led-md` (40px), `led-lg` (56px)                                                                                        |
| Charts          | `--chart-1` (amber) … `--chart-5` (neutral)                                                                                                                                   |
| Type            | `font-sans` (Inter), `font-display` (Barlow Condensed: titles, table headers, tags)                                                                                           |

Both themes are defined (`:root` light, `.dark`). bits-ui emits `data-state="…"`; custom variants `data-checked:`, `data-unchecked:`, `data-open:`, `data-closed:`, `data-active:` map it for the shadcn styles.

### Primitives (`src/lib/components/ui/`)

Added with `npx shadcn-svelte@latest add <name>`, then adjusted to the guide. Changes made so far: button sizes (`sm` 36px, `default` 44px, `lg` 56px), badge variants (`victory`, `defeat`, `live`, `neutral`, `side-a`, `side-b`), Barlow titles on card / dialog / drawer, `bg-black/60` overlays, table headers in Barlow uppercase with 44px rows. Re-running `add` on an existing component overwrites these changes.

In use: alert-dialog, badge, button, card, chart, collapsible, command, dialog, drawer, dropdown-menu, input, input-group, label, popover, skeleton, sonner, switch, table, tabs, toggle-group, tooltip (and their dependencies: textarea, toggle). `checkbox` and `separator` are installed but unused.

### Project components (`src/lib/components/app/`)

| Component                             | Props                                                                                       | Role                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `AppHeader`, `BottomNav`, `nav.ts`    | none                                                                                        | Top bar (desktop: all entries + theme switch) and bottom tab bar (phone). Entries in `MAIN_NAV` / `MORE_NAV`     |
| `ThemeToggle`                         | none                                                                                        | Dark / light switch (mode-watcher)                                                                               |
| `ResponsiveSheet`                     | `open` (bind), `title`, `description`, `children`, `footer`                                 | Bottom drawer on phone, dialog on desktop                                                                        |
| `LedNumber`                           | `value`, `digits`, `label`, `class`                                                         | DSEG7 digits over unlit « 8 »s                                                                                   |
| `Stepper`                             | `value` (bind), `min`, `max`, `label`                                                       | − / value / + number input                                                                                       |
| `SideDot`                             | `side`                                                                                      | Small dot in the side colour                                                                                     |
| `PlayerPicker`                        | `side`, `players`, `tags`, `selected` (bind), `takenByOther`                                | Searchable multi-select with chips; players on the other side show « Déjà Robin side »                           |
| `Scoreboard`                          | `matchId`, `round`, `sides`, `scores`, `activeSide`, `canUndo`, `onBack`, `onUndo`, `onEnd` | Record page header: side labels, LED scores, « Annuler », « Terminer »                                           |
| `TurnBanner`                          | `side`, `names`, `ballsLeft`, `counterCups`                                                 | Counter banner on the record page                                                                                |
| `CupRack`                             | `selectedCups`, `isHit`, `isLastStanding`, `onSelect`                                       | The 10-cup triangle                                                                                              |
| `ShotButtons`                         | `side`, `players`, `selectedCount`, `busy`, `onShot`                                        | « Touché » / « Raté » / « Rebond » per player                                                                    |
| `EndMatchSheet`                       | `open` (bind), `sideNames`, `busy`, `onConfirm(winner, remainingA?, remainingB?)`           | « Qui a gagné ? » with tabs « Fin de partie » / « Fin rapide »                                                   |
| `RecapGrid`                           | `shots`, `sidePlayers`, `currentRound`, `followLatest`                                      | Shot grid by turn, or one column per shot for legacy matches (see [rounds.md §7](rounds.md#7-display))           |
| `PlayerAccuracyList`                  | `shots`, `sidePlayers`, `tags`                                                              | Live accuracy per player                                                                                         |
| `SideRecapCard`                       | `side`, `players`, `shots`, `tags`, `result`, `eloVariation`                                | Recap per side: result badge, Elo change, Tirs / Verres rentrés / Précision, per-player lines                    |
| `RecalculateRounds`                   | `matchId`, `initialShotsByMatch`, `onDone(match, shots)`                                    | « Recalculer les manches » / « Réinitialiser les manches » (confirmed)                                           |
| `stats/CollapsibleSection`            | `title`, `icon`, `open` (bind), `actions`, `children`                                       | Card with a Barlow title and chevron                                                                             |
| `stats/StatTile`                      | `label`, `value`, `info`, `extra`                                                           | Neutral stat tile, optional definition popover                                                                   |
| `stats/SortableHead`                  | `active`, `ascending`, `onSort`, `align`                                                    | Sortable table header with arrow and `aria-sort`                                                                 |
| `stats/HScroll`                       | `children`                                                                                  | Horizontal scroll with a right-edge fade                                                                         |
| `stats/RankChip`                      | `rank`, `podium`                                                                            | Rank circle, gold / silver / bronze for 1–3                                                                      |
| `stats/Delta`                         | `value`, `higherIsBetter`                                                                   | Signed delta in points, coloured beyond the neutral band                                                         |
| `stats/MatchupTable`                  | `playerId`, `kind` (`'opponents'` \| `'partners'`)                                          | Fetches `.../matchups/<kind>` and renders the sortable table                                                     |
| `stats/HallOfFameCard`                | `title`, `subtitle`, `icon`, `rows: HofRow[]`                                               | One Hall of Fame category, rows link to a recap or player                                                        |
| `stats/TabBar`                        | `tabs`, `value`, `label`                                                                    | Page tabs with an amber underline, scrolls sideways on phone; inside a `Tabs.Root`                               |
| `stats/PlayerRecords`                 | `records`, `error`, `hasPlayed`, `onRetry`                                                  | « Records » section of the player page                                                                           |
| `stats/EmptyState`, `stats/LoadError` | `icon`, `title`, `action` / `what`, `onRetry`                                               | Empty list and failed load                                                                                       |
| `charts/EloChart`                     | `matches: RecentEntry[]`, `xMode` (`'index'` \| `'date'`), `startingElo`                    | Elo line, reference at 1 000, tooltip with opponents and change; renders `EloDateChart` when `xMode` is `'date'` |
| `charts/EloDateChart`                 | `matches: RecentEntry[]`, `config`, `startingElo`, `class`                                  | Step line with one point and one min–max bar per evening                                                         |
| `charts/CupAccuracyChart`             | `data: CupAccuracyPoint[]`                                                                  | Accuracy per cups remaining, clutch range (≤ 3) in amber                                                         |

### Colours for stats

The rules are in [STYLE_GUIDE.md §10](STYLE_GUIDE.md) and coded in `src/lib/stat-colors.ts`: values are neutral by default; win rates are green / rose outside 50 % ± `WINRATE_NEUTRAL_BAND`; deltas are coloured beyond ± `DELTA_NEUTRAL_BAND` points, from the player's point of view (`higherIsBetter = false` when lower is good, e.g. opponents' accuracy); Elo changes are green with « + », rose with « − ». There is no red → green gradient any more.

### UI conventions

- Page body: `<div class="mx-auto flex w-full max-w-3xl flex-col gap-4 md:gap-6">`; the layout already adds the side padding and the space for the bottom bar.
- Title: `h1` in `font-display text-2xl font-bold` with a lucide icon in `text-primary`. No emoji.
- Copy is French and follows the glossary in STYLE_GUIDE.md §11: « Partie », « Verre », « Winrate », « Liste de soirée ». Sides are named « Amine side » / « Robin side » (`SIDE_NAME`), an idiom of the group.
- Numbers go through `$lib/format` (French separators, `formatPercent`, `formatSigned` with a true minus).
- Touch targets are at least 44px; phone first, then `md:` for desktop.

---

## 4. Features by EPIC

### EPIC 1: Leaderboard & players

| View          | Where                      |
| ------------- | -------------------------- |
| `PlayersPage` | `/players`, « Classement » |

- Columns: « Joueur » (rank chip, tag, name on wider screens), « Elo » (LED digits for the top 3), « Winrate », « Parties », « Précision ». The number columns sort on click (default Elo descending). On phone the table scrolls sideways, with the player column pinned.
- The rank chip is the **Elo** rank among the visible players, whatever the sort; gold / silver / bronze for the top 3.
- Only players on the evening list are shown, unless the « Afficher tous les joueurs » switch is on.
- Click a row → `/player/:id`.
- « Ajouter un joueur » creates a player (Elo 1000). Empty and duplicate names are refused with a message under the field. No edit or delete.

### EPIC 2: Evening list (whitelist)

| View            | Where                             |
| --------------- | --------------------------------- |
| `WhitelistPage` | `/whitelist`, « Liste de soirée » |

- All players sorted by name, with a search field and one switch per player (tag, name, Elo).
- Quick actions: « Tout décocher » and « Habitués » (`REGULAR_PLAYERS` in `src/lib/constants.ts`).
- « Enregistrer · N joueurs » stays at the bottom of the screen and sends the names (`POST /api/player/whitelist`); a toast confirms.
- The list is shared by everyone and kept in server memory: it returns to `REGULAR_PLAYERS` when the server restarts.

### EPIC 3: Match setup

| View             | Where                     |
| ---------------- | ------------------------- |
| `MatchSetupPage` | `/match/setup`, « Jouer » |

| Field                | Control                                                                  | Sent as               |
| -------------------- | ------------------------------------------------------------------------ | --------------------- |
| « Amine side »       | `PlayerPicker` (evening list unless « Afficher tous les joueurs » is on) | `teamAmine: string[]` |
| « Robin side »       | same; a player already on the other side can't be picked                 | `teamRobin: string[]` |
| « Nombre de balles » | `Stepper`; default and minimum = player count of the bigger side         | `numberOfShotByMatch` |

Submitting with an empty side shows the error under it. On success → `/match/:id/record`; on failure, an error toast.

### EPIC 4: Shot recording

| View              | Where               |
| ----------------- | ------------------- |
| `MatchRecordPage` | `/match/:id/record` |

**Layout** (no app header or bottom bar on this page): the `Scoreboard` (back, side labels, LED scores, round, « Annuler », « Terminer »); before the first shot, « Qui commence ? » to pick the starting side; then the card of the side whose turn it is ([rounds.md](rounds.md)): `CupRack` + `ShotButtons`. In counter, a `TurnBanner` says how many cups are to be countered. Below: « Verres visés » (the target rack), « Récapitulatif » (`RecapGrid`, following the latest turn) and « Précision » (`PlayerAccuracyList`).

**Recording a throw**

| Step       | Rule                                                                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Select  | Tap cups in the rack; tap again to unselect. Cups already hit can't be selected.                                                          |
| 2a. Touché | Enabled with **exactly 1** cup selected.                                                                                                  |
| 2b. Raté   | Always enabled.                                                                                                                           |
| 2c. Rebond | Enabled with **exactly 2** cups selected.                                                                                                 |
| 3.         | The shot is saved with its `sequence`, `round` and `isCounter` (bounces too), the selection clears and the round / counter state updates. |

« Annuler » removes the last shot (locally, then on the server), refetches the shots and rebuilds the round state; a toast « Tir annulé » confirms. Reloading the page restores the match from the server.

**Desktop shortcuts:** `1`–`9` and `0` (cup 10) select cups; `T` Touché, `R` Raté, `B` Rebond (only when one player is shooting); `Ctrl+Z` / `⌘Z` undo.

### EPIC 5: Ending a match

« Terminer » on the scoreboard, or automatically when a counter fails, opens `EndMatchSheet` (« Qui a gagné ? »):

| Tab               | Content                                                                                        | Sends                                                |
| ----------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| « Fin de partie » | One large button per side, with its players                                                    | `{ winner }`                                         |
| « Fin rapide »    | Two « Verres restants » steppers, then one button per side (enabled once both numbers are set) | `{ winner, teamARemainingCups, teamBRemainingCups }` |

After `POST .../end` the page goes to the recap. If the request fails, an error toast shows and the sheet stays open; if the match was already ended (409), an info toast shows and the page still goes to the recap.

### EPIC 6: Match recap

| View             | Where              |
| ---------------- | ------------------ |
| `MatchRecapPage` | `/match/:id/recap` |

| Block                        | Content                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Side cards (`SideRecapCard`) | « Victoire » / « Défaite » badge, Elo change of the side, « Tirs », « Verres rentrés », « Précision », per-player lines |
| Grid (`RecapGrid`)           | Shots by turn: hit, bounce, miss, counter outline; legacy matches get a warning banner                                  |
| `RecalculateRounds`          | « Recalculer les manches » with a number of balls, or « Réinitialiser les manches » (confirmation dialog)               |

### EPIC 7: History

| View          | Where                      |
| ------------- | -------------------------- |
| `HistoryPage` | `/history`, « Historique » |

- Finished matches, grouped by **evening** (noon to noon), newest first. Each evening is a collapsible header « Soirée du 13 au 14 déc. 2026 · 11 parties »; the most recent one starts open.
- Under each header, a per-evening table: « Joueur », « Parties », « Winrate » (§10 colours), « Précision », sorted by win rate.
- Then one card per match: time, « Partie #id », both sides with a side-colour bar and each player's **current** Elo, « Victoire de Alice & Bob » with a trophy in the winner's colour. Click → recap.

### EPIC 8: Player page

| View         | Where         |
| ------------ | ------------- |
| `PlayerPage` | `/player/:id` |

| Block                                   | Content                                                                                                                                                                                                               |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header                                  | Name (« Chef de projet » above Robin, a gold crown after Amine), record `wins–losses` and Winrate, Elo on an LED panel                                                                                                |
| Stat tiles                              | « Parties », « Winrate », « Précision », « Précision de contre », « Clutch (≤ 3 verres) », « Rebonds par partie », « Score de défense » ([glossary › Stats](glossary.md#stats)); tiles with « i » show the definition |
| « Elo au fil du temps » (open)          | `EloChart`; segmented control « Parties » (one point per match or series) / « Dates » (one point per evening)                                                                                                         |
| « Records » (open)                      | `PlayerRecords`: 7 tiles (highest / lowest Elo, win / losing streak, hits / misses in a row, biggest comeback) with the date; tiles from one match or series open it. Loads on its own, with its own error state.     |
| « Précision par verres restants »       | `CupAccuracyChart`                                                                                                                                                                                                    |
| « Par adversaire » / « Par partenaire » | `MatchupTable`: « V–D », « Winrate », « Ma préc. », « Préc. adv. / part. », « Δ préc. », « Δ WR »                                                                                                                     |
| « Parties récentes »                    | Every finished match, newest first: date, opponents, « Victoire » / « Défaite », Elo change. Click → recap.                                                                                                           |

All sections except the Elo chart and « Records » start closed.

### EPIC 9: Hall of Fame

| View             | Where                             |
| ---------------- | --------------------------------- |
| `HallOfFamePage` | `/hall-of-fame`, « Hall of Fame » |

26 `HallOfFameCard`s (1 column on phone, 2 on desktop) in 6 tabs, each a top 3 from a single `GET /api/halloffame` (see [backend.md › Hall of Fame](backend.md#hall-of-fame)). Tabs and cards are described in one array, `HALL_OF_FAME_TABS` in `src/lib/hall-of-fame.ts`.

| Tab                   | Cards                                                                             |
| --------------------- | --------------------------------------------------------------------------------- |
| « Parties » (default) | Longest / shortest games, counters in one game, biggest Elo swing, biggest upsets |
| « Exploits »          | Best single-game accuracy, counters by one player, hits in a row, comebacks       |
| « Carrière »          | Highest Elo, win streaks, best evenings, counter accuracy, bounces per game       |
| « Duos »              | Best / worst duos (win rate and accuracy)                                         |
| « Face-à-face »       | Best / worst opponents (win rate and accuracy)                                    |
| « Hall of Shame »     | Losing streaks, misses in a row, worst evenings, lowest Elo                       |

The open tab is kept in `sessionStorage`, so coming back from a recap returns to it. Thresholds are shown as subtitles; duo and opponent values are differences in percentage points (« pts »). Rows open the match recap or the player page.

### EPIC 10: Navigation & home

- **Navigation** (`src/routes/+layout.svelte`): on phone, a bottom tab bar « Jouer », « Classement », « Historique », « Hall of Fame », and the « … » menu in the header for « Liste de soirée » and the theme; on desktop, all entries and the theme switch in the top bar. Both are hidden on the record page.
- **Home** (`HomePage`): « Nouvelle partie », the number of players on tonight's list, « Reprendre la partie #id » when a match has no winner yet, then four cards (Classement, Historique, Hall of Fame, Liste de soirée). Only the tapped card shows a spinner.

---

## 5. Known caveats

| #   | Caveat                                                                                                                                                    | Where                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | Per-player figures are keyed by **player name** (live accuracy, recap, grid, history stats): two players with the same name are merged.                   | record, recap, history      |
| 2   | The Elo chart starts at 1000 and adds stored variations; matches without one count as 0.                                                                  | [elo.md §7](elo.md#7-chart) |
| 3   | Hard-coded names: « Amine side » / « Robin side » (`SIDE_NAME`), the extras on the player page, `REGULAR_PLAYERS`.                                        | several                     |
| 4   | Leftovers: unused `p` import in `[...spa]/+page.svelte`, empty `src/lib/index.ts`.                                                                        | n/a                         |
| 5   | Many `any` types on the record page (`match`), which also keeps the legacy `$:` syntax.                                                                   | `MatchRecordPage`           |
| 6   | In `npm run dev` on a Windows drive under WSL, Vite doesn't see file changes: restart the dev server after editing.                                       | dev                         |
| 7   | « Score de défense » is only refreshed by `npm run backfill:elo` (see [backend.md › caveats](backend.md#9-known-caveats)), so it shows 0 for new players. | `PlayerPage`                |
| 8   | Re-running `npx shadcn-svelte add` on a component in `ui/` overwrites the style guide adjustments listed in §3.                                           | `src/lib/components/ui/`    |

---

## How to add a feature

### Checklist

1. **API first.** Check the endpoint exists in [backend.md §3](backend.md#3-endpoints); if not, add it ([backend.md › How to add a feature](backend.md#10-how-to-add-a-feature)) and its response type in `src/lib/types.ts`.
2. **Page.** Create `src/lib/pages/XxxPage.svelte` and add it to `routes` in `src/lib/router.ts` (lazy, `() => import(...)`, unless it is used mid-game). Use `:param` segments for ids and read them with the `params` prop.
3. **Load data** in `onMount` with `loading` / `loadError` flags; show `Skeleton`s while loading and `LoadError` on failure. Use `Promise.all` for several endpoints.
4. **Never import `$lib/server/*` or `$lib/prisma` in a page or component**: they are server-only.
5. **UI.** Read [STYLE_GUIDE.md](STYLE_GUIDE.md) first. Use the primitives in `components/ui/` and the project components of [§3](#3-ui-kit--design-system); tokens instead of raw colours; `SIDE_NAME` / `SIDE_CLASSES` for sides; `$lib/format` for numbers; `stat-colors.ts` for coloured stats. Reusable pieces go in `src/lib/components/app/`.
6. **Feedback.** Check `res.ok`; failed writes show `toast.error(...)`, successful ones a short `toast.success(...)` when the result isn't visible otherwise.
7. **Navigation.** `navigate()` / `goTo()` from `$lib/router`. Add an entry to `MAIN_NAV` or `MORE_NAV` in `components/app/nav.ts` if it's a main destination.
8. **Syntax.** Runes in new files.
9. **Document** the feature under its EPIC in [§4](#4-features-by-epic) and the route in [§2](#2-routing-table).

### Skeleton of a new page

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import Users from '@lucide/svelte/icons/users';
	import { goTo } from '$lib/router';
	import type { PlayerLeaderboard } from '$lib/types';
	import * as Card from '$lib/components/ui/card';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import LoadError from '$lib/components/app/stats/LoadError.svelte';

	let players = $state<PlayerLeaderboard[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	async function load() {
		loading = true;
		loadError = false;
		try {
			const res = await fetch('/api/player');
			if (!res.ok) throw new Error();
			players = await res.json();
		} catch {
			loadError = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-4 md:gap-6">
	<h1 class="flex items-center gap-2 font-display text-2xl font-bold">
		<Users class="size-6 text-primary" aria-hidden="true" />
		Titre de la page
	</h1>

	{#if loading}
		<Skeleton class="h-40 w-full rounded-xl" />
	{:else if loadError}
		<LoadError what="les joueurs" onRetry={load} />
	{:else}
		<Card.Root>
			<Card.Content class="flex flex-col">
				{#each players as player (player.id)}
					<button
						type="button"
						class="min-h-11 rounded-lg px-2 text-left hover:bg-muted"
						onclick={() => goTo(`/player/${player.id}`)}
					>
						{player.name}
					</button>
				{/each}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
```

Then in `src/lib/router.ts`: `'/xxx': () => import('./pages/XxxPage.svelte')` in `routes`.
