# Feature spec: Best-of series (BO3 … BO11)

> **For Claude Code.** This spec describes a new feature of the Beer Pong Tracker. Read it together with the existing docs: [README.md](../README.md), [glossary.md](../glossary.md), [backend.md](../backend.md), [frontend.md](../frontend.md), [elo.md](../elo.md), [rounds.md](../rounds.md) and [STYLE_GUIDE.md](../STYLE_GUIDE.md). Paths in those docs are relative to the project root; adjust the links above to wherever this file is saved.
>
> Implement it **phase by phase** (see [§11](#11-implementation-phases)). At the end of each phase, run `npm run check` and `npm run lint` and the Vitest suite, go through that phase's manual checklist, then stop and report before starting the next phase.

---

## 1. Summary

Today, every match changes Elo as soon as it ends. With this feature, two teams can instead play a **series** in a "best of N" format (BO3, BO5, BO7, BO9 or BO11). The first team to win `(N + 1) / 2` games wins the series.

- Each game of a series is an ordinary `Match`. It is recorded exactly like a single match today: same record page, same rounds and counters, same « Fin de partie » and « Fin rapide ».
- **Elo changes only once, when the series ends.** The winning team gains and the losing team loses, using a formula that takes into account both the games score and the cups left in each game.
- A team can **forfeit** the series (« Abandonner la série »). The series then ends straight away and the other team wins.
- Every existing statistic (win rate, matches played, accuracy, matchups, Hall of Fame…) keeps counting **each game individually**. Series-specific statistics are planned for later and are **out of scope** here.
- Single matches (what this spec calls "BO1") work exactly as they do today.

---

## 2. Vocabulary

Add these entries to `glossary.md` as part of Phase 5.

| Term (code)                            | UI label                       | Definition                                                                                                                                                                       |
| -------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Series** (`Series`)                  | « Série », « BO3 »             | A set of games between the same two teams, won by the first team to win `(bestOf + 1) / 2` games.                                                                                |
| **Format** (`bestOf`)                  | « Format », « BO3 » … « BO11 » | Odd integer from 3 to 11. A single match is shown as « BO1 » on the setup page but is **not** stored as a series.                                                                |
| **Game** (`Match` with a `seriesId`)   | « Partie 2/3 »                 | One match of a series. `gameNumber` starts at 1. The label is « Partie {gameNumber}/{bestOf} ».                                                                                  |
| **Series team** (`team` = `1` \| `2`)  | the players' names             | The two fixed rosters of a series. Team 1 is the side picked as « Amine side » at setup. This is **not** the same thing as side A / B, because the sides swap every game (§3.3). |
| **Games needed** (`winsNeeded`)        | n/a                            | `(bestOf + 1) / 2`: 2 for a BO3, 3 for a BO5, … 6 for a BO11.                                                                                                                    |
| **Series score**                       | « 2–1 »                        | Number of finished games won by each team.                                                                                                                                       |
| **Forfeit** (`forfeit`, `forfeitedBy`) | « Abandon », « par forfait »   | A team gives up the series before it is decided. The other team wins the series.                                                                                                 |

⚠ « Manche » already means a **round** ([rounds.md](../rounds.md)). Never use « Manche » for a game of a series.

---

## 3. Rules

### 3.1 Format and creation

- The setup page gets a « Format » control with the options BO1, BO3, BO5, BO7, BO9 and BO11. BO1 is the default.
- With BO1, setup creates a single match exactly as it does today, through `POST /api/match`.
- With BO3 or more, setup creates a `Series` (teams, format) and its **game 1** in a single request. It then opens the record page of game 1.

### 3.2 Rosters

- The two rosters are fixed when the series is created and never change.
- A player can't be in both teams. This check is done by the API (`400`), and is guaranteed by the database through the primary key of `SeriesPlayer` (§4).

### 3.3 Sides swap every game

| Game           | Side A (« Amine side », blue) | Side B (« Robin side », red) |
| -------------- | ----------------------------- | ---------------------------- |
| odd (1, 3, …)  | team 1                        | team 2                       |
| even (2, 4, …) | team 2                        | team 1                       |

Put this mapping in **one** helper, `teamOnSide(gameNumber, side)` / `sideOfTeam(gameNumber, team)`, and use only that helper everywhere. Inside a game, side colours stay as they are today: blue is side A, red is side B. On the series-level screens, team 1 uses the side A colour and team 2 uses the side B colour (the colours of game 1). Team labels always show the players' names (STYLE_GUIDE §7), so the colour swap between games can't cause confusion.

### 3.4 Balls per round and who starts

- `numberOfShotByMatch` is chosen for **each game**. Game 1 takes the value from setup. Each following game asks for it again, starting from the previous game's value (§8.4).
- Who starts a game is decided the same way as today: « Qui commence ? », and the first recorded shot decides ([rounds.md §2](../rounds.md#2-who-shoots-first)).

### 3.5 Ending a game

- « Fin de partie » and « Fin rapide » work unchanged for every game.
- Ending a game inside a series **never changes Elo**. The game's `eloVariationTeamA/B` stay `null`.
- The game is marked `FINISHED` and the `Statistics` rows of its players are refreshed as today. Wins, losses and matches played keep counting games.
- If the winning team now has `winsNeeded` wins, the series ends, in the **same transaction** as the game: the series becomes `FINISHED` and Elo is applied (§5).

### 3.6 Next game

- While the series is `ONGOING` and none of its games is `ONGOING`, the scorer can start the next game: « Partie suivante ».
- At most one game of a series is `ONGOING` at any time.

### 3.7 Reopening the last game

This is for correcting a wrong winner while the series is still undecided.

- It is only allowed while the series is `ONGOING`.
- It targets the finished game with the highest `gameNumber`.
- If a later game already exists:
  - with no shots: it is deleted, along with its side rows;
  - with shots: the request is refused with `409` (« La partie suivante a déjà commencé »).
- The reopened game goes back to `status = 'ONGOING'`, `winnerA = winnerB = false` and remaining cups `null`. Then the `Statistics` rows of every series player are refreshed.
- A **finished** series can't be reopened. That is out of scope.

### 3.8 Forfeit

- « Abandonner la série » can be used at any time while the series is `ONGOING`, even before game 1 has ended. It needs a confirmation, and the scorer picks **which team gives up**.
- If a game is in progress when the series is abandoned:
  - with no shots: it is deleted;
  - with shots: it gets `status = 'ABANDONED'`. It doesn't count in matches played, wins or losses (those only count `FINISHED`), but its shots still count towards accuracy, the same way unfinished matches already do today.
- The series becomes `FINISHED`, with `forfeit = true`, `forfeitedBy = <team>`, `winnerTeam = <other team>` and `endedAt = now()`. Elo is applied with the forfeit rule (§5.3).

---

## 4. Data model

### 4.1 Prisma schema

```prisma
model Series {
  id                Int            @id @default(autoincrement())
  createdAt         DateTime       @default(now())
  endedAt           DateTime?      // set when status becomes FINISHED
  bestOf            Int            // 3, 5, 7, 9 or 11
  status            String         @default("ONGOING") // ONGOING | FINISHED
  winnerTeam        Int?           // 1 | 2, null while ONGOING
  forfeit           Boolean        @default(false)
  forfeitedBy       Int?           // 1 | 2 when forfeit
  eloVariationTeam1 Int?           // set when the series ends
  eloVariationTeam2 Int?
  players           SeriesPlayer[]
  games             Match[]
}

model SeriesPlayer {
  seriesId Int
  playerId Int
  team     Int     // 1 | 2
  series   Series  @relation(fields: [seriesId], references: [id])
  player   Player  @relation(fields: [playerId], references: [id])

  @@id([seriesId, playerId]) // a player can't be in both teams
}

// model Match: new columns
seriesId           Int?
gameNumber         Int?     // 1-based, set when seriesId is set
teamARemainingCups Int?     // stored for EVERY match ended from now on (single or series)
teamBRemainingCups Int?
series             Series?  @relation(fields: [seriesId], references: [id])
```

Also add the back-relation `seriesPlayers SeriesPlayer[]` on `Player`.

Notes:

- Keep the project's conventions: status and team values are plain strings or integers, not enums, and every foreign key is `ON DELETE RESTRICT`.
- `Match.status` gains a third value, `ABANDONED` (§3.8). Update the glossary's status table.
- Remaining cups are now stored on **every** match ended through `POST /api/match/:id/end`, for both single matches and series games. Two things need them: the series margin (§5.2), and `backfill:elo`, which will then be able to reproduce « Fin rapide » results (this fixes backend caveat 6 for new matches). Old matches keep `null`.
- No data migration is needed: every existing match stays a single match (`seriesId = null`).

Migration name: `add_series`.

### 4.2 Types (`src/lib/types.ts`)

Add the following (exact field names are up to you, but keep them consistent):

- `SeriesSummary`: `{ id, bestOf, status, createdAt, endedAt, winnerTeam, forfeit, forfeitedBy, team1: PlayerRef[], team2: PlayerRef[], score: { team1, team2 }, eloVariationTeam1, eloVariationTeam2, currentGameId: number | null }`.
- `SeriesGame`: `{ id, gameNumber, status, createdAt, numberOfShotByMatch, winnerA, winnerB, teamARemainingCups, teamBRemainingCups, teamOnA: 1 | 2 }`.
- `SeriesFull`: `SeriesSummary & { games: SeriesGame[] }`.
- `MatchFull` gains `series: { id, bestOf, gameNumber, status, score: { sideA, sideB } } | null`. The score is the series score seen from **this game's sides** (the team on side A on the left), so the scoreboard can show it directly.
- `PlayerDetail.recentMatches` becomes a union `RecentEntry`:
  - `{ kind: 'match', id, createdAt, opponents, won, eloVariation }`, i.e. today's shape plus `kind`;
  - `{ kind: 'series', id, endedAt, bestOf, score: { own, opponent }, forfeit, opponents, won, eloVariation }`.

---

## 5. Elo

### 5.1 When

Elo changes **once per series**, in the transaction that sets the series to `FINISHED`. Two things trigger it: the game that gives a team `winsNeeded` wins, or a forfeit. Games inside a series never change Elo.

### 5.2 Formula

The formula keeps the structure from [elo.md §3](../elo.md#3-formula). Only the margin and the length factor are new.

```
winsNeeded    = (bestOf + 1) / 2
teamElo       = average(current elo of the team's players)          // at the moment the series ends
expected      = 1 / (1 + 10 ^ ((opponentTeamElo − teamElo) / 400))
outcome       = 1 for the winning team, 0 for the other

gamesMargin   = (winnerWins − loserWins) / winsNeeded                // 0 … 1
cupsDiff      = Σ over the FINISHED games of (winner team's cups left − loser team's cups left)
cupsMargin    = clamp(cupsDiff / (10 × finishedGames), 0, 1)        // 0 if no finished game
margin        = 0.5 × gamesMargin + 0.5 × cupsMargin
multiplier    = 0.6 + 0.4 × margin
lengthFactor  = √bestOf                                              // 1.73 for a BO3 … 3.32 for a BO11
variation     = round(lengthFactor × K × (outcome − expected) × multiplier), K = 120

singles       = team's net change if the FINISHED games had been single matches, replayed in order
                from the same ratings (calculateMatchElo, ratings updated after each game)
final         = max(variation, singles) for the winner, min(variation, singles) for the loser
```

- Each game's cups left are the remaining cups stored on that game (§4.1). Use `sideOfTeam(gameNumber, team)` to know whether a team's cups are `teamARemainingCups` or `teamBRemainingCups`.
- `cupsDiff` is **signed from the winner's point of view** (unlike single matches, which use an absolute value) and is clamped at 0. A team that wins the series while losing on cups gets no cup bonus.
- **Ratings used:** each player's Elo at the moment the series ends. Nothing changes a player's Elo during the series unless they also play some other match at the same time. Using the ratings at the end is what `backfill:elo` will reproduce, since it replays the series at its end date (§5.4).
- **Length factor:** a longer series is a stronger result, so its swing is multiplied by `√bestOf`. The square root keeps long series heavy without letting one series outweigh a whole season: a BO11 is worth about 3 clear single-match wins, not 11. A BO1 would get ×1, i.e. exactly a single match.
- **Singles floor:** a series never counts for less than its games would have as single matches. Without it, an underdog who wins a BO3 2–1 could gain less than with three single matches (the expected loss costs little, each upset win pays a lot, and a 2–1 lowers the margin). In the even-team examples of §5.4 the series value is already bigger, so the floor changes nothing there.
- The variation is stored in `Series.eloVariationTeam1/2` and added to every player of that team, as today.

### 5.3 Forfeit rule

For a forfeit, **`margin = 1`** (multiplier 1), whatever the score at that point. The length factor still applies. This way, forfeiting can never reduce the points a team loses. `expected` and `outcome` are computed the usual way.

### 5.4 Worked examples (K = 120, both teams at 1000, so expected = 0.5; BO3 × √3 ≈ 1.732, BO5 × √5 ≈ 2.236)

| Situation                                       | gamesMargin | cupsMargin     | margin | multiplier | Winners / losers |
| ----------------------------------------------- | ----------- | -------------- | ------ | ---------- | ---------------- |
| BO3 won 2–0, games won by 10–0 and 10–0         | 1           | 20 / 20 = 1    | 1      | 1.00       | +104 / −104      |
| BO3 won 2–0, cup differences +3 and +5          | 1           | 8 / 20 = 0.4   | 0.7    | 0.88       | +91 / −91        |
| BO3 won 2–1, cup differences +4, −2, +3         | 0.5         | 5 / 30 = 0.167 | 0.333  | 0.733      | +76 / −76        |
| BO5 won 3–2, cup differences +1, −5, +2, −3, +1 | 0.333       | −4 → 0         | 0.167  | 0.667      | +89 / −89        |
| BO5, team 2 forfeits at 1–0 for team 2          | n/a         | n/a            | 1      | 1.00       | +134 / −134      |

Put these examples in the Vitest suite.

### 5.5 Where the code goes

- Move the Elo maths into `src/lib/server/elo.ts`: `expectedScore`, `calculateMatchElo` (the current formula, moved without any behaviour change) and `calculateSeriesElo`. `POST /api/match/:id/end` and the series endpoints import from there.
- Put the series rules in `src/lib/server/series.ts` as **pure** functions with no Prisma access: `winsNeeded`, `teamOnSide`, `sideOfTeam`, `seriesScore(games)`, `isDecided`, `seriesMargin`. Add Prisma-backed helpers next to them (`finishSeries(tx, seriesId, …)`) so the end endpoint and the forfeit endpoint share one code path.
- `scripts/backfill-elo.js` can't import `$lib` (backend caveat 7): copy the series formula into it and add a comment on both sides saying they must change together.

### 5.6 `backfill:elo`

Change the replay so it walks a single chronological list of events:

- every `FINISHED` match **with `seriesId = null`**, at its `createdAt` (as today);
- every `FINISHED` series, at its `endedAt`, applying `calculateSeriesElo` and rewriting `eloVariationTeam1/2`.

Games inside a series are not replayed on their own. Their `eloVariationTeamA/B` must stay `null`. For remaining cups, use the stored `teamARemainingCups/teamBRemainingCups` when they are set, and fall back to computing them from the shots as today. The statistics recomputation at the end stays unchanged.

---

## 6. Statistics and existing features

| Area                                                                             | Behaviour                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Statistics` (matches played, wins, losses, accuracy, bounces, counter accuracy) | Unchanged: every game counts as a match. `upsertPlayerStatistics` runs at each game end, after a reopen (§3.7) and after a forfeit (§3.8).                                                                                            |
| Leaderboard                                                                      | Unchanged.                                                                                                                                                                                                                            |
| Matchups                                                                         | Unchanged: games count individually.                                                                                                                                                                                                  |
| Hall of Fame                                                                     | No new category. « Plus grand choc Elo » reads `Match.eloVariationTeamA`, which is `null` for series games, so series are excluded automatically. Make sure the query skips `null` variations. Other categories count games as today. |
| Cup accuracy, clutch                                                             | Unchanged, every shot counts.                                                                                                                                                                                                         |
| `backfill:rounds`, « Recalculer les manches »                                    | Work per game, unchanged.                                                                                                                                                                                                             |
| `delete:ongoing`                                                                 | Also deletes every `ONGOING` series with all its games (whatever their status), their shots, side rows and `SeriesPlayer` rows. Delete in an order that respects the `RESTRICT` foreign keys.                                         |

### 6.1 Fix the definition of "finished" (glossary caveat, backend caveat 13)

Every place that decides whether a match is finished must use `status = 'FINISHED'`, not `winnerA || winnerB`. At least these:

- `GET /api/match?finished`
- `GET /api/player/:id` (recent matches, live counts)
- `HistoryPage`
- the home page's resume detection (use `status = 'ONGOING'`)

Remove the caveat from the docs once this is done.

---

## 7. API

All new endpoints follow [backend.md §10](../backend.md#10-how-to-add-a-feature):

- Errors are `json({ error }, { status })`, with error messages in French.
- Writes that must stay consistent use `prisma.$transaction`.
- Changes of status use `updateMany … where status = 'ONGOING'`, so that two simultaneous calls can't both apply. This is the same guard the end endpoint already uses.

### 7.1 New endpoints

| Method & path                  | Body / query                                                                | Response                                                                                             | Errors                                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/series`             | `{ teamAmine: string[], teamRobin: string[], bestOf, numberOfShotByMatch }` | `201`, `{ series: SeriesSummary, matchId }` (game 1, team 1 = `teamAmine` on side A)                 | `400`: empty team, same player in both teams, `bestOf` not an odd integer from 3 to 11, `numberOfShotByMatch` not an integer ≥ 1 |
| `GET /api/series`              | `?status=ONGOING\|FINISHED` (optional)                                      | `SeriesFull[]`, newest first                                                                         | `400`: bad status                                                                                                                |
| `GET /api/series/:id`          | n/a                                                                         | `SeriesFull`                                                                                         | `400`, `404`                                                                                                                     |
| `GET /api/series/:id/shots`    | n/a                                                                         | `(ShotRecap & { matchId, gameNumber })[]` for every game, ordered by game then `createdAt`           | `400`, `404`                                                                                                                     |
| `POST /api/series/:id/games`   | `{ numberOfShotByMatch }`                                                   | `201`, `{ matchId }`, the next game with its sides swapped (§3.3)                                    | `400`, `404`, `409`: series finished or a game already ongoing                                                                   |
| `POST /api/series/:id/reopen`  | n/a                                                                         | `{ matchId }` of the reopened game                                                                   | `404`, `409`: series finished, no finished game, or next game already has shots                                                  |
| `POST /api/series/:id/forfeit` | `{ forfeitingTeam: 1 \| 2 }`                                                | `{ series: SeriesSummary }`                                                                          | `400`, `404`, `409`: already finished                                                                                            |
| `GET /api/ongoing`             | n/a                                                                         | `{ matches: MatchFull[] (status ONGOING, seriesId null), series: SeriesSummary[] (status ONGOING) }` | n/a                                                                                                                              |

### 7.2 Changed endpoints

| Endpoint                  | Change                                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/match/:id/end` | Always stores `teamARemainingCups/teamBRemainingCups` (after clamping). If the match has a `seriesId`: no Elo; in the same transaction, if the series is now decided, call `finishSeries`. Response adds `series: { id, status, score } \| null`. Single matches: behaviour unchanged, apart from storing the cups.                           |
| `POST /api/match`         | Also refuses the same player on both sides (`400`) (backend caveat 10, for free).                                                                                                                                                                                                                                                             |
| `GET /api/match`          | `finished` uses `status = 'FINISHED'`. Add `?standalone=1` to exclude series games, and use it from the history page.                                                                                                                                                                                                                         |
| `GET /api/match/:id`      | Adds `series` (§4.2).                                                                                                                                                                                                                                                                                                                         |
| `GET /api/player/:id`     | `recentMatches` returns `RecentEntry[]`: single finished matches as `kind: 'match'` and finished series the player was in as `kind: 'series'` (with that team's `eloVariation`, score from the player's point of view, and `forfeit`). Games of a series are **not** listed on their own. Live wins, losses and accuracy keep counting games. |

---

## 8. Front end

Follow [frontend.md › How to add a feature](../frontend.md#how-to-add-a-feature) and the STYLE_GUIDE:

- tokens only, lucide icons, no emoji;
- French copy using « tu »;
- `$lib/format` for numbers;
- `ResponsiveSheet` / `AlertDialog` for dialogs;
- skeletons and `LoadError` for loading states;
- runes in every new file.

### 8.1 Match setup (`MatchSetupPage`)

- A « Format » field placed before « Nombre de balles »: a toggle-group with `BO1 · BO3 · BO5 · BO7 · BO9 · BO11`, default BO1. It may wrap onto two lines at 360px; touch targets must be ≥ 44px.
- With BO ≥ 3, call `POST /api/series` and then `goTo('/match/{matchId}/record')`. The submit button stays « Valider » (or the page's current primary label).

### 8.2 Record page: scoreboard

- If `match.series` is set, add **one compact line** to the `Scoreboard`, below or next to the « Partie #id · Manche n » title: `BO3 · Partie 2/3`, plus the series score `1–0` aligned with the sides (side A's wins on the left).
- Try small LED digits for the series score: `font-led text-led` at about 20px, with the ghost `8` layer. If that makes the header noticeably taller on a 360px phone, fall back to Barlow Condensed `text-sm tabular-nums`. **The header must not grow by more than about 20px.**
- Nothing else changes on the record page.

### 8.3 End of a game

- `EndMatchSheet`: unchanged for single matches. For a series game, add a ghost/destructive link at the bottom, « Abandonner la série », which opens the forfeit dialog (§8.6).
- After a successful end, the page goes to the game recap as today.

### 8.4 Game recap (`MatchRecapPage`) inside a series

Add a series banner at the top (`Card`, neutral):

- Title: `BO3 · Partie 2/3`. Series score shown with the team labels (players' names and team colours, §3.3). Link « Voir la série » → `/series/:id`.
- Actions, depending on the state:

| State                                          | Actions                                                                                                                                                                                                                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Series ongoing, no game ongoing                | primary « Partie suivante » → sheet « Partie {n}/{bestOf} » with the `Stepper` « Nombre de balles » (default: this game's value, minimum: the size of the bigger team) and « Démarrer ». Calls `POST /api/series/:id/games`, then `goTo('/match/{matchId}/record')`. |
| This is the last finished game, series ongoing | secondary « Rouvrir la partie » (confirmation `AlertDialog`: « La partie repassera en cours et son résultat sera effacé. »). Calls `/reopen`, then goes to the record page.                                                                                          |
| Series finished                                | « Victoire de Ken & Noé 2–1 » (or « … par forfait »), with the Elo change of each team (green / rose, signed).                                                                                                                                                       |

- `SideRecapCard`: for a series game, `eloVariation` is `null`. Show no Elo change there; the banner carries it.

### 8.5 Series page (new, `/series/:id`, `SeriesPage`)

Put this page in the main bundle, not lazy-loaded: it is used between games, and has no charts.

| Block                    | Content                                                                                                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header                   | `h1` « Série #id » with a lucide icon (`swords` or `trophy`), format badge `BO5`, status badge (« En cours » / « Victoire » / « par forfait »), date.                                                                                                                           |
| Score                    | Both teams side by side, with team colour bar and names, series score in LED `led-md`, Elo change per team once the series is finished.                                                                                                                                         |
| Team cards               | Same layout as `SideRecapCard`, but over **all shots of all games**: « Tirs », « Verres rentrés », « Précision », « Précision de contre », « Rebonds », with per-player lines. Reuse or generalise `SideRecapCard`. Group shots by `playerId`, not by name (frontend caveat 1). |
| Games                    | One row per game: « Partie 1 », winner label, cups left (« 3 – 0 »), each team's accuracy in that game, and a status badge for ongoing or abandoned games. Click → `/match/:id/recap`, or `/match/:id/record` if the game is ongoing.                                           |
| Actions (series ongoing) | « Reprendre la partie » if a game is ongoing, otherwise « Partie suivante » (same sheet as §8.4); « Rouvrir la dernière partie » when allowed; « Abandonner la série » (§8.6).                                                                                                  |

Data: `GET /api/series/:id` and `GET /api/series/:id/shots`, fetched in parallel with `Promise.all`.

### 8.6 Forfeit dialog

An `AlertDialog` titled « Abandonner la série ? ». It has two side buttons to pick **which team gives up** (« Ken & Noé abandonne »), the text « L'autre équipe remporte la série et l'Elo est mis à jour. Cette action est définitive. », and a ghost « Annuler ». The destructive confirmation is the team button itself. On success: a toast, then `goTo('/series/:id')`.

### 8.7 Home: « Reprendre »

- Replace the current « Reprendre la partie #id » action with a secondary **« Reprendre »** button. It is shown only when `GET /api/ongoing` returns at least one item, and its badge shows how many.
- The button opens a `ResponsiveSheet` titled « Parties en cours » listing:
  - single matches: « Partie #12 » with both sides' labels;
  - series: « BO3 · Partie 2/3 » with the series score and both teams.
- Tapping an item opens the record page of its ongoing game, or `/series/:id` when the series is between two games.

### 8.8 History (`HistoryPage`)

- A finished series appears as **one card** in the evening of its **first game** (`series.createdAt`, noon to noon as today).
- The card shows: time, `BO3` badge, both teams, « Victoire de Ken & Noé 2–1 » (and « par forfait » when it applies), with a trophy in the winner's colour.
- Tapping the card expands it (`Collapsible`) to list its games (« Partie 1 · Victoire de … »), each linking to its recap, plus a « Voir la série » link.
- Series games are **not** listed as separate match cards (`GET /api/match?finished=1&standalone=1` plus `GET /api/series?status=FINISHED`). The per-evening stats table keeps counting every game individually, grouped by each game's own date.

### 8.9 Player page (`PlayerPage`)

- **« Parties récentes »:** a series is **one row**: date, `BO3` badge, opponents, « Victoire 2–1 » / « Défaite 1–2 » (with « forfait » when it applies), Elo change. Click → `/series/:id`.
- **Elo chart (`EloChart`):** each `RecentEntry` is one point. Series points use a **different colour and are always visible**: `--foreground` (neutral, no meaning attached), with a slightly bigger marker. Single-match points keep the current behaviour. The tooltip of a series point reads « BO3 · Victoire 2–1 », plus the opponents and the change.
- The stat tiles are unchanged, since they count games.

### 8.10 Routing

Add `'/series/:id': SeriesPage` to `src/lib/router.ts`, with no lazy loading.

---

## 9. Edge cases to handle

| Case                                                         | Expected                                                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Two « Terminer » calls on the deciding game at the same time | Only one ends the game and the series. The other gets `409`, and the page goes to the recap (existing behaviour).                |
| « Partie suivante » tapped twice                             | The second call gets `409`, because a game is already ongoing.                                                                   |
| Forfeit while another tab ends the deciding game             | Whichever comes first wins. The other gets `409`.                                                                                |
| Forfeit before any game finished                             | Allowed. `cupsMargin` isn't used (margin = 1).                                                                                   |
| Undo shot (« Défaire ») in a series game                     | Unchanged.                                                                                                                       |
| Reopen when the next game exists with no shots               | The next game is deleted, then the last game is reopened.                                                                        |
| Reopen when the next game has shots                          | `409` « La partie suivante a déjà commencé ».                                                                                    |
| `ABANDONED` game                                             | Hidden from « Reprendre ». Shown on the series page with an « Abandonnée » badge. Excluded from matches played, wins and losses. |
| Players of different team sizes (1 vs 2)                     | Allowed, as today. Average team Elo.                                                                                             |

---

## 10. Tests

### 10.1 Vitest (new)

- Add `vitest` as a dev dependency and an `npm run test` script. Test **pure functions only**, with no database.
- `src/lib/server/series.test.ts`:
  - `winsNeeded` for 3 … 11;
  - `teamOnSide` / `sideOfTeam` for games 1 to 4;
  - `seriesScore` and `isDecided`, including a BO5 at 2–2;
  - `seriesMargin`, including a negative `cupsDiff` clamped to 0 and the forfeit rule.
- `src/lib/server/elo.test.ts`:
  - the single-match examples of [elo.md §4](../elo.md#4-worked-examples), to prove the move changed nothing;
  - the series examples of §5.4.

### 10.2 Manual checklist

1. BO1 setup → identical to today. Elo changes at the end, and the remaining cups are now stored.
2. BO3 setup → game 1 opens. The scoreboard shows `BO3 · Partie 1/3` and `0–0`. The header is barely taller.
3. End game 1 → recap with the series banner. Nobody's Elo changed. The leaderboard's « Parties » went up by 1.
4. « Partie suivante » with a different number of balls → game 2 opens with the **sides swapped** (team 1 now on « Robin side », red).
5. End game 2 so that team 1 wins 2–0 → the series is finished and Elo is applied once, matching §5.2 (check by hand).
6. BO3: 1–0, then « Rouvrir la partie » on game 1 → game 1 is ongoing again and its result is gone. Statistics are refreshed.
7. BO3: 1–0, start game 2, record one shot, then try to reopen game 1 → refused.
8. BO5: forfeit during game 3 with shots → that game is `ABANDONED`, and Elo is applied with multiplier 1.
9. Home « Reprendre » lists an ongoing single match and an ongoing series, and each item opens the right screen.
10. History: the series is one card that expands to show its games. No duplicate match cards.
11. Player page: one row per series, and the series point on the Elo chart is in the other colour with the right tooltip.
12. Hall of Fame « Plus grand choc Elo » contains no series game.
13. `npm run backfill:elo` on a copy of the database: ratings come out identical to before running it (series replayed at their end date, stored cups used).
14. `npm run delete:ongoing` removes an ongoing series and all its games.
15. A 360px phone: no horizontal page scroll on the setup, record, recap, series, history and player pages.

---

## 11. Implementation phases

Each phase must build and pass `npm run check`, `npm run lint` and `npm run test` before moving on.

| Phase                       | Content                                                                                                                                                                                                                                                                                                                                                                         | Done when                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **0. "Finished" fix**       | §6.1                                                                                                                                                                                                                                                                                                                                                                            | Nothing uses `winnerA \|\| winnerB` to mean finished any more. The history and player page show the same matches as before. |
| **1. Model and pure logic** | Prisma schema and migration `add_series` (§4.1), types (§4.2), `src/lib/server/elo.ts` (move with no behaviour change), `src/lib/server/series.ts` pure functions, Vitest setup and tests (§10.1)                                                                                                                                                                               | Migration applies on a copy of the production database. Tests are green. The app behaves exactly as before.                 |
| **2. API and scripts**      | Endpoints of §7, `finishSeries`, Elo application, statistics refresh, storing remaining cups, `backfill:elo` (§5.6), `delete:ongoing` (§6)                                                                                                                                                                                                                                      | Checklist items 5–8, 13 and 14 pass using `curl`.                                                                           |
| **3. Match screens**        | Setup format (§8.1), scoreboard line (§8.2), end sheet link (§8.3), game recap banner and « Partie suivante » sheet (§8.4), forfeit dialog (§8.6), series page (§8.5), home « Reprendre » (§8.7), route (§8.10)                                                                                                                                                                 | Checklist items 1–9 and 15.                                                                                                 |
| **4. Stats screens**        | History (§8.8), player page recent matches and Elo chart (§8.9), Hall of Fame check (§6)                                                                                                                                                                                                                                                                                        | Checklist items 10–12 and 15.                                                                                               |
| **5. Docs**                 | Update `glossary.md` (§2, `ABANDONED`, remove the "finished" caveat), `backend.md` (schema, endpoints, migrations, scripts, features, caveats), `frontend.md` (routing table, components, EPICs 3–8 and 10, caveats), `elo.md` (new section "Series", backfill changes), `README.md` (one sentence in "The application in one paragraph" and `npm run test` under "Running it") | The docs describe the code as it is.                                                                                        |

---

## 12. Out of scope (later)

- Series statistics: series played, series win rate, series matchups, a series column on the leaderboard.
- Hall of Fame categories for series, and including series in « Plus grand choc Elo ».
- Typing a whole series result directly (quick end of a series).
- Reopening a finished series.
- Changing rosters during a series.

## 13. Known caveats this feature introduces

- The series Elo formula is copied in `scripts/backfill-elo.js`. Change both together.
- A series appears in the history evening of its first game, but the per-evening stats table counts its games by their own date. A series played across noon can therefore be split between two evening tables.
- Series games count in win rate as individual wins and losses, while Elo only moves per series. A player can win more games than the opponent and still lose Elo, by losing the series. This is intended.
