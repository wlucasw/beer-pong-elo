# Beer Pong Tracker — Style guide

> **For Claude Code.** This document defines the visual language of the app: tokens, rules and component specs. It is **not** a refactor plan: agree the migration order with the developer before making broad changes. When the code disagrees with this guide, the guide wins.
>
> Domain words (match, side, shot, round, counter, whitelist…) follow [glossary.md](glossary.md). Screens and components referenced below are described in [frontend.md](frontend.md).
>
> Target stack: Svelte 5 + Tailwind CSS 4 + **shadcn-svelte** (Bits UI underneath), **lucide** icons, **LayerChart** for charts (via shadcn-svelte's chart component), `mode-watcher` for the theme. This replaces flowbite-svelte, emojis and hand-written d3 charts. Migration can be gradual: tokens first, then components page by page.

---

## 1. Concept

**Direction: "Stade nocturne".** A sports scoreboard at night: deep navy, amber LED digits, blue vs red sides. The scoring screen feels like a stadium scoreboard; the stats pages borrow the restraint of a sports-analytics app (neutral surfaces, color only where it means something).

### Two contexts

|          | **Match** (record, end of match, recap)                        | **Stats** (leaderboard, history, player, Hall of Fame)                                |
| -------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Device   | Phone, at the table, one hand, dim light, possibly wet fingers | Phone or laptop; laptop for deep dives                                                |
| Priority | Speed and zero mistakes                                        | Readability and comparison                                                            |
| Style    | Scoreboard: LED digits, big targets, strong side colors        | Analytics: neutral tables, tabular numbers, color only for results and notable deltas |
| Layout   | Phone-first, single column, sticky scoreboard                  | Responsive: single column on phone, wider grids from 768px                            |

### Principles

1. **Color has one meaning each.** Blue = side A, red = side B, green = hit / good, amber = scoreboard attention (LED, selection, counter), violet = bounce. Nothing is colored "for decoration".
2. **Phone first.** Every screen must work at 360px wide without horizontal page scroll. Touch targets ≥ 44px; on the record page ≥ 56px.
3. **Players over sides.** Sides are identified by color and by their players' names, not by "Team Amine" / "Team Robin" (see §7).
4. **Numbers are the content.** Tabular digits, one decimal, French formatting.

---

## 2. Theme and modes

- **Dark is the default.** A light theme is available through a switch (sun/moon icon) in the header / "Plus" menu, persisted by `mode-watcher` (`defaultMode: 'dark'`).
- **The scoreboard component is always dark**, even in light theme (it's a physical LED board).
- Respect `prefers-reduced-motion`.

---

## 3. Color tokens

Defined as CSS variables in `src/app.css`, using shadcn-svelte's naming so its components pick them up, plus app-specific tokens prefixed `--bp-`. Light values on `:root`, dark values on `.dark` (shadcn convention); `mode-watcher` sets `.dark` by default.

### 3.1 Base

| Token                  | Dark (default) | Light     | Usage                                                                                    |
| ---------------------- | -------------- | --------- | ---------------------------------------------------------------------------------------- |
| `--background`         | `#0B0F17`      | `#F5F7FB` | Page                                                                                     |
| `--card`               | `#121826`      | `#FFFFFF` | Cards, sheets, tables                                                                    |
| `--popover`            | `#182033`      | `#FFFFFF` | Menus, dialogs, bottom sheets                                                            |
| `--muted`              | `#182033`      | `#EEF1F7` | Raised rows, hover, stat tiles                                                           |
| `--border` / `--input` | `#1F2738`      | `#DDE3EE` | Hairlines, field borders                                                                 |
| `--bp-border-strong`   | `#2E3850`      | `#C3CCDB` | Table header rule, secondary button border                                               |
| `--foreground`         | `#E6EAF2`      | `#0E1420` | Main text                                                                                |
| `--muted-foreground`   | `#8A94A8`      | `#5A6478` | Labels, metadata                                                                         |
| `--bp-text-faint`      | `#5D6880`      | `#8792A6` | Placeholders, disabled labels only                                                       |
| `--primary`            | `#FFB020`      | `#B45309` | Main action of a screen, active nav item, focus ring                                     |
| `--primary-foreground` | `#2A1A00`      | `#FFFFFF` | Text on primary                                                                          |
| `--ring`               | `#FFB020`      | `#B45309` | Focus ring                                                                               |
| `--destructive`        | `#F43F5E`      | `#BE123C` | Destructive actions only (reset rounds, delete) — always with an icon and a confirmation |

### 3.2 Scoreboard (always dark)

| Token               | Value                           | Usage                                              |
| ------------------- | ------------------------------- | -------------------------------------------------- |
| `--bp-board-bg`     | `#070A10`                       | Scoreboard panel                                   |
| `--bp-board-border` | `#1F2738`                       | Panel border                                       |
| `--bp-led`          | `#FFB020`                       | Lit LED digits                                     |
| `--bp-led-ghost`    | `rgba(255,176,32,.08)`          | Unlit "88" segments behind digits                  |
| `--bp-led-glow`     | `0 0 12px rgba(255,176,32,.35)` | `text-shadow` on LED digits (the one allowed glow) |

### 3.3 Sides

| Token              | Dark      | Light     | Usage                                                |
| ------------------ | --------- | --------- | ---------------------------------------------------- |
| `--bp-side-a`      | `#3B82F6` | `#2563EB` | Side A fill, borders, bars                           |
| `--bp-side-a-text` | `#6EA8FF` | `#1D4ED8` | Side A text on neutral surfaces                      |
| `--bp-side-a-soft` | `#16243F` | `#E3ECFD` | Side A tinted backgrounds (turn banner, card header) |
| `--bp-side-b`      | `#EF4444` | `#DC2626` | Side B fill                                          |
| `--bp-side-b-text` | `#FF7A7A` | `#B91C1C` | Side B text                                          |
| `--bp-side-b-soft` | `#3A1618` | `#FDE6E6` | Side B tinted backgrounds                            |
| `--bp-on-side`     | `#FFFFFF` | `#FFFFFF` | Text on side fills                                   |

Side colors are **only** used to mean "this side". Never use red for an error or a miss, never use blue for a link or an info state anywhere a side could appear.

### 3.4 Shots and results

| Token                | Dark      | Light     | Usage                                                      |
| -------------------- | --------- | --------- | ---------------------------------------------------------- |
| `--bp-hit`           | `#22C55E` | `#15803D` | « Touché » button, hit cells, victories, positive deltas   |
| `--bp-on-hit`        | `#04210F` | `#FFFFFF` |                                                            |
| `--bp-hit-soft`      | `#0F2A1A` | `#E3F6EA` | Victory badge background                                   |
| `--bp-negative`      | `#F43F5E` | `#BE123C` | Defeats, negative deltas (always with ▼ or a "−")          |
| `--bp-negative-soft` | `#3A1220` | `#FDE7EC` | Defeat badge background                                    |
| `--bp-bounce`        | `#A78BFA` | `#6D28D9` | « Rebond » button and bounce cells                         |
| `--bp-bounce-soft`   | `#231A3D` | `#EEE8FD` |                                                            |
| `--bp-counter`       | `#FFB020` | `#B45309` | Counter ("contre") state: banner, outline on counter cells |
| `--bp-counter-soft`  | `#2A2410` | `#FEF3C7` | Counter banner background                                  |

"Raté" is **neutral** (outline button, `×` in muted text): a miss is normal, not an error, and red belongs to side B.

### 3.5 Podium

| Token         | Value     | Usage                    |
| ------------- | --------- | ------------------------ |
| `--bp-gold`   | `#FFC53D` | Rank 1 chip / medal icon |
| `--bp-silver` | `#B8C2D3` | Rank 2                   |
| `--bp-bronze` | `#D08B5B` | Rank 3                   |

Used on a **rank chip or medal icon only**, never as a full-row background.

### 3.6 Charts

`--chart-1: var(--bp-led)` (Elo line), `--chart-2: var(--bp-side-a)`, `--chart-3: var(--bp-side-b)`, `--chart-4: var(--bp-hit)`, `--chart-5: var(--muted-foreground)` (neutral bars, reference lines).

### 3.7 Tailwind 4 / shadcn wiring

```css
/* src/app.css (excerpt) */
@import 'tailwindcss';
@import 'tw-animate-css';
@custom-variant dark (&:is(.dark *));

:root {
	/* light values from the tables above */
}
.dark {
	/* dark values from the tables above */
}

@theme inline {
	--color-background: var(--background);
	--color-foreground: var(--foreground);
	--color-card: var(--card);
	--color-primary: var(--primary);
	/* … every shadcn token … */
	--color-side-a: var(--bp-side-a);
	--color-side-a-text: var(--bp-side-a-text);
	--color-side-a-soft: var(--bp-side-a-soft);
	--color-side-b: var(--bp-side-b);
	/* … */
	--color-hit: var(--bp-hit);
	--color-bounce: var(--bp-bounce);
	--color-counter: var(--bp-counter);
	--color-led: var(--bp-led);
	--font-sans: 'Inter', system-ui, sans-serif;
	--font-display: 'Barlow Condensed', 'Arial Narrow', sans-serif;
	--font-led: 'DSEG7 Classic', ui-monospace, monospace;
}
```

So pages write `bg-side-a-soft text-side-a-text`, `bg-hit text-on-hit`, `font-led text-led`… **No raw Tailwind palette classes** (`text-blue-600`, `bg-yellow-200`…) and no dynamic class names (`w-{6*n}`): use tokens and inline styles / `style:` for computed sizes.

---

## 4. Typography

| Role      | Font                            | Usage                                                                                                            |
| --------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| UI / body | **Inter** (400, 500, 600)       | Everything by default                                                                                            |
| Display   | **Barlow Condensed** (600, 700) | Page titles, scoreboard labels, player abbreviations, section headers on stats pages                             |
| LED       | **DSEG7 Classic** (Bold)        | **Digits only**: scores on the scoreboard, round counter, Elo in the player header, Elo in the leaderboard top 3 |

Self-host all three (`@fontsource/inter`, `@fontsource/barlow-condensed`, the `dseg` package or its font files; DSEG is under the SIL Open Font License).

### LED digit rules

- DSEG7 only renders digits, `-`, `.` and a few letters: **never use it for words**. Labels next to LED digits use Barlow Condensed.
- Render unlit segments behind the value: a `88` / `8888` layer in `--bp-led-ghost` under the lit digits (same width), so the number sits in a real display.
- Lit digits: `--bp-led` + `--bp-led-glow`.
- LED is reserved for the scoreboard and hero numbers. Tables, tiles and charts use Inter with `tabular-nums`.

### Scale

| Token       | Size / line | Font                 | Usage                                                            |
| ----------- | ----------- | -------------------- | ---------------------------------------------------------------- |
| `text-xs`   | 12 / 16     | Inter 500            | Badges, captions                                                 |
| `text-sm`   | 14 / 20     | Inter                | Table cells on phone, metadata                                   |
| `text-base` | 16 / 24     | Inter                | Body, buttons, inputs (16px minimum on inputs to avoid iOS zoom) |
| `text-lg`   | 20 / 28     | Barlow Condensed 600 | Card / section titles                                            |
| `text-2xl`  | 28 / 32     | Barlow Condensed 700 | Page titles                                                      |
| `led-md`    | 40px        | DSEG7                | Elo in headers                                                   |
| `led-lg`    | 56px        | DSEG7                | Scores on the scoreboard                                         |

### Text rules

- Barlow Condensed may be uppercase with `tracking-wide` (scoreboard labels, abbreviations, table headers at ≥ 12px). Inter is never all caps.
- Page titles have **no emoji**; an optional lucide icon may precede them.
- Don't mute text with opacity; use `text-muted-foreground`.

---

## 5. Numbers and formatting

All formatting goes through small helpers in `src/lib/format.ts` using `Intl.NumberFormat('fr-FR')`.

| Value                  | Format                                                                                        | Example                  |
| ---------------------- | --------------------------------------------------------------------------------------------- | ------------------------ |
| Percentages            | 1 decimal, comma, narrow nbsp before %                                                        | `30,1 %` (not `30.07%`)  |
| Winrate in tight cells | integer allowed                                                                               | `51 %`                   |
| Elo                    | integer, thin space for thousands                                                             | `1 167`                  |
| Elo variation / deltas | explicit sign, true minus                                                                     | `+35`, `−49`, `+3,2 pts` |
| Win-loss               | en dash                                                                                       | `74–72`                  |
| Per-game rates         | 2 decimals                                                                                    | `0,43 / partie`          |
| Dates                  | `06/12/2026` in tables; `samedi 6 décembre` in headers; evenings `Soirée du 5 au 6 déc. 2026` |                          |
| Time                   | `02:53`                                                                                       |                          |
| Empty / not computable | `—` (never `NaN`, `Infinity`, `0.00%` for no data)                                            |                          |

All numeric columns are right-aligned with `tabular-nums`.

---

## 6. Spacing, radius, elevation, motion

- **Spacing:** Tailwind's 4px scale. Phone page padding `px-4`; blocks separated by `gap-4` (phone) / `gap-6` (≥ 768px).
- **Widths:** match screens `max-w-md` centered; stats pages `max-w-5xl`; leaderboard and tables `max-w-3xl`. One rule per context, not per card.
- **Radius:** `--radius: 0.75rem` (shadcn base). Buttons and inputs `rounded-lg`, cards `rounded-xl`, sheets `rounded-t-2xl`, cups and badges `rounded-full`.
- **Elevation:** in dark, depth = lighter surface (`background` → `card` → `popover`), not shadows. Light theme: `shadow-sm` on cards, `shadow-lg` on sheets/dialogs.
- **Motion:** 150ms for hover/press, 200ms for sheets and banners, 400ms for score changes (digits flip/fade), `ease-out`. Turn change: banner slides and changes color in 200ms. Counter state: banner pulses twice, then stays still. All disabled under `prefers-reduced-motion`.
- **Haptics (optional):** `navigator.vibrate(10)` on hit/miss/bounce where supported.

---

## 7. Identifying sides and players

Side names "Amine" / "Robin" stay in the data and in match setup, but the UI **identifies a side by its color and its players**, not by "Team Amine" / "Team Robin".

### Player tag (abbreviation)

A helper `playerTag(name, namesInView)` returns a 3-letter uppercase tag, scoreboard-style:

1. Default: first 3 letters of the first word, uppercase, accents kept: `Ken → KEN`, `Noé → NOÉ`, `AubaneGoat → AUB`, `Louis le marié → LOU`.
2. If two players **in the same view** get the same tag, each of them uses first 2 letters + last letter of the full name without spaces: `Lucas → LUS`, `Lucas C → LUC`.
3. If still equal, append a digit: `LUC`, `LU2`.
4. Names shorter than 3 letters are kept as is (`MJ`).

Tags are set in Barlow Condensed 700, uppercase, `tracking-wide`.

### Side label

| Context                                         | Format                                                                                                                                        | Example                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Scoreboard, recap grid, tight cells             | tags joined by `·` (up to 3), else first tag + count                                                                                          | `KEN·NOÉ`, `KEN·LUC·GUE`, `KEN +3` |
| Cards, sheets, history, modals                  | first names joined by `&` (up to 3), else `Ken, Lucas +2`                                                                                     | `Ken & Noé`                        |
| Result line                                     | "Victoire" + side label                                                                                                                       | `Victoire de Ken & Noé`            |
| Naming a side (setup, hints, accessible labels) | `Amine side` / `Robin side`, with the side color dot. This is the group's own idiom: keep it in English, don't translate it to « Côté Amine » | `Amine side`, `Déjà Robin side`    |

Full names are always available via a tooltip (desktop) or tap (phone) on a tag. The side color (dot, left bar or tinted background) always accompanies a side label.

---

## 8. Icons

- **lucide only** (`@lucide/svelte`, imported one by one: `import Trophy from '@lucide/svelte/icons/trophy'`; this also fixes the slow dev load noted in frontend.md caveat 9). **No emojis in the UI** (titles, buttons, badges, headers). Emojis typed by users in names are fine.
- Sizes: 16px inline with text, 20px in buttons, 24px in navigation, 32px+ only for empty states.
- Stroke 2 (default); icons inherit `currentColor`.
- Icon-only buttons always have `aria-label` and a tooltip on desktop.

| Concept                          | Icon                            |
| -------------------------------- | ------------------------------- |
| Accueil                          | `house`                         |
| Démarrer un match                | `play`                          |
| Classement                       | `trophy`                        |
| Historique                       | `history`                       |
| Hall of Fame                     | `award`, medals `medal`         |
| Liste de soirée                  | `list-checks`                   |
| Joueur                           | `user`                          |
| Touché                           | `check`                         |
| Raté                             | `x`                             |
| Rebond                           | `corner-right-down`             |
| Contre                           | `swords`                        |
| Défaire                          | `undo-2`                        |
| Terminer / Fin de partie         | `flag`                          |
| Fin rapide                       | `zap`                           |
| Recalculer les manches           | `settings-2`                    |
| Elo / tendances                  | `trending-up`, `trending-down`  |
| Précision                        | `crosshair`                     |
| Date / soirée                    | `calendar`                      |
| Surprise (upset)                 | `dices`                         |
| Tirs réussis / ratés d'affilée   | `flame` / `x`                   |
| Remontée                         | `undo`                          |
| Série de victoires / de défaites | `trophy` / `cloud-rain`         |
| Meilleure / pire soirée          | `calendar-check` / `calendar-x` |
| Thème clair/sombre               | `sun` / `moon`                  |

---

## 9. Components

Use shadcn-svelte components (`Button`, `Card`, `Table`, `Badge`, `Dialog`, `Drawer`, `Sheet`, `Collapsible`, `Tabs`, `Toggle`/`Switch`, `Checkbox`, `Command`/`Combobox`, `Tooltip`, `Skeleton`, `Sonner`, `Chart`) themed by the tokens above. App-specific components live in `src/lib/components/` and are listed in §9.10+.

### 9.1 Buttons

| Variant             | Look                                            | Use for                                                                                           |
| ------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `default` (primary) | Amber fill, dark text                           | **One** main action per screen: « Démarrer le match », « Enregistrer », « Confirmer la victoire » |
| `secondary`         | `muted` fill                                    | Other actions                                                                                     |
| `outline`           | Border `--bp-border-strong`                     | Neutral alternatives, « Raté »                                                                    |
| `ghost`             | No fill, hover `muted`                          | Low-priority and row actions, « Annuler »                                                         |
| `destructive`       | `--destructive`                                 | Confirm button of a destructive dialog only                                                       |
| Shot buttons        | see §9.11                                       | Record page only                                                                                  |
| Side buttons        | Side soft background + side left bar, side text | Picking a winner (§9.12)                                                                          |

Sizes: `sm` 36px, `default` 44px, `lg` 56px (match screens). Labels: infinitive verb, sentence case, no emoji.

**Disabled buttons stay readable**: `muted` background + `muted-foreground` text (no washed-out pastel of the real color), plus a hint below or in a tooltip explaining why (« Sélectionne 1 verre »).

### 9.2 Cards and sections

- `Card` on `--card`, radius `xl`, padding `p-4` (phone) / `p-6`.
- Collapsible sections (player page): `Collapsible` with title in Barlow Condensed `text-lg`, chevron rotating, optional control (switch) on the right of the header. The **first chart and « Records » are open by default**; others closed.

### 9.3 Tables (stats)

- shadcn `Table`. Header: Inter 500 `text-xs`, `muted-foreground`, **normal case** (or Barlow Condensed uppercase `tracking-wide`, pick one app-wide — default: Barlow uppercase), bottom border `--bp-border-strong`.
- Rows: min-height 44px, separator `--border`, hover `muted`; whole row clickable when it opens a page (chevron at the end on phone).
- Numeric columns right-aligned, `tabular-nums`.
- Sortable headers: lucide `arrow-up` / `arrow-down` next to the active column, `arrow-up-down` faint on hover for others; `aria-sort` set.
- **Phone:** tables with more than 4 columns scroll horizontally **inside** the card with the first column sticky (`sticky left-0 bg-card`), and a fade on the right edge as a scroll hint. Never let a table push the page wider.
- **Color in tables** follows §10: accuracy columns are neutral; only result columns and deltas get color.

### 9.4 Badges

Pill, `text-xs`, Inter 500.

| Badge     | Style                                                             |
| --------- | ----------------------------------------------------------------- |
| Victoire  | `--bp-hit-soft` / `--bp-hit` + `check` icon                       |
| Défaite   | `--bp-negative-soft` / `--bp-negative` + `x` icon                 |
| En cours  | `--bp-counter-soft` / `--bp-counter` + pulsing dot                |
| Elo value | Neutral `muted` / `foreground`, `tabular-nums` (not side-colored) |
| Side      | Side soft / side text, with the side label                        |

### 9.5 Forms

- Labels above fields, `text-sm` `muted-foreground`. 16px input text.
- Player pickers (match setup): shadcn `Combobox` with search, multi-select chips showing the player tag + name; the chip border uses the side color. A player already picked on one side is disabled (with a hint) on the other side (frontend caveat: same player on both sides).
- Number of balls: a stepper (`−` 2 `+`), not a free text field.
- Validation on submit and on blur, messages in French under the field in `--destructive`.

### 9.6 Dialogs and sheets

- **Phone: bottom sheets** (shadcn `Drawer`, vaul-svelte) for everything triggered during a match (end of match, quick end, recalculation). **Desktop:** `Dialog`.
- Overlay `rgba(0,0,0,.6)`. Title in Barlow Condensed `text-xl`. Footer: ghost « Annuler » + one primary or side button.
- Destructive confirmations (« Réinitialiser les manches ») use `AlertDialog` with `destructive` confirm.

### 9.7 Feedback

- **Loading:** `Skeleton` blocks shaped like the content (no « Chargement... » text). Navigation cards on the home page show a spinner only on the tapped card, without disabling the others visually.
- **Errors:** every failed request shows something: inline message in the affected block, or a `Sonner` toast with « Réessayer ». Copy: « Impossible d'enregistrer le tir. Vérifie ta connexion et réessaie. » (frontend caveat 3).
- **Success:** toast only when the result isn't visible otherwise (« Liste de soirée enregistrée »).
- **Empty states:** icon 32px muted, one-line title, one action. E.g. no match yet: « Aucune partie ce soir » + « Démarrer un match ».

### 9.8 Navigation

- **Phone (< 768px): bottom tab bar**, 64px + safe-area inset, 4 items: Jouer (`play`), Classement, Historique, Hall of Fame. Active = amber icon + label. Liste de soirée and the theme switch live in a « Plus » item or in the header menu.
- **Desktop:** top bar `--card` with the logo « Beer Pong Tracker » (beer mug logo kept, as an SVG or lucide `beer`, no emoji), links with icons, active link underlined in amber, theme switch on the right.
- On the record page the bottom bar is **hidden** (full focus); the scoreboard bar has a back/menu button.

### 9.9 Home

- One **hero card** « Démarrer un match » (primary, `lg`, full width on phone), showing tonight's whitelist count (« 7 joueurs ce soir ») and, if one exists, a « Reprendre la partie #12 » secondary action.
- Below, the other entries as a compact list or 2-column grid of neutral cards with a lucide icon (not five different button colors).

### 9.10 Scoreboard (`Scoreboard.svelte`)

The heart of the match screens. Always dark (`--bp-board-*`), sticky at the top of the record page.

```
┌───────────────────────────────────────────┐
│ ‹   PARTIE #2 · MANCHE 4          ↶   ⚑   │  ← back, title (Barlow), undo, end menu
│  ● KEN·NOÉ                    LUC·THO ●   │  ← side labels, side-colored dots
│      [88]  2        –        3  [88]      │  ← DSEG7 LED, ghost segments
└───────────────────────────────────────────┘
```

- Score = cups sunk by each side (as today), LED `led-lg`.
- The side whose turn it is has its label in full side color and a 3px underline; the other side is muted.
- Score change: digit fades/flips in 400ms.
- On laptop/TV width the board grows (`led` up to 96px) and can be used as a display.

### 9.11 Turn banner, cup rack and shot buttons (record page)

**Turn banner** (under the scoreboard): side soft background + 3px left bar in side color (no radius on that side): « Au tour de Ken & Noé · 2 balles ». In counter: `--bp-counter-soft` background, amber bar, `swords` icon, « Contre : 1 verre à rentrer », pulses twice when it appears.

**Cup rack** (`CupRack.svelte`, replaces `CupTriangle`):

- Cups are 48px circles (≥ 44px at 360px width), triangle layout as today, labelled with their number.
- States: standing = `muted` fill + `border`; **selected** = amber fill, dark text, 2px ring; **hit** = transparent with dashed border and a muted `×`, not clickable; last standing cup after a full clear = standing with an amber dot.
- Remember: the rack shown is the **target** rack (the opponent's cups, glossary caveat). Title above it: « Verres visés ».

**Shot buttons** (`ShotButtons.svelte`), one row per player of the shooting side:

- Player tag + name on the left; three buttons, 56px high, full width split:
  - « Touché » — `--bp-hit` fill, `check` icon. Needs exactly 1 selected cup.
  - « Raté » — outline, `x` icon. Always enabled.
  - « Rebond » — `--bp-bounce-soft` fill, `--bp-bounce` text, icon. Needs exactly 2 selected cups.
- When disabled, show the hint (« Sélectionne 1 verre », « Sélectionne 2 verres »).
- After a shot: brief flash on the row (hit green / bounce violet / miss neutral), selection clears.

**Secondary actions**: « Défaire » = icon button in the scoreboard bar (with a toast « Tir annulé » after use). « Fin de partie » and « Fin rapide » live behind one « Terminer » (`flag`) button that opens the end sheet. They must never sit next to the shot buttons.

**Below the fold:** live accuracy per player (stat list, §9.14), then the recap grid (§9.13).

### 9.12 End of match sheet

- Title: « Qui a gagné ? ». Two large side buttons stacked (side soft background, side left bar, side label in full names, `trophy` icon), 64px high.
- **Fin rapide** tab/segment in the same sheet: two steppers « Verres restants » with a side color dot and side label each (not « Amine Side / Robin Side »), then the two side buttons. A side's button is enabled once both numbers are set.
- Ghost « Annuler » at the bottom.

### 9.13 Recap grid (`GameRecap`)

- One column group per turn, numbered; one row per player, grouped by side with a **side-colored left bar and the side label** (not black « A » / « B » bands). Header « Joueur » (not « PLAYER »).
- Cells 32×32px minimum, `rounded-sm`, centered text:

| Shot               | Cell                                             |
| ------------------ | ------------------------------------------------ |
| Hit                | `--bp-hit` fill, cup number in `--bp-on-hit`     |
| Bounce             | `--bp-bounce` fill, both cup numbers `7·5`       |
| Miss               | `muted` fill, `×` in `muted-foreground`          |
| Counter hit / miss | same as above + 2px `--bp-counter` inner outline |
| No shot            | empty, `—` faint                                 |

- Player column sticky; grid scrolls horizontally inside its card with a right-edge fade. Current turn highlighted with an amber top border on the record page.
- Legend under the grid (four small swatches with labels).
- Legacy matches: warning banner in `--bp-counter-soft` with `triangle-alert` icon, French copy: « Manches non calculées : les contres ne comptent pas pour cette partie. »

### 9.14 Stat tiles and player header (stats pages)

- **Player header:** name in Barlow Condensed `text-2xl`; Elo in LED `led-md` on a small scoreboard panel; below it the record `74–72` and Winrate. Fun extras (crown, titles) stay as content, rendered with lucide icons.
- **Stat tiles:** grid of neutral tiles (`muted` background, label `text-xs muted-foreground` above, value `text-xl` 600 `tabular-nums` below). 2 columns on phone, 4 on desktop. Values are **neutral**; a tile may show a small colored delta with arrow underneath when it's compared to something (e.g. « ▲ 2,1 pts vs moyenne »). Each stat has an info tooltip with its definition from the glossary. A tile that opens a page is clickable as a whole, except its « i ».
- Order: Parties, Winrate, Précision, Précision de contre, Clutch (≤ 3 verres), Rebonds par partie, Score de défense (with its tooltip: « Négatif = les adversaires visent moins bien contre toi »).

### 9.15 Leaderboard

- Rows: rank chip (Barlow, 28px circle; gold/silver/bronze fill for top 3 **by Elo**, neutral otherwise), player tag + name, Elo (LED for the top 3, Inter elsewhere), Parties, Winrate, Précision.
- **No full-row tints.**
- Phone: show Rang, Joueur, Elo, Winrate; Parties and Précision via horizontal scroll or a "plus de colonnes" toggle.
- Filter « Afficher tous les joueurs » as a `Switch` above the table; when off, rank numbers are recomputed for the visible list (frontend caveat 11).

### 9.16 History

- Evening group header: `Collapsible`, `calendar` icon, « Soirée du 5 au 6 déc. 2026 », « 4 parties » on the right, chevron.
- Evening stats table: Joueur, Parties, Winrate (result color per §10), Précision (neutral).
- Match card: time, two side columns (side color bar + player names + neutral Elo badges), result line « Victoire de Ken & Noé » with a `trophy` icon in the winning side's color; the winning column gets the side color border. Tap → recap.

### 9.17 Hall of Fame

- Six tabs under the title (Parties, Exploits, Carrière, Duos, Face-à-face, Hall of Shame), 44px high: active tab in amber with a 2px amber underline. On phone they stay on one line and scroll sideways, with a fade on the right edge.
- Cards in a 1-column (phone) / 2-column grid. Title Barlow Condensed with a lucide icon (no emoji), threshold as subtitle (« Min. 5 parties »).
- Rows: medal icon in gold/silver/bronze + rank number, names (wrap, never cut; sides separated by « vs »), date in `muted-foreground`, value right-aligned in `text-lg` 600 with its unit in `muted-foreground` (`127 tirs`, `±90 Elo`).

### 9.18 Liste de soirée

- Search field on top, then a list of rows: player tag, name, Elo (muted), and a `Switch` (not a table with checkboxes). Selected count sticky at the bottom with the primary « Enregistrer » button (« Enregistrer · 7 joueurs »).
- Quick actions: « Tout décocher », « Habitués » (defaults).

### 9.19 Charts (LayerChart via shadcn `Chart`)

- **Elo au fil du temps:** line `--chart-1` (amber), 2px, points only on hover/selection; reference line at 1 000 dashed `--chart-5`; axes `muted-foreground` 12px. Segmented control `Parties` / `Dates`:
  - **Parties:** one point per match or series; area fill 10% amber; tooltip card with date, opponent(s), variation (signed, colored).
  - **Dates:** one point per evening (noon to noon), no area fill. Step line at the Elo of the end of each evening, from 1 000 to today, ending with a dot at the current Elo. Behind it, a range bar per evening (amber at 35%, 5px wide, 3px on phone) from the lowest to the highest Elo reached. X axis: first of the month, year on January (« nov. », « janv. 2026 »), at least 64px per label. Y axis: bounds rounded to 100, 1 000 always in view. Hover or tap selects the nearest evening only: one dot, one vertical line, and a tooltip with the evening, Elo before → after with the change, games with the record, min. and max. No opponents.
- **Précision par verres restantes:** neutral bars (`--chart-5` at 60%), the clutch range (3 → 1) in amber, value labels above bars in `text-xs`, x-axis label « Verres restants (adversaire) ». No red→green gradient.
- Side-comparison charts (future) use `--chart-2` / `--chart-3`.

---

## 10. Color rules for stats

The old `hsl(120 × percent / 100, …)` red→green scale is **removed**. Instead:

| Data                                        | Rule                                                                                                                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accuracy, counter accuracy, clutch, bounces | Always neutral text                                                                                                                                                        |
| Winrate                                     | Neutral between 45 % and 55 %; ≥ 55 % `--bp-hit`; ≤ 45 % `--bp-negative`                                                                                                   |
| Deltas (Δ Préc., Δ WR, defense score)       | Neutral when \|Δ\| < 2 pts; beyond, green or rose **from the player's point of view** (e.g. opponent accuracy lower than usual = good = green), always with ▲/▼ and a sign |
| Elo variation                               | Green with `+`, rose with `−`, neutral for 0                                                                                                                               |
| Victoire / Défaite                          | Badges §9.4                                                                                                                                                                |

Thresholds live in `src/lib/constants.ts` (`WINRATE_NEUTRAL_BAND = 5`, `DELTA_NEUTRAL_BAND = 2`).

---

## 11. Writing rules (French)

- **All UI text in French.** Replace the English leftovers: « Players » → « Joueurs », « Team X won! » → « Victoire de Ken & Noé », « Quick games have no recap » → « Partie terminée en fin rapide : pas de détail des tirs », « PLAYER » → « Joueur », the legacy-rounds warning (§9.13).
- **Vocabulary** (glossary): Partie (not "match"/"game" in UI, except « Démarrer un match » may become « Nouvelle partie »), Tir, Verre (not « Ecocup »), Manche, Contre, Rebond, Liste de soirée, Soirée. **Keep « Winrate »**; use **« Parties »** instead of « Nb games » / « Joués ». « Rebonds par game » → « Rebonds par partie ».
- Address the user with **tu**, consistently (« Sélectionne 1 verre », « Qui a gagné ? »).
- Buttons: infinitive verb, 1–3 words, no emoji, no exclamation mark: « Démarrer », « Enregistrer », « Terminer la partie ».
- Fix: « Ecocups restante » → « Verres restants »; « Verre mis » → « Verres rentrés »; « Sélectionnez l'équipe gagnante » → « Qui a gagné ? ».
- French typography: space before `:` `?` `!` `%` (narrow non-breaking), « » quotes.
- Errors say what happened and what to do; never show raw exception text.

---

## 12. Accessibility

- AA contrast minimum for all text/background pairs above; verify any new pair.
- Never rely on color alone: sides always carry names; results carry icons (`check`/`x`) and signs; recap cells carry text.
- Touch targets ≥ 44px (≥ 56px for shot buttons and winner buttons).
- Visible focus ring (`ring-2 ring-ring ring-offset-2 ring-offset-background`) on every interactive element.
- Sortable tables expose `aria-sort`; icon-only buttons have `aria-label`.
- Record page keyboard shortcuts on desktop: `1`–`0` select cups (0 = 10), `T` Touché, `R` Raté, `B` Rebond, `Ctrl+Z` Défaire.

---

## 13. Do / Don't (from the current screens)

| Don't (today)                                                                | Do                                                                                                                    |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Five home buttons in five colors, yellow with white text                     | One amber hero action, neutral cards for the rest                                                                     |
| « Team Amine » / « Team Robin » as the label of a side's players             | Side color + player tags (`KEN·NOÉ`) or names (`Ken & Noé`); `Amine side` / `Robin side` only to name the side itself |
| « Raté » in red, « Fin de partie » in red, side B in red                     | Raté neutral; end actions behind « Terminer »; red = side B only                                                      |
| Washed-out disabled « Touché » / « Rebond »                                  | Readable muted disabled state + hint                                                                                  |
| « Défaire », « Fin de partie », « Fin rapide » as big buttons under the rack | Undo icon in the scoreboard bar; end actions in a sheet                                                               |
| Grey cups where hit vs standing vs selected are hard to tell apart           | Standing / amber selected / dashed hit with ×                                                                         |
| Tiny recap grid with black A/B bands and « PLAYER »                          | 32px cells, side bars, French headers, sticky player column, legend                                                   |
| Player card where every stat has a different color                           | Neutral stat tiles + LED Elo header                                                                                   |
| Full-row yellow/grey/bronze podium                                           | Rank chips and medals                                                                                                 |
| `76.56%`, `0.04`, `NaN`                                                      | `76,6 %`, `0,04 / partie`, `—`                                                                                        |
| Red→green gradient on every ratio                                            | Color only for results and notable deltas (§10)                                                                       |
| Tables overflowing the phone screen                                          | Horizontal scroll inside the card, sticky first column                                                                |
| Emojis as icons (📜 🗓 🎯 🏓 ⚡ ⚙️)                                          | lucide icons from the §8 table                                                                                        |
| Centered white modals on phone                                               | Bottom sheets                                                                                                         |
| « Chargement... » text, silent failures                                      | Skeletons, inline errors and toasts                                                                                   |
