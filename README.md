# Plant Health Tracker

Personal app for tracking indoor plants: identify a plant from a photo, get a watering schedule and health assessment, and log photo Check-ins over time.

- Domain language: [GLOSSARY.md](./GLOSSARY.md)
- Decisions: [docs/adr/](./docs/adr/)

## Local setup

Requires Node 24 and pnpm. The Vercel project is `missing-piece-studios/plant-health-tracker`.

```bash
pnpm install
vercel link --scope missing-piece-studios --project plant-health-tracker
vercel env pull .env.local --yes
pnpm db:migrate
pnpm dev
```

| Script | What it does |
|---|---|
| `pnpm test` | Vitest, once |
| `pnpm typecheck` | Next route types, then `tsc` |
| `pnpm db:generate` | Write a migration from `src/server/db/schema.ts` |
| `pnpm db:migrate` | Apply migrations to `DATABASE_URL_UNPOOLED` |
| `pnpm dlx tsx scripts/record-assessor-fixture.mts <photo> <name> [species]` | Record one live Health Assessment as a test fixture (one Gateway call) |

## Access

Sign-in is Clerk with GitHub only, restricted to an allowlist. As a second lock, the app serves data only to the Clerk user in `OWNER_USER_ID` and fails closed when it is unset. Route handlers return 401 when signed out and 403 for any other account.
