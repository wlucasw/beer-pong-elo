# Glossary

Domain vocabulary shared by the pages and the API. When the UI and the code use different words, both are given.

## Core concepts

| Term (code)      | UI label                                                         | Definition                                                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Player**       | « Joueur »                                                       | A person who plays. Has a `name` and an `elo`. No login, no account. Table `Player`.                                                                                                        |
| **Elo**          | « Elo », « ELO »                                                 | Integer rating of a player, default `1000`. Changes only when a match ends (see [elo.md](elo.md)).                                                                                          |
| **Match**        | « Partie », « Match »                                            | One beer pong game between two sides. Table `Match`.                                                                                                                                        |
| **Side A**       | « Team Amine », « Côté Amine », « Équipe Amine »                 | First side of a match. Code: team `'A'`, relation `teamAmineSide`, table `MatchTeamA`, flag `winnerA`. Shown in **blue**.                                                                   |
| **Side B**       | « Robin Side », « Team Robin », « Côté Robin », « Équipe Robin » | Second side. Code: team `'B'`, relation `teamRobinSide`, table `MatchTeamB`, flag `winnerB`. Shown in **red**.                                                                              |
| **Shot**         | « Tir »                                                          | One throw by one player: hit or miss, which cup, which round. Table `Shot`.                                                                                                                 |
| **Cup**          | « Verre », « Ecocup »                                            | One of the 10 cups of a side, numbered `1`–`10`.                                                                                                                                            |
| **Cup triangle** | n/a                                                              | The 4-row layout of the cups: `[1]`, `[3, 2]`, `[6, 5, 4]`, `[10, 9, 8, 7]` (`cups` in `MatchRecordPage.svelte`, drawn by `CupTriangle.svelte`).                                            |
| **Whitelist**    | « Liste de soirée »                                              | Names of the players present tonight. The leaderboard and match setup show only them unless « Afficher tous les joueurs » is on. Kept **in server memory** (`src/lib/server/whitelist.ts`). |

⚠ **Caveat:** the triangle shown in a side's card is the **cups that side shoots at**, i.e. the opponent's cups. A cup greyed out in the « Team Amine » card was hit by side A.

## Match flow

| Term (code)                                 | UI label                   | Definition                                                                                                                                                                                                                          |
| ------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Setup**                                   | « Configuration du match » | `/match/setup`: pick each side's players and the number of balls per round, then « Valider ».                                                                                                                                       |
| **Balls per round** (`numberOfShotByMatch`) | « Nombre de balles »       | How many balls the shooting side throws in one round. Stored on `Match`. `-1` means "rounds could not be computed" (legacy match, see [rounds.md](rounds.md)).                                                                      |
| **Record**                                  | « Partie #id »             | `/match/:id/record`: the live scoring screen.                                                                                                                                                                                       |
| **Hit**                                     | « ✅ Touché »              | Shot that sank exactly one selected cup. `hit = true`, `cup = n`.                                                                                                                                                                   |
| **Miss**                                    | « ❌ Raté »                | Shot that sank nothing. `hit = false`, `cup = null`. Drawn as `X` in the recap grid.                                                                                                                                                |
| **Bounce** (`bounceCup`)                    | « 🏓 Rebond »              | A bounced shot that removes **two** cups. **One** shot row with `hit = true`, `cup` = first selected cup, `bounceCup` = second.                                                                                                     |
| **Sequence** (`sequence`)                   | n/a                        | Order of a shot **within its side**: side A counts 1, 2, 3… and side B counts separately.                                                                                                                                           |
| **Round** (`round`)                         | « Manche »                 | One turn of one side. Rounds are numbered from 0 and alternate between sides; `-1` means "no round" (legacy / not computed). See [rounds.md](rounds.md).                                                                            |
| **Turn**                                    | n/a                        | Pair of consecutive rounds (one per side), shown as one numbered column group in the recap grid.                                                                                                                                    |
| **Counter** (`isCounter`)                   | « Contre »                 | After a side has sunk all 10 cups, the other side gets a counter round: they must sink as many cups as the finishing side scored from the 10th on. Shots thrown during it have `isCounter = true`. If they fail, the match is over. |
| **Last standing cup**                       | n/a                        | Once a side has hit all 10 cups, its last hit cup is drawn as standing again (`isLastStandingCup`), so play can go on after a successful counter.                                                                                   |
| **Undo**                                    | « ↩️ Défaire »             | Deletes the last recorded shot.                                                                                                                                                                                                     |
| **End of match**                            | « 🏁 Fin de partie »       | Scorer picks the winning side. Remaining cups are computed from the shots. Also opens by itself when a counter fails.                                                                                                               |
| **Quick end**                               | « ⚡ Fin rapide »          | Scorer types the cups left on each side and picks the winner. Used when shots were not recorded.                                                                                                                                    |
| **Quick game**                              | n/a                        | A match ended without any shot. Its recap shows « Quick games have no recap ».                                                                                                                                                      |
| **Remaining cups**                          | « Ecocups restante »       | Cups still standing for a side at the end, `0`–`10`. Feed the Elo margin.                                                                                                                                                           |
| **Elo variation** (`eloVariationTeamA/B`)   | « Variation d'Elo »        | Points each player of the side gained or lost in that match. Stored on `Match`.                                                                                                                                                     |
| **Recap**                                   | « Récapitulatif #id »      | `/match/:id/recap`: per-side stats and the shot grid.                                                                                                                                                                               |
| **Recalculate rounds**                      | « Recalculer les manches » | Recap-page tool (⚙️ button) that recomputes `round` / `isCounter` of every shot of the match for a given number of balls, or resets them (« Réinitialiser les manches »).                                                           |
| **Evening**                                 | « 🗓 dd/mm-dd/mm yyyy »    | History groups matches by evening: a day runs from **noon to noon** (`eveningStart()` in `src/lib/evening.ts`).                                                                                                                     |

## Stats

Percentages are 0–100 in the UI. In the `Statistics` table, `accuracy`, `counterAccuracy` and `opponentsAccuracyDiff` are stored as fractions (0–1) and multiplied by 100 by the API.

| Term (code)                                                          | UI label                                 | Definition                                                                                                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Matches played** (`matchesPlayed`)                                 | « Parties », « Joués »                   | Matches with `status = 'FINISHED'` the player was in.                                                                                                                                        |
| **Win rate** (`winPercent`)                                          | « Winrate »                              | Wins ÷ matches played.                                                                                                                                                                       |
| **Accuracy** (`accuracy`)                                            | « Précision »                            | Hit shots ÷ all shots, over every shot ever (unfinished matches included). A bounce counts as one hit shot.                                                                                  |
| **Bounces per game**                                                 | « Rebonds par game »                     | `bounceShots` ÷ matches played.                                                                                                                                                              |
| **Counter accuracy** (`counterAccuracy`)                             | « Précision de contre »                  | Hit shots ÷ shots, among shots with `isCounter = true`.                                                                                                                                      |
| **Defense score** (`opponentsAccuracyDiff`)                          | « Score de défense »                     | Average of (opponent's accuracy against this player − opponent's overall accuracy). **Negative is good**: opponents shoot worse against you. Only computed by `npm run backfill:elo`.        |
| **Clutch**                                                           | « Clutch (≤3 verres) »                   | Accuracy on shots taken when the target rack had 3 cups or fewer left.                                                                                                                       |
| **Accuracy by cups remaining**                                       | « Précision par verres restantes »       | Accuracy split by how many cups the target rack had (10 → 1) before the shot.                                                                                                                |
| **Matchup**                                                          | « Matchups par adversaire / partenaire » | Per opponent or partner: wins-losses (« V-D »), your win rate and accuracy in those games, their accuracy, and how far it is from their usual accuracy and win rate (« Δ Préc. », « Δ WR »). |
| **Duo**                                                              | n/a (Hall of Fame)                       | Two players on the same side of a match.                                                                                                                                                     |
| **Streak**                                                           | « Série de victoires / de défaites »     | Consecutive wins or losses of a player, across evenings, series games included. At least 2. Not to be confused with a best-of **series**.                                                    |
| **Upset**                                                            | « Surprise »                             | Match won by the side with less than a 50 % win chance, from the average ratings before it.                                                                                                  |
| **Comeback**                                                         | « Remontée »                             | Most cups the winner was behind at any moment of the match.                                                                                                                                  |
| **Evening variation**                                                | « Meilleures / pires soirées »           | Sum of a player's Elo variations over one evening. A series counts on the evening it ended.                                                                                                  |
| **Career threshold** (`MIN_GAMES_FOR_CAREER_STAT = 5`)               | « Min. 5 parties »                       | Minimum games for career, duo and opponent Hall of Fame entries (`src/lib/constants.ts`).                                                                                                    |
| **Single-game threshold** (`MIN_SHOTS_FOR_SINGLE_GAME_ACCURACY = 8`) | « Min. 8 tirs »                          | Minimum shots in one match for « Meilleure précision en une partie ».                                                                                                                        |

## Statuses

### Match status (`Match.status`, plain string)

| Value      | Set when                                        |
| ---------- | ----------------------------------------------- |
| `ONGOING`  | Default, when the match is created.             |
| `FINISHED` | The match is ended (`POST /api/match/:id/end`). |
| `PENDING`  | Mentioned in the schema comment, **never set**. |

"Finished" always means `status = 'FINISHED'`; `winnerA` / `winnerB` only say who won.

### Shot team (`Shot.team`, plain string)

`'A'` or `'B'`: the side of the **shooter**.
