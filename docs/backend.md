# Backend documentation

JSON API written as SvelteKit `+server.ts` endpoints in `src/routes/api/`, backed by PostgreSQL through Prisma 6. Domain vocabulary is defined in [glossary.md](glossary.md).

- [1. Architecture](#1-architecture)
- [2. Database schema](#2-database-schema)
- [3. Endpoints](#3-endpoints)
- [4. Authentication & authorization](#4-authentication--authorization)
- [5. Code layers](#5-code-layers)
- [6. Migrations](#6-migrations)
- [7. Scripts](#7-scripts)
- [8. Main features explained](#8-main-features-explained)
- [9. Known caveats](#9-known-caveats)
- [10. How to add a feature](#10-how-to-add-a-feature)

---

## 1. Architecture

### System view

```mermaid
flowchart LR
    subgraph Browser
        SPA["Client-side app<br/>sv-router + src/lib/pages"]
    end
    subgraph Server["Node server (adapter-node, build/)"]
        SPAROUTE["src/routes/[...spa]<br/>(ssr = false, serves the app shell)"]
        API["API endpoints<br/>src/routes/api/**/+server.ts"]
        LIB["src/lib/server/*<br/>matchups, rounds, whitelist"]
        PRISMA["PrismaClient<br/>src/lib/prisma.ts"]
        WL[("whitelist<br/>in memory")]
    end
    DB[("PostgreSQL<br/>DATABASE_URL")]
    SCRIPTS["scripts/*.js<br/>(npm run …)"]

    SPA -- "any page URL" --> SPAROUTE
    SPA -- "fetch('/api/...')<br/>JSON, no auth" --> API
    API --> LIB
    API --> PRISMA
    LIB --> PRISMA
    LIB --> WL
    PRISMA --> DB
    SCRIPTS -- "own PrismaClient" --> DB
```

Pages and API are served by the same process and origin: no CORS, no base URL.

### Request lifecycle

```mermaid
sequenceDiagram
    participant C as Page (browser)
    participant E as +server.ts handler
    participant H as src/lib/server helper
    participant P as Prisma client
    participant DB as PostgreSQL

    C->>E: fetch('/api/...', JSON body)
    E->>E: parse body / params, light checks
    alt invalid input (some endpoints)
        E-->>C: 400 { error }
    end
    opt shared logic
        E->>H: computeMatchupsForPlayer / recalculateRounds / whitelist
        H->>P: queries
    end
    E->>P: findMany / create / update / $transaction / $queryRaw
    P->>DB: SQL
    DB-->>P: rows
    E-->>C: json(data)
```

There is no `hooks.server.ts`, no middleware and no validation library.

### Configuration

| Setting                 | Where                                                  | Default                                                                   |
| ----------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------- |
| DB connection           | `DATABASE_URL` env var, read by `prisma/schema.prisma` | none, required                                                            |
| HTTP port (prod)        | `PORT` env var, read by adapter-node                   | `3000`                                                                    |
| Adapter                 | `svelte.config.js`                                     | `@sveltejs/adapter-node`, output `build/`                                 |
| Prisma client           | `src/lib/prisma.ts`                                    | one `new PrismaClient()` for all handlers                                 |
| Default whitelist       | `src/lib/server/whitelist.ts`                          | Robin, Amine, Lucas, Sandro, Richard, Ken, MJ                             |
| Hall of Fame thresholds | `src/lib/constants.ts`                                 | `MIN_GAMES_FOR_CAREER_STAT = 5`, `MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY = 8` |

---

## 2. Database schema

`prisma/schema.prisma` is the source of truth. All ids are auto-increment integers.

```mermaid
erDiagram
    Player ||--o{ MatchTeamA : "playerId"
    Player ||--o{ MatchTeamB : "playerId"
    Player ||--o{ Shot : "playerId"
    Player ||--o| Statistics : "playerId"
    Match  ||--o{ MatchTeamA : "matchId (teamAmineSide)"
    Match  ||--o{ MatchTeamB : "matchId (teamRobinSide)"
    Match  ||--o{ Shot : "matchId"

    Player {
        int id PK
        string name
        int elo "default 1000"
    }
    Match {
        int id PK
        datetime createdAt "default now()"
        boolean winnerA
        boolean winnerB
        string status "ONGOING (default) | FINISHED"
        int eloVariationTeamA "nullable, set at the end"
        int eloVariationTeamB "nullable, set at the end"
        int numberOfShotByMatch "balls per round, default 2, -1 = legacy"
    }
    MatchTeamA {
        int matchId PK, FK
        int playerId PK, FK
    }
    MatchTeamB {
        int matchId PK, FK
        int playerId PK, FK
    }
    Shot {
        int id PK
        datetime createdAt "default now()"
        int matchId FK
        int playerId FK
        boolean hit
        int cup "nullable, null on a miss"
        int bounceCup "nullable, 2nd cup of a bounce"
        string team "A | B (shooter's side)"
        int sequence "order within the side, default 0"
        int round "default -1 = no round"
        boolean isCounter "default false"
    }
    Statistics {
        int playerId PK, FK
        float accuracy "0..1"
        int matchesPlayed
        int wins
        int losses
        int bounceShots
        float opponentsAccuracyDiff "0..1, backfill only"
        float counterAccuracy "0..1"
    }
```

### Notes on the schema

| Point            | Detail                                                                                                                                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sides            | Two join tables, `MatchTeamA` (side A, « Amine ») and `MatchTeamB` (side B, « Robin »). On `Match` the relations are named `teamAmineSide` and `teamRobinSide`. Composite PK `(matchId, playerId)`: a player can't be twice on one side, but nothing stops them being on **both** sides. |
| Winner           | Two booleans, `winnerA` / `winnerB`, both `false` until the match ends.                                                                                                                                                                                                                  |
| `status`, `team` | Free strings, not enums.                                                                                                                                                                                                                                                                 |
| Elo history      | `eloVariationTeamA/B`: what each player of the side gained or lost. Every player of a side gets the same value (see [elo.md](elo.md)).                                                                                                                                                   |
| Rounds           | `Shot.round` and `Shot.isCounter` are written by the record page and can be recomputed (see [rounds.md](rounds.md)). `Match.numberOfShotByMatch = -1` marks a legacy match whose shots all have `round = -1`.                                                                            |
| `Statistics`     | One row per player, a **cache** of aggregates. Written by the end endpoint (without `opponentsAccuracyDiff`) and by `backfill:elo` (all columns). Read by the leaderboard, the player page and the Hall of Fame.                                                                         |
| Not stored       | Remaining cups at the end, Elo before/after (derivable from the variations), the whitelist.                                                                                                                                                                                              |
| Deletes          | All FKs are `ON DELETE RESTRICT`: delete shots and side rows before a match or player (see `scripts/delete-ongoing.js`).                                                                                                                                                                 |

---

## 3. Endpoints

All endpoints are under `/api`, take and return JSON, and have no authentication. "Errors" lists only the cases the handler handles itself; any other failure is a `500`. Response types are in `src/lib/types.ts`.

### Player

| Method & path                            | Body / query            | Response                                                                                                                                                                                                       | Errors                     |
| ---------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `GET /api/player`                        | n/a                     | `PlayerLeaderboard[]`: `{ id, name, elo, matchesPlayed, winPercent, accuracy }`, sorted by Elo desc. Stats come from `Statistics` (0 if no row).                                                               | n/a                        |
| `POST /api/player`                       | `{ name }`              | the new `PlayerLeaderboard` (Elo 1000, zero stats)                                                                                                                                                             | none: `name` isn't checked |
| `GET /api/player/:id`                    | n/a                     | `PlayerDetail`: player + `matchesPlayed`, `wins`, `losses`, `winPercent`, `accuracy` (computed live) + `recentMatches: { id, createdAt, opponents, won, eloVariation }[]` (every finished match, newest first) | `404`                      |
| `GET /api/player/:id/statistics`         | n/a                     | `PlayerStats` from the `Statistics` row, percentages ×100; computed live (with `opponentsAccuracyDiff = 0`) if there is no row                                                                                 | `400` bad id               |
| `GET /api/player/:id/cup-accuracy`       | n/a                     | `CupAccuracyPoint[]` for 10 → 1 cups remaining: `{ cupsRemaining, hits, total, accuracy }`                                                                                                                     | `400` bad id               |
| `GET /api/player/:id/records`            | n/a                     | `PlayerRecordsData`: highest / lowest Elo, longest win / losing streak, most hits / misses in a row, biggest comeback, each `null` if there is none. Same rules as the [Hall of Fame](#hall-of-fame).          | `400` bad id               |
| `GET /api/player/:id/matchups`           | n/a                     | `{ byOpponents, byPartners }` (`MatchupApiRow[]`, sorted by games)                                                                                                                                             | `400` bad id               |
| `GET /api/player/:id/matchups/opponents` | n/a                     | `byOpponents` only                                                                                                                                                                                             | `400`                      |
| `GET /api/player/:id/matchups/partners`  | n/a                     | `byPartners` only                                                                                                                                                                                              | `400`                      |
| `GET /api/player/whitelist`              | n/a                     | `string[]` of player names                                                                                                                                                                                     | n/a                        |
| `POST /api/player/whitelist`             | `{ players: string[] }` | `{ ok: true }`, replaces the whole list                                                                                                                                                                        | `400` invalid payload      |

### Match

| Method & path                     | Body / query                                                                                | Response                                                                                                    | Errors                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `GET /api/match`                  | `?finished` (any value) to keep only matches with a winner                                  | `MatchFull[]` with players, newest first, each with `shotStats: { playerName, hits, total }[]`              | `500`                                             |
| `POST /api/match`                 | `{ teamAmine: string[], teamRobin: string[], numberOfShotByMatch }` (player ids as strings) | `201`, the match with side rows (no player details)                                                         | `400` empty side or missing `numberOfShotByMatch` |
| `GET /api/match/:id`              | n/a                                                                                         | `MatchFull` with `teamAmineSide[].player`, `teamRobinSide[].player`                                         | returns `null` (200) if not found                 |
| `GET /api/match/:id/recap`        | n/a                                                                                         | `ShotRecap[]` by `createdAt`: `{ playerId, player, cup, bounceCup, hit, team, round, sequence, isCounter }` | `500`                                             |
| `POST /api/match/:id/undo`        | `{ sequence, team }`                                                                        | `{ success: true }`, deletes the first shot of the match with that sequence and team                        | `400`, `404`                                      |
| `POST /api/match/:id/end`         | `{ winner: 'A' \| 'B', teamARemainingCups?, teamBRemainingCups? }`                          | `{ message, winner }`                                                                                       | `400` invalid winner, `404`, `409` already ended  |
| `POST /api/match/:id/recalculate` | `{ numberOfShotByMatch }`: integer ≥ 1, or `-1` to reset                                    | the match with players                                                                                      | `400` (thrown with `error()`, plain-text body)    |

### Shot

| Method & path           | Body                                                                             | Response                                                                                                                                                                                              | Errors                             |
| ----------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `POST /api/shot`        | `ShotPost`: `{ matchId, playerId, hit, cup, team, sequence, round, isCounter }`  | created `Shot`                                                                                                                                                                                        | none                               |
| `POST /api/shot/bounce` | `{ matchId, playerId, cups: [first, second], team, sequence, round, isCounter }` | `{ success: true }`; creates **one** shot (`hit`, `cup`, `bounceCup`, `round`, `isCounter`). `round` / `isCounter` are optional: invalid or missing values fall back to the defaults (`-1`, `false`). | `400` unless exactly 2 cups, `500` |

### Hall of Fame

`GET /api/halloffame` returns `HallOfFameData`: 26 top-3 lists. Only `FINISHED` matches count.

| Key                                          | Ranking                                                                                                    | Source                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------- | --- | ------- |
| `longestGames` / `shortestGames`             | Matches with the most / fewest shots                                                                       | raw SQL count of `Shot`               |
| `mostBouncesPerGame`                         | `bounceShots ÷ matchesPlayed`                                                                              | `Statistics`, players with ≥ 5 games  |
| `mostCountersInGame`                         | Counter hits in one match                                                                                  | `Shot` where `isCounter and hit`      |
| `mostCountersScoredInGame`                   | Counter hits by one player in one match                                                                    | same, by player                       |
| `biggestEloSwings`                           | `                                                                                                          | eloVariationTeamA                     | `   | `Match` |
| `bestCounterAccuracy`                        | `counterAccuracy`                                                                                          | `Statistics`, ≥ 5 games, > 0          |
| `bestSingleGameAccuracy`                     | Accuracy in one match, non-counter shots, ≥ 8 shots                                                        | raw SQL                               |
| `best/worstDuoWinRate`                       | Duo win rate − average of both players' win rates                                                          | raw SQL, duos with ≥ 5 games together |
| `best/worstDuoAccuracy`                      | Duo accuracy − average of both players' accuracies                                                         | same                                  |
| `best/worstOpponentWinRate`                  | Win rate against one opponent − own win rate                                                               | raw SQL, ≥ 5 games face to face       |
| `best/worstOpponentAccuracy`                 | Accuracy against one opponent − own accuracy                                                               | same                                  |
| `highestElo` / `lowestElo`                   | Best / worst rating reached, above / below 1000 only; one row per player                                   | replay (below)                        |
| `longestWinStreaks` / `longestLosingStreaks` | Consecutive wins / losses (series games included), at least 2; one row per player                          | replay                                |
| `bestEvenings` / `worstEvenings`             | Sum of the Elo variations over an evening (noon to noon, Paris time); one row per player and evening       | replay                                |
| `biggestUpsets`                              | Lowest win chance of the winners before the match, under 50 %; single matches with a stored variation only | replay                                |
| `biggestComebacks`                           | Most cups the winner was behind; the winner's 10 cups must be in the shots                                 | replay                                |
| `mostHitsInARow` / `mostMissesInARow`        | One player's consecutive hits / misses in one match, counters included, a bounce being one hit             | replay                                |

The last 10 lists come from `src/lib/server/hallOfFameRecords.ts`, which replays every finished match and series in order from 1000. As on the Elo chart, a series moves the Elo once, when it ends: its Elo and its games count on that evening. The oldest record wins a tie.

Duo and opponent values are percentage points (`valuePct`, already ×100, one decimal).

---

## 4. Authentication & authorization

**There is none.** Anyone who can reach the server can create players, create and end matches, delete shots, recompute rounds, change the whitelist and thereby change ratings. Fine on a private network; before exposing the app publicly, add at least a shared password (e.g. a check in a new `src/hooks.server.ts` for every `/api` request with a non-GET method).

---

## 5. Code layers

| Layer          | Where                                      | Rule today                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Endpoint       | `src/routes/api/<resource>/.../+server.ts` | Exports `GET` / `POST`. Parses input, calls Prisma or a helper, returns `json()`. Some logic is still inline (Elo, statistics upsert, Hall of Fame SQL).                                                                                   |
| Server helpers | `src/lib/server/`                          | `matchups.ts` (`computeMatchupsForPlayer`), `recalculateRounds.ts`, `whitelist.ts` (in-memory state), `hallOfFameRecords.ts` (pure replay of the records) and `records.ts` (its queries and response shapes). Shared by several endpoints. |
| Data access    | `src/lib/prisma.ts`                        | `import prisma from '$lib/prisma'`. Raw SQL through `prisma.$queryRaw` in the Hall of Fame.                                                                                                                                                |
| Shared types   | `src/lib/types.ts`                         | Every API response shape (`PlayerLeaderboard`, `MatchFull`, `ShotRecap`, `HallOfFameData`…), imported by both endpoints and pages.                                                                                                         |
| Constants      | `src/lib/constants.ts`                     | Hall of Fame thresholds, also shown in the UI.                                                                                                                                                                                             |
| Scripts        | `scripts/*.js`                             | Plain Node ES modules with their own `PrismaClient`; they can't import `$lib` and duplicate logic instead.                                                                                                                                 |

---

## 6. Migrations

Migrations are generated by Prisma in `prisma/migrations/<timestamp>_<name>/migration.sql`.

| Migration                                             | Change                                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `20250829215851_init`                                 | `Player`, `Match` (`winnerA`, `winnerB`), `MatchTeamA`, `MatchTeamB`                                        |
| `20250830083550_add_shots`                            | `Shot` (`hit`, `cup`)                                                                                       |
| `20250830090802_add_sequence_to_shot`                 | `Shot.sequence`, `Shot.team` (NOT NULL without default)                                                     |
| `20250830164556_add_match_status`                     | `Match.status`, default `'ONGOING'`                                                                         |
| `20250903094436_add_bounce_shot`                      | `Shot.bounceCup`                                                                                            |
| `20251203131500_add_elo_variations_to_match`          | `Match.eloVariationTeamA/B`                                                                                 |
| `20260127120000_add_statistics_table`                 | `Statistics`                                                                                                |
| `20260127123000_add_opponents_accuracy_diff`          | `Statistics.opponentsAccuracyDiff`                                                                          |
| `20260430073748_add_round_to_shots`                   | `Shot.round`, default `-1`                                                                                  |
| `20260502112400_add_is_counter_to_shots`              | `Shot.isCounter`, default `false`                                                                           |
| `20260502115547_add_number_of_shot_by_round_to_match` | `Match.numberOfShotByMatch`, default `2`                                                                    |
| `20260504092030_add_counter_accuracy`                 | `Statistics.counterAccuracy`                                                                                |
| `20261213170000_fix_finished_status`                  | Data only: matches with a winner but `status = 'ONGOING'` (ended before `status` existed) become `FINISHED` |

| Task                       | Command                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| Change the schema in dev   | edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>` |
| Apply in production        | `npx prisma migrate deploy`                                                |
| Regenerate the client only | `npx prisma generate`                                                      |
| Inspect data               | `npx prisma studio`                                                        |

When adding a required column to a table that has data, give it a `@default(...)`. After a migration that adds derived data, think about a backfill script.

---

## 7. Scripts

Run with `npm run <name>` against the database in `DATABASE_URL`. They write to the database directly: back it up first.

| Script            | File                         | What it does                                                                                                                                                                                                               |
| ----------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backfill:elo`    | `scripts/backfill-elo.js`    | Replays every finished match from 1000 to rebuild all ratings and `eloVariationTeamA/B`, then recomputes every `Statistics` row including the defense score. See [elo.md §6](elo.md#6-full-recomputation-backfillelo).     |
| `backfill:rounds` | `scripts/backfill-rounds.js` | Recomputes `round` / `isCounter` of every finished match with ≥ 2 balls per round, after overwriting `numberOfShotByMatch`. Matches that fail become legacy. See [rounds.md §6](rounds.md#6-recalculating-after-the-fact). |
| `delete:ongoing`  | `scripts/delete-ongoing.js`  | Deletes every `ONGOING` match with its shots and side rows. Abandoned matches disappear, **and so does a match being played right now**.                                                                                   |

---

## 8. Main features explained

### Match creation

`POST /api/match` creates the `Match` (`winnerA = winnerB = false`, `status = 'ONGOING'`, `numberOfShotByMatch` from the setup) and its side rows in one nested `create`. The page then opens `/match/:id/record`.

### Shot recording

The record page does all the computing ([rounds.md](rounds.md)); the API stores what it receives.

| Action      | API call                   | Row written                                                   |
| ----------- | -------------------------- | ------------------------------------------------------------- |
| « Touché »  | `POST /api/shot`           | `hit: true, cup: n`, `sequence`, `round`, `isCounter`         |
| « Raté »    | `POST /api/shot`           | `hit: false, cup: null`, same fields                          |
| « Rebond »  | `POST /api/shot/bounce`    | `hit: true, cup, bounceCup`, `sequence`, `round`, `isCounter` |
| « Défaire » | `POST /api/match/:id/undo` | deletes the shot matching `(matchId, sequence, team)`         |

### End of match

`POST /api/match/:id/end`:

1. Checks `winner`, loads the match with its players; `404` if missing, `409` if already finished.
2. Works out each side's remaining cups from the shots, unless the body provides them (« Fin rapide »); clamps them to 0–10.
3. Computes one Elo variation per side from the average team ratings ([elo.md](elo.md)).
4. In one `prisma.$transaction`: marks the match `FINISHED` with its winner and variations (only if it isn't already, so two simultaneous calls can't both apply) and adds the variation to every player's Elo.
5. Recomputes the `Statistics` row of every player of the match (`upsertPlayerStatistics`: accuracy, matches, wins, losses, bounces, counter accuracy).

### Player statistics

Two sources feed the player page:

| Source                                                     | Computed                                                      | Used for                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `Statistics` row (`GET .../statistics`, `GET /api/player`) | at the end of each match of the player, and by `backfill:elo` | Leaderboard, all figures of the player card                                  |
| `GET /api/player/:id`                                      | live on each request                                          | Recent matches, Elo chart (its own wins/accuracy are overridden by the page) |

`GET .../cup-accuracy` walks each side's shots in `sequence` order, counting cups left in the target rack before each shot (hit −1, bounce −2), and buckets the player's shots by that number. The page derives « Clutch » from buckets 1–3.

### Matchups

`computeMatchupsForPlayer` (`src/lib/server/matchups.ts`) loads every match of the player and all their shots, then for each opponent and each partner adds up games, wins, losses, the player's hits/shots and the other person's hits/shots in those games. It adds the other person's overall accuracy and win rate from `Statistics`, and their win rate against / with the player.

### Whitelist

`src/lib/server/whitelist.ts` holds a module-level list of names, initialised with the regulars. `POST /api/player/whitelist` replaces it. It lives in the server process: shared by every browser, reset to the defaults on every restart or deploy.

### Hall of Fame

One request, several aggregate queries in parallel (Prisma `groupBy` and raw SQL CTEs), then sorting in JS. See the table in [§3](#hall-of-fame).

---

## 9. Known caveats

| #   | Caveat                                                                                                                                                                                                  | Impact on new features                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | No authentication.                                                                                                                                                                                      | Anyone on the network can change data.                                                                                                              |
| 2   | The whitelist is in memory: lost on restart, keyed by **name**.                                                                                                                                         | Store it in the DB (a table or a `Player.isActive` column) if it must survive deploys.                                                              |
| 3   | Bounces recorded before `POST /api/shot/bounce` stored `round` are saved with `round = -1`, `isCounter = false`.                                                                                        | « Recalculer les manches » on the recap fixes one match; see [rounds.md §8](rounds.md#8-known-caveats).                                             |
| 4   | `opponentsAccuracyDiff` (« Score de défense ») is only computed by `backfill:elo`; the end endpoint doesn't update it.                                                                                  | The value is stale between backfills. Move `computeOpponentsAccuracyDiff` into `src/lib/server/` and call it at the end of a match.                 |
| 5   | In `computeOpponentsAccuracyDiff`, the per-match grouping adds up **all** the opponents' shots for every match (the inner loop doesn't filter on `matchId`), and the match list has one entry per shot. | The defense score is not the documented average. Rewrite before relying on it.                                                                      |
| 6   | Remaining cups aren't stored.                                                                                                                                                                           | `backfill:elo` can't reproduce « Fin rapide » results (see [elo.md §6](elo.md#6-full-recomputation-backfillelo)). Add columns on `Match` if needed. |
| 7   | Elo formula and round algorithm are duplicated in `scripts/`.                                                                                                                                           | Change them together.                                                                                                                               |
| 8   | Recalculating rounds doesn't refresh `Statistics.counterAccuracy`.                                                                                                                                      | Call the statistics upsert after a recalculation.                                                                                                   |
| 10  | A player can be on both sides of a match: the setup page prevents it, the API doesn't.                                                                                                                  | Validate in `POST /api/match`.                                                                                                                      |
| 11  | `GET /api/match/:id` returns `null` (200) for an unknown id.                                                                                                                                            | Return `404`.                                                                                                                                       |
| 12  | Undo deletes by `(matchId, sequence, team)`; `sequence` isn't unique in the DB.                                                                                                                         | Delete by shot `id` instead.                                                                                                                        |
| 14  | Inputs are barely validated (`POST /api/player`, `POST /api/shot`).                                                                                                                                     | Validate in the handler; return `json({ error }, { status: 400 })`.                                                                                 |

---

## 10. How to add a feature

### Checklist

1. **Schema change?** Edit `prisma/schema.prisma`, run `npx prisma migrate dev --name <change>`. Give new required columns a default. Plan a backfill if old rows need values.
2. **Types:** add the response shape to `src/lib/types.ts`, so the page can import the same type.
3. **Endpoint:** create `src/routes/api/<resource>/.../+server.ts`, export handlers typed with `RequestHandler` from `./$types`. Route params come from folder names (`[id]` → `params.id`, a string: convert with `Number()` and check `Number.isNaN`).
4. **Logic:** put anything non-trivial or shared in `src/lib/server/<name>.ts` rather than inline.
5. **Data access:** `import prisma from '$lib/prisma'`. Use `include` for relations, `prisma.$transaction` for writes that must stay consistent, `$queryRaw` with tagged templates (never string concatenation) for aggregates.
6. **Statistics:** if the feature changes shots or results after a match ended, refresh the `Statistics` rows of the players involved.
7. **Errors:** return `json({ error: '...' }, { status: 400 | 404 | 409 })`.
8. **Document** the endpoint in [§3](#3-endpoints) and any table change in [§2](#2-database-schema).
9. **Front end:** follow [frontend.md › How to add a feature](frontend.md#how-to-add-a-feature).

### Worked example: "store the remaining cups"

```prisma
// prisma/schema.prisma, model Match
teamARemainingCups Int?
teamBRemainingCups Int?
```

```ts
// src/routes/api/match/[id]/end/+server.ts, inside the transaction's updateMany data
teamARemainingCups: teamARemainingCupsFinal,
teamBRemainingCups: teamBRemainingCupsFinal,
```

Then `npx prisma migrate dev --name add_remaining_cups`, add the fields to `MatchFull` in `src/lib/types.ts`, and use them in `scripts/backfill-elo.js` when they aren't null.
