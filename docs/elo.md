# Elo rating

How player ratings change when a match ends. The code is `calculateElo` and the `POST` handler in `src/routes/api/match/[id]/end/+server.ts`; `scripts/backfill-elo.js` holds a copy. Vocabulary follows [glossary.md](glossary.md).

## 1. When it runs

| Where                     | What                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `POST /api/match/:id/end` | Normal path, once per match. A second call returns `409` and changes nothing.           |
| `npm run backfill:elo`    | Recomputes **every** rating from scratch (see [§6](#6-full-recomputation-backfillelo)). |

Nothing else changes `Player.elo`. A new player starts at `1000`.

## 2. Team ratings

Each side is rated as one team: its rating is the **average Elo** of its players, before the match.

```
teamAElo = average(elo of side A players)
teamBElo = average(elo of side B players)
```

One variation is computed per side and applied **unchanged to every player of that side**. It is stored on the match as `eloVariationTeamA` / `eloVariationTeamB`, which feeds the « Variation d'Elo » column, the Elo chart and the « Plus grand choc Elo » Hall of Fame entry.

## 3. Formula

```
expected   = 1 / (1 + 10 ^ ((opponentTeamElo − teamElo) / 400))
outcome    = 1 if the side won, else 0
margin     = min(|teamCupsRemaining − opponentCupsRemaining|, 10) / 10   (0 … 1)
multiplier = 0.6 + 0.4 × margin                                         (0.6 … 1)
variation  = round(K × (outcome − expected) × multiplier)
K          = 120
```

| Part         | Meaning                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------- |
| `expected`   | Classic Elo win probability. 400 points of difference ≈ 91 % expected.                              |
| `margin`     | How clear the win was. A 1-cup win counts for a little less than a 10–0 win.                        |
| `multiplier` | Between `0.6` (equal cups left) and `1` (10-cup difference).                                        |
| `K = 120`    | Very high compared with chess (10–40): ratings move fast, which suits a small group with few games. |

The two sides' variations are opposite (`eloVariationTeamB = −eloVariationTeamA`, rounding aside). With the same number of players on each side, the total of all ratings doesn't change.

⚠ **Caveat:** the winner is whoever the scorer picks, not what the cups say. In « Fin rapide » nothing stops the winner from having fewer cups left than the loser; the margin is an absolute value, so it still rewards the chosen winner.

## 4. Worked examples

| Situation (team ratings)                | Expected | Margin | Multiplier | Winners | Losers |
| --------------------------------------- | -------- | ------ | ---------- | ------- | ------ |
| 1000 vs 1000, win 1 cup to 0            | 0.50     | 0.1    | 0.64       | +38     | −38    |
| 1000 vs 1000, win 4 cups to 0           | 0.50     | 0.4    | 0.76       | +46     | −46    |
| 1000 vs 1000, win 10 cups to 0          | 0.50     | 1.0    | 1.00       | +60     | −60    |
| 1000 vs 1000, quick end with equal cups | 0.50     | 0      | 0.60       | +36     | −36    |
| 900 beats 1100, 3 cups to 0             | 0.24     | 0.3    | 0.72       | +66     | −66    |
| 1100 beats 900, 3 cups to 0             | 0.76     | 0.3    | 0.72       | +21     | −21    |

2 vs 2: side A = {1000, 1100} (team 1050) beats side B = {1000, 1000} (team 1000), 4 cups to 0. Expected 0.57, multiplier 0.76, variation **+39** for both A players (→ 1039 and 1139) and **−39** for both B players (→ 961 and 961).

## 5. Remaining cups

| Ending            | Source                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Fin de partie » | Computed from the shots: side A's cups left = `10 − (hits by B) − (bounces by B)`; same for B. A bounce counts twice: once as a hit, once for its `bounceCup`. |
| « Fin rapide »    | The two numbers typed by the scorer (`teamARemainingCups`, `teamBRemainingCups`).                                                                              |

Both are clamped to `0`–`10`. They are used for the calculation only and **not stored**.

## 6. Full recomputation (`backfill:elo`)

`scripts/backfill-elo.js`:

1. Starts every player at 1000.
2. Replays every `FINISHED` match in `createdAt` order with the same formula, using the **ratings at that time**, and rewrites `eloVariationTeamA/B` on each match.
3. Saves every player's final Elo.
4. Recomputes the `Statistics` row of every player, including the defense score (`opponentsAccuracyDiff`).

⚠ **Caveat:** remaining cups are recomputed from the shots. Matches ended with « Fin rapide » have no shots, so the script sees 10 cups left on each side (margin 0, multiplier 0.6) instead of the numbers typed at the time. Running it changes those matches' variations.

⚠ **Caveat:** the formula is duplicated between the endpoint and the script. Change both together, then run the script if past matches should follow the new formula.

## 7. Chart

`EloChart.svelte` (player page, « Elo au fil du temps ») starts at 1000 and adds the `eloVariation` of each finished match or series in date order: one point each in « Parties » mode. In « Dates » mode, `EloDateChart.svelte` groups them by **evening** (noon to noon, `src/lib/elo-timeline.ts`): one point per evening at its final Elo, with a bar from the lowest to the highest Elo reached. A series belongs to the evening it **ended** in, when the Elo moved. A match with no stored variation (ended before December 2025 and not backfilled) counts as 0, so the curve may not end at the player's current Elo.
