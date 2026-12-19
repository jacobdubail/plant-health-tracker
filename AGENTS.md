# Plant Health Tracker

Personal, single-owner app for tracking indoor plants. Pre-code: design is done, implementation has not started.

## Read first

- `GLOSSARY.md`: domain language. Use these terms exactly (Plant, Check-in, Health Assessment, Care Plan, Recommendation, Care Note, Watering, Watering Day, etc.).
- `docs/adr/`: decisions not to relitigate (shared Watering Days; Pl@ntNet for ID + Claude for health).
- PRD: GitHub issue #1 (`gh issue view 1`). User stories, module interfaces, testing plan, out of scope.

## Stack (decided)

Next.js App Router on Vercel, Neon Postgres + Drizzle, private Vercel Blob, Claude Sonnet via AI Gateway (AI SDK), Pl@ntNet API, self-hosted Web Push (VAPID), Vercel Schedules, Clerk (GitHub sign-in only, allowlist of one), Vitest.

## Constraints

- Domain logic behind route handlers with typed contracts so a future Expo app can reuse the backend.
- Production domain `plants.jacobdubail.com`; DNS is on Cloudflare and the owner adds records. Clerk records must be DNS-only (not proxied).
- Timezone `America/Los_Angeles`; push at 8:30am on days with Plants due.
- Provision integrations via `vercel integration` before writing code against them.

## Workflow

- Issues are tracked on GitHub; agent-ready issues carry `ready-for-agent`.
- Next step: `/to-issues` on #1, starting with project setup and the Watering Scheduler.
