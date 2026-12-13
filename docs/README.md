# Beer Pong Elo: technical documentation

This folder describes the Beer Pong Elo application well enough to design and build new features without reading the code first.

| Document                               | Content                                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [glossary.md](glossary.md)             | Domain vocabulary shared by pages and API (match, side, shot, round, counter, whitelist, stats…)                                   |
| [frontend.md](frontend.md)             | Client-side app: architecture, routing table, UI kit, features grouped by EPIC, how to add a feature                               |
| [backend.md](backend.md)               | API endpoints + Prisma: architecture, database schema, endpoint list, scripts, migrations, main features, how to add a feature     |
| [rounds.md](rounds.md)                 | How turns, rounds and counters (« contres ») are computed while recording, and how they are recomputed afterwards                  |
| [elo.md](elo.md)                       | The rating formula used when a match ends, with worked examples                                                                    |
| [../STYLE_GUIDE.md](../STYLE_GUIDE.md) | Design system: colours, type, components, copy; [frontend.md §3](frontend.md#3-ui-kit--design-system) says where it is implemented |

## The application in one paragraph

Friends play **beer pong** and keep a ranking. Every person is a **player** with an **Elo** rating (starts at 1000). Before an evening, someone ticks who is present in the **whitelist** (« Liste de soirée »), so the leaderboard and the match setup only show them. A match opposes two **sides**, « Amine » (A) and « Robin » (B), named after two regulars. In **match setup** the scorer picks the players of each side and the **number of balls per round**. On the **record** screen, the side whose turn it is gets a 10-cup triangle; for each throw the scorer selects the cup(s) and presses « Touché », « Raté » or « Rebond » next to the thrower. Throws are grouped into **rounds**; a side that clears all 10 cups forces the other side into a **counter** (« contre »): if they don't sink enough cups back, the match is over. The scorer then picks the winner (« Fin de partie ») or types the cups left on each side (« Fin rapide »). Each player's Elo moves by the same amount as their side's, their **statistics** are refreshed, and the match appears in the **history** (grouped by evening), on each **player page** (charts, matchups) and possibly in the **Hall of Fame**.

## Repository

| Folder                                  | Stack                                                                          | Role                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `src/lib/pages/`, `src/lib/components/` | Svelte 5, sv-router, Tailwind CSS 4, shadcn-svelte, LayerChart, @lucide/svelte | Client-side single-page app                                                 |
| `src/routes/api/`                       | SvelteKit 2 `+server.ts` endpoints                                             | JSON API                                                                    |
| `src/lib/server/`                       | TypeScript                                                                     | Server-only logic shared by endpoints                                       |
| `prisma/`                               | Prisma 6, PostgreSQL                                                           | Schema and migrations                                                       |
| `scripts/`                              | Node scripts using Prisma                                                      | One-off maintenance (Elo backfill, rounds backfill, delete ongoing matches) |

Front and back live in **one SvelteKit project** and are deployed together as a single Node server (`@sveltejs/adapter-node`). SvelteKit only serves the API and one catch-all page; the pages themselves are routed in the browser by `sv-router` (see [frontend.md › Routing](frontend.md#2-routing-table)).

## Running it

| Step             | Command                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Install          | `npm install`                                                                                                                  |
| Start a local DB | `docker compose up -d --wait` with a local `docker-compose.yml` (gitignored; see below)                                        |
| Configure DB     | `cp .env.example .env`, or create `.env` with `DATABASE_URL="postgresql://user:password@host:5432/db"`                         |
| Apply migrations | `npx prisma migrate deploy` (or `npx prisma migrate dev` when changing the schema)                                             |
| Dev server       | `npm run dev` (Vite, port 5173)                                                                                                |
| Production       | `npm run build` then `npm start` (`node build`, port 3000 by default, `PORT` to change)                                        |
| Checks           | `npm run check` (svelte-check), `npm run lint` (prettier + eslint), `npm run format`                                           |
| Maintenance      | `npm run backfill:elo`, `npm run backfill:rounds`, `npm run delete:ongoing` (see [backend.md › Scripts](backend.md#7-scripts)) |

A minimal `docker-compose.yml` for a local database, matching `.env.example`:

```yaml
services:
  db:
    image: postgres:16
    environment: { POSTGRES_USER: beerpong, POSTGRES_PASSWORD: beerpong, POSTGRES_DB: beerpong }
    ports: ['5432:5432']
    volumes: [beer-pong-data:/var/lib/postgresql/data]
volumes:
  beer-pong-data:
```

There are no automated tests.

## Conventions used in these docs

- File paths are relative to the project root (`src/...`, `prisma/...`).
- UI labels are quoted as they appear in the app, mostly in French.
- **⚠ Caveat** marks behaviour that is surprising or fragile and that a new feature is likely to trip over.
