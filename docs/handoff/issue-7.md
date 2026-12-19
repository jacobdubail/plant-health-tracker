# Handoff: #7 Watered all due, Watering history, and undo

Written 2026-12-19, after #24, #25 and #26 merged. `main` is at `937649d`.

## Read first

- `AGENTS.md`, `GLOSSARY.md`, `docs/adr/0001-shared-watering-days.md`.
- Issue #7 (`gh issue view 7`) and the PRD (#1).
- `node_modules/next/dist/docs/` before writing Next.js code. This is Next 16.5 with `cacheComponents`, `partialPrefetching` and `reactCompiler`.

## Owner direction (applies to #7 and everything after)

- **Every screen gets its own route.** No single-page flows that swap views in client state. A Plant page is `/plants/[plantId]`; the bulk Watered flow should be a route too.
- **Server-render by default.** Load data in Server Components. Client components are small leaves (a button, a form) that call a route handler and then `router.refresh()`.
- **Composable components.** Prefer small components with children/slots over boolean-prop variants.
- **Contrast is broken in dark mode, fix later.** `src/app/globals.css` flips `--foreground` to `#ededed` under `prefers-color-scheme: dark`, but cards hardcode `bg-white` (8 places in `src/app`), so text is near-white on white. There are no `dark:` variants anywhere. Don't add new `bg-white`; use `bg-background` / theme tokens so the later UI pass is smaller.

## What exists

| Piece | Where |
| --- | --- |
| `waterings` table, unique `(plant_id, watered_on)`, cascade on Plant delete | `src/server/db/schema.ts:117` |
| Pure schedule math: `planWatering(facts, settings, now)` | `src/domain/plant-schedules.ts` |
| `loadPlants(ownerId, { plantId?, now? })` returns `{ today, plants, dueToday, overdue }` | `src/server/plants.ts:21` |
| `logWatering` (idempotent per day, rejects future dates, 404 for archived/unknown) | `src/server/plants.ts:95` |
| `POST /api/plants/[plantId]/waterings` (empty body = today) | `src/app/api/plants/[plantId]/waterings/route.ts` |
| `GET /api/today` | `src/app/api/today/route.ts` |
| Contracts: `localDateSchema`, `plantWateringSchema`, `todayResponseSchema`, `logWatering*Schema` | `src/contracts/plants.ts` |
| Today view + per-Plant `WateredButton` | `src/app/page.tsx`, `src/app/watered-button.tsx` |
| Due labels | `src/lib/due-label.ts` |

**Undo already recomputes correctly.** The next due date comes from `max(watered_on)`. Deleting the latest Watering makes the prior one the latest. If none remain, the Plant's creation date is used and the result is marked `lastWateredAssumed`. No schedule code needs to change for undo.

## What's missing

- **There's no Plant page yet.** `/plants/[plantId]` doesn't exist. #7 has to create it, at minimum with the photo, nickname, next due date and Watering history. #12, #13 and #15 will add more to it, so build it as composable sections.
- No bulk endpoint, no history query, no delete.

## Suggested shape (recommendation, not decided)

Contracts in `src/contracts/plants.ts` (or a new `src/contracts/waterings.ts`):

- `POST /api/waterings`
  - Request: `{ plantIds: uuid[] (min 1), wateredOn?: LocalDate }`.
  - Response 201: `{ waterings: Watering[], plants: PlantSummary[] }`.
  - Log all rows in one `db.batch` / multi-row insert with `onConflictDoNothing`.
  - Return 404 if any id isn't an active Plant the owner owns, and write nothing in that case.
- `GET /api/plants/[plantId]/waterings`: returns history newest first, `{ waterings: { id, wateredOn, createdAt }[] }`.
- `DELETE /api/plants/[plantId]/waterings/[wateringId]`: returns `{ plant: PlantSummary }` with the recomputed due date. Return 404 if the Watering isn't on that Plant.

Routes:

- **`/water`** (or `/today/water`): a server-rendered list of due + overdue Plants as checkboxes, all ticked. The client part is only the form submit. The Today view links to it with a "Watered all due" button.
- **`/plants/[plantId]`**: a server-rendered Plant page with a Watering history section. Each row gets a small client "Undo" button that DELETEs, then calls `router.refresh()`. PlantCards on the home page link here.

## Gotchas

- **neon-http has no interactive transactions.** Use `db.batch([...])` for multi-statement writes (see `src/server/check-ins/drizzle-repository.ts`).
- **Every query must scope by `ownerId`.** `waterings` has no owner column, so join through `plants`.
- **Type route handlers with `RouteContext<"/api/...">`.** `params` is a Promise.
- **Pages gate with `requireOwnerPage()`; handlers use `requireOwner()`.** Handlers return `{ response }` when signed out.
- **"Today" means the owner's timezone** (`getOwnerSettings(ownerId).timezone`). Use `localDateIn`, never UTC dates.
- **Preview, Production and Development share one Neon DB and one Blob store.** Test rows are real data.
- **#7 needs no Gateway calls.** Don't record new fixtures.

## Verify

- Run `pnpm test && pnpm typecheck && pnpm lint && pnpm build`.
- Add unit tests for the bulk-log and undo service functions, plus the contract parse.
- On the preview, follow the recipe in the agent memory (`preview-verification`):
  1. Mint a Clerk session for `user_3NhpC1sg52AOz02BIdbunRbJgId`.
  2. Call routes with `vercel curl --deployment <url> -- -H "Authorization: Bearer <jwt>"`.
  3. Create a Plant (one live Gateway call), bulk-log, undo, and check the due date reverts.
  4. Clean up: delete the Plant (cascade), its `verify-*` blob, and revoke the session.
- Ask the owner to try the bulk flow and undo on their phone. The browser UI from #5/#6 was checked by the owner on a phone, not by an agent.

## Loose ends from #5/#6

- `AI_GATEWAY_MODEL` is type Secret in Preview/Production, not Config. Switching it needs `vercel env rm`, which waits on owner approval.
- There are two leftovers from #4 verification: the Species row `Epipremnum aureum` and the blob `photos/user_3NhpC1sg52AOz02BIdbunRbJgId/agent-e2e-check.jpg`.
- The Pl@ntNet agreement check on later Check-ins is part of #12.
