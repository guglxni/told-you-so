# Hackathon log

- **Project:** Told You So
- **Event:** Build Break
- **What it does:** Friends seal predictions that nobody can read early, the server included; at the chosen second every screen opens them together, and the answer is settled by evidence and the room.
- **Live app:** not deployed
- **Repo:** https://github.com/guglxni/told-you-so
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/presence, @firecrawl/firecrawl-convex, @daytona/convex, @instabox-sh/convex
- **Partner stack:** convex
- **Convex features:** schema, indexes, realtime queries, mutations, actions, scheduled functions, crons, HTTP actions, file storage, typed environment variables, components
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-26T02:03:03Z
- **Last updated:** 2026-12-26T02:04:00Z

## Partner evidence

- **Convex:** one transaction stores the public key and opens every screen, the scheduler closes and opens each envelope, live queries carry votes and evidence, and the site is served from the same deployment (`convex/schema.ts`, `convex/envelopes.ts`, `convex/opening.ts`, `convex/settling.ts`, `convex/convex.config.ts`)

Daytona, Instabox, Firecrawl and Sentry are wired in and switch on with their keys (`convex/machines.ts`, `convex/pages.ts`, `convex/crons.ts`, `src/sentry.ts`). They have passed against stand-in servers only. Each joins the list above after its first run against the real service.

## Log

### 2026-12-26 - 4ccee81
The starting point, written and tested on 25 December before this repo existed and committed here unchanged: a small prototype of the code that seals, settles and scores: drand timelock encryption, a fingerprint over every seal, a check that a quote is really on the page, and a race program. 16 tests. It became `shared/seal.ts`, `shared/settle.ts` and `runners/race.py`.

### 2026-12-26 - f352525
Built the app around it. Rooms by link with no account, sealing in a Web Worker, an opening driven by the scheduler, settling by readers and votes, a one-minute practice race with three house players, a sample room, and a page where anybody can check an opened envelope. Convex features: schema, indexes, queries, mutations, actions, scheduled functions, crons, an HTTP action, file storage and six components (`convex/`, `src/`, `shared/`).

Fixed eleven faults found in the prototype, each with a test. The ones that mattered most: a phone with a slow clock could not open the envelope, a one in six guess could not be given honestly, and "1,204" and "1204" counted as different answers (`shared/seal.ts`, `shared/settle.ts`, `tests/`).

Wired in Daytona and Instabox for the race, Firecrawl for page questions, and Sentry for late openings. Running them against stand-in servers showed that a page question settling at its opening second was never read, because the reading ran before the key arrived. It now starts from the opening (`convex/opening.ts`, `convex/pages.ts`).

Two separate browsers sealed, opened within a tenth of a second of each other, settled and checked, on a local Convex backend serving the site itself. 37 unit tests pass. Not run yet: Convex Cloud, real partner accounts, a real phone (`e2e/two-screens.spec.ts`).

### 2026-12-26 - 7b191ec
Added the design docs, the maths behind the sealing and the points, rules for coding agents, and CI that runs the type check, the tests and the build on every push (`docs/`, `AGENTS.md`, `.github/workflows/ci.yml`).
