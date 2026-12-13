# Rounds and counters

How the record screen decides whose turn it is, when a round ends, and when a side is in counter (« contre »). Vocabulary follows [glossary.md](glossary.md).

The same algorithm exists in **three places**, which must stay in sync:

| Where                                                                                                                | Used for                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/lib/pages/MatchRecordPage.svelte` (`recordShot`, `recordBounce`, `advanceRoundIfNeeded`, `computeCounterState`) | Live recording: tags each new shot with `round` and `isCounter`, shows the right card, opens the end popup |
| `src/lib/server/recalculateRounds.ts`                                                                                | `POST /api/match/:id/recalculate` (« Recalculer les manches » on the recap page)                           |
| `scripts/backfill-rounds.js`                                                                                         | One-off backfill of every finished match (`npm run backfill:rounds`)                                       |

## 1. State

| Variable                                | Meaning                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `N` = `match.numberOfShotByMatch`       | Balls per round, chosen at setup (« Nombre de balles »).                                       |
| `currentRound`                          | Round number, from 0. Even rounds belong to the side that shot first, odd rounds to the other. |
| `numberOfShotsInCurrentRound`           | Shots taken in this round.                                                                     |
| `areAllShotsInRoundHits`                | True while every shot of this round has hit.                                                   |
| `isToBeCounter` / `numberToBeCountered` | The shooting side has reached 10 cups this round; how many hits it made from the 10th cup on.  |
| `isCounter` / `numberToCounter`         | The shooting side is in counter; how many hits it still needs.                                 |

A side's **cup count** is the number of cups it has sunk: `+1` per hit, `+2` per bounce.

## 2. Who shoots first

Nobody is chosen at setup. On the first throw, both cards are shown and the side of the first recorded shot becomes the first side (`isTeamAmineFirst`). After that, only one card is shown: side B's when `isTeamRobinTurn`, i.e. on odd rounds if A started, on even rounds if B started.

## 3. After each shot

In this order:

1. `areAllShotsInRoundHits &&= hit`, `numberOfShotsInCurrentRound += 1`.
2. If it's a hit and `numberToCounter > 0`: `numberToCounter -= 1`; when it reaches 0, `isCounter = false` (the counter succeeded, play goes on).
3. If it's a hit and the side's cup count is now **≥ 10**: `isToBeCounter = true`, `numberToBeCountered += 1`.
4. The **round ends** if any of these is true:
   - `isToBeCounter` and `numberToBeCountered ≥ N` (the side finished and hit every remaining ball);
   - not every shot hit and `numberOfShotsInCurrentRound ≥ N` (normal end of turn);
   - `N = 1` (every shot ends the round).
5. When the round ends:
   - if `numberToCounter > 0`, the side **failed its counter**: the « Fin de partie » popup opens;
   - `currentRound += 1`, the shot counters reset;
   - `isCounter = isToBeCounter`, `numberToCounter = numberToBeCountered`: if the side that just played reached 10 cups, the other side starts its round in counter and must make that many hits.

Consequences of rule 4:

- **Balls back:** as long as every ball of the round hits, the round doesn't end at `N` shots; the side keeps throwing until its first miss.
- A side that clears its 10th cup with balls left keeps throwing; each further hit raises what the opponent has to counter.

## 4. Example (N = 2)

| #   | Side | Shot | Cups sunk by A / B | Round | `isCounter` | What happens                                                    |
| --- | ---- | ---- | ------------------ | ----- | ----------- | --------------------------------------------------------------- |
| 1   | A    | hit  | 1 / 0              | 0     | no          |                                                                 |
| 2   | A    | miss | 1 / 0              | 0     | no          | 2 shots, not all hits → round 1                                 |
| 3   | B    | hit  | 1 / 1              | 1     | no          |                                                                 |
| 4   | B    | hit  | 1 / 2              | 1     | no          | all hits → B keeps throwing                                     |
| 5   | B    | miss | 1 / 2              | 1     | no          | → round 2                                                       |
| …   |      |      |                    |       |             |                                                                 |
| 30  | A    | hit  | 10 / 7             | 12    | no          | A reaches 10: `numberToBeCountered = 1`                         |
| 31  | A    | miss | 10 / 7             | 12    | no          | → round 13, B in counter with 1 hit to make                     |
| 32  | B    | miss | 10 / 7             | 13    | yes         |                                                                 |
| 33  | B    | miss | 10 / 7             | 13    | yes         | round ends with `numberToCounter = 1` → popup « Fin de partie » |

If B had hit on shot 32, its counter would have succeeded (`isCounter` back to false), and play would go on.

## 5. Resuming and undo

On page load, and after « Défaire », the page rebuilds its state from the shots: `currentRound` = highest `round`, the counts of the current round, then `computeCounterState` replays every shot to rebuild the counter flags.

## 6. Recalculating after the fact

`POST /api/match/:id/recalculate` with `{ numberOfShotByMatch }`:

| Value       | Effect                                                                                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| integer ≥ 1 | Saves it on the match, then `recalculateRounds` replays the shots and rewrites every shot's `round` and `isCounter` in one transaction. The first side is the one whose first shot has the earliest `createdAt`; shots are taken per side in `sequence` order, switching side at each round end. |
| `-1`        | Marks the match as **legacy**: every shot gets `round = -1`, `isCounter = false`, and the match `numberOfShotByMatch = -1`.                                                                                                                                                                      |

`scripts/backfill-rounds.js` runs the same replay over every finished match with `numberOfShotByMatch ≥ 2`. It first **overwrites** `numberOfShotByMatch` with `max(players per side, 2)`. A match fails, and is turned into a legacy match, if a side runs out of shots when it's its turn, or if the replay ends without a failed counter (no winner).

## 7. Display

`src/lib/components/app/RecapGrid.svelte` draws one column group per **turn** (rounds `2k` and `2k+1`), one row per player grouped by side, one cell per shot. If every shot has `round = -1`, it switches to one column per shot, with the warning « Manches non calculées : les contres ne comptent pas pour cette partie. ». Cell styles follow [STYLE_GUIDE.md §9.13](../STYLE_GUIDE.md):

| Cell                           | Meaning                             |
| ------------------------------ | ----------------------------------- |
| green (`bg-hit`), cup number   | hit                                 |
| `bg-bounce`, both cups `7·5`   | bounce                              |
| grey (`bg-muted`), `×`         | miss                                |
| amber outline (`--bp-counter`) | shot during a counter (hit or miss) |
| empty, `—`                     | no shot                             |

A legend sits under the grid. On the record page the current turn has an amber top border.

## 8. Known caveats

| #   | Caveat                                                                                                                                                                                                                          | Impact                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Old bounces have no round:** until the bounce fix, `POST /api/shot/bounce` ignored `round` and `isCounter`, so bounces recorded before it are stored with `round = -1`, `isCounter = false`. New bounces are saved with both. | For old matches, the bounce is missing from the recap grid and from counter accuracy, and the round can be rebuilt wrongly after a reload or undo. « Recalculer les manches » fixes a match. |
| 2   | During a counter a bounce lowers `numberToCounter` by 1 only, though it sinks 2 cups.                                                                                                                                           | Possibly intended; decide before changing.                                                                                                                                                   |
| 3   | The algorithm is copied three times (page, server helper, script).                                                                                                                                                              | Change all three together.                                                                                                                                                                   |
| 4   | `backfill:rounds` overwrites the balls per round chosen at setup.                                                                                                                                                               | Don't run it on matches recorded after `numberOfShotByMatch` existed.                                                                                                                        |
| 5   | Recalculating rounds doesn't refresh the `Statistics` table, so « Précision de contre » stays stale until the player's next match ends (or `npm run backfill:elo`).                                                             |                                                                                                                                                                                              |
