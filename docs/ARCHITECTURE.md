# Architecture

How Told You So is built. What it does is in [PRD.md](PRD.md), and each partner's job is in [PARTNERS.md](PARTNERS.md).

**The idea in one sentence:** the server stores seals it cannot read, and the key that opens them comes from a public clock at the chosen second, so opening early is outside the operator's control.

This matches the app's code as it stood on 26 December 2026, with 37 tests passing. Parts marked **later** aren't built yet. Where the code and this file differ, the code is right about what the app does.

## The core

```mermaid
flowchart LR
  A["Phone or laptop<br/>seals and opens"] -->|locked text + fingerprint| C[("Convex<br/>rooms, seals, stages")]
  C -->|one update to every screen| A
  D["drand quicknet<br/>public clock"] -->|key at the chosen second| C
  C -->|same command| R1["Daytona"]
  C -->|same command| R2["Instabox"]
  C -->|settling page| F["Firecrawl"]
  R1 -->|reading| C
  R2 -->|reading| C
  F -->|quote and picture| C
  C -->|envelope fingerprint| W["Outside copies<br/>Calendar, Git Cafe"]
```

Sentry sits around this core now. In a later release AssemblyAI, Mastra, Photon, WorkOS, Supermemory, Composio and Anchor Browser join it, then Treg, Git Cafe and Hedra. The outside copies of the fingerprint are later too. With every partner switched off, people can still ask, seal, open and settle.

## One envelope, start to finish

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as Convex
  participant D as drand
  B->>C: envelopes.create (terms fixed, round chosen)
  Note over C: runAt(sealBy) lock, runAt(opensAt) start
  B->>B: worker: sealCall(call, round)
  B->>C: envelopes.seal (locked text, fingerprint)
  C->>C: lock: one fingerprint over terms and seals
  C->>D: opening.getBeacon (round)
  D-->>C: signature = the key
  C->>C: check signature, store key and stage in one transaction
  C-->>B: every subscribed screen gets the key
  B->>B: openCall for each seal, compare fingerprints
  C->>C: readCalls opens its own copy, for scoring
  C->>C: settle runs after the calls, each reading and each vote
```

### Stages

Until it opens, an envelope only moves forward. After that, the one thing that can change is the result, and only the voters can change it.

| From | To | Moved by | When |
|---|---|---|---|
| (new) | `sealing` | `envelopes.create` | Someone asks |
| `sealing` | `locked` | `envelopes.lock` | At `sealBy`, by the scheduler |
| `locked` | `open` | `opening.open` | A checked key for the envelope's own round arrives |
| `open` | `settled` | `settling.settle` | The calls are read and it is past `settleAt`, and two readers agree or the voters do |
| `open` | `no_call` | `settling.settle` | More than half of the voters say it can't be told |
| `settled` or `no_call` | either, with a new answer | `settling.settle` | More than half of the voters overrule it. Points are worked out again |

## How sealing works

The maths is in [math/01-SEALING.md](math/01-SEALING.md) and [math/02-FINGERPRINTS.md](math/02-FINGERPRINTS.md).

1. `openingRound()` turns the opening time into a drand round number. It is fixed when the question is made, and `opensAt` moves to the second that round is published.
2. The browser packs the call with the envelope id, the seat id and 32 random bytes, then pads it to 2,048 bytes.
3. `sealCall()` returns two things: the locked text, and a SHA-256 fingerprint of the packed call. Only those go to Convex.
4. At closing, `lock` hashes the terms and every fingerprint into one envelope fingerprint. Each browser that is watching notes it, and in a later release a copy goes outside the app.
5. At opening, Convex fetches the drand signature, checks it against the pinned public key, and stores it in one transaction.
6. Each browser opens every seal itself and compares it with its fingerprint. The server does the same separately, only to score.

```ts
const { sealed, commitment } = await sealCall(call, env.round);        // browser, before closing
const call = await openCall(sealed, commitment, env.beacon);           // anyone, after opening; throws if altered
```

### Measured

Headless Chromium 158 on a cloud machine, 375 px wide, 26 December 2026. "Slowed" uses the browser's own processor throttle, which only stands in for a phone. **Nobody has timed a real phone yet.**

| | Full speed | Slowed 4 times | Slowed 6 times |
|---|---|---|---|
| Seal one call | about 20 ms | 105 to 181 ms | 129 to 183 ms |
| Open one seal | about 30 ms | 148 to 297 ms | 188 to 275 ms |

- The first seal after loading took 189 ms at full speed, so the app starts loading the code when somebody touches the form.
- Ten seals on a slow phone take around two seconds. Open them one at a time behind the flap animation, and show each card as it is ready.
- A sealed call is always 3,331 characters.
- The sealing code is about 64 KB gzipped, in its own file. The home page doesn't load it.
- The app does both in a Web Worker, so the screen stays smooth. These times were measured on the page's own thread, before that.

## What the proof covers

Put this table on the "check it yourself" page. Saying what it does not prove wins more trust than a bigger claim.

| Claim | True? | Why |
|---|---|---|
| We cannot read a call early | Yes, if drand is honest | The server never holds the call or the key |
| We cannot change a call after closing | Yes | It would stop matching the published fingerprint |
| We cannot change the question, the rule, the times or the names after closing | Yes | All are part of the envelope fingerprint |
| We cannot quietly drop a call after closing | Yes, for anyone whose browser noted the fingerprint, and for everyone once a copy sits outside the app | The seat's fingerprint is part of the whole |
| We cannot drop a call before closing | **No** | The friend can check that their own fingerprint is listed at closing |
| It proves who typed the call | **No** | It proves which seat link was used |
| It hides spoken calls from everyone | **No** | AssemblyAI hears the audio. Typing avoids that |
| It cannot fail | **No** | Enough drand operators acting together could open early. If drand shut down first, the seals might never open. [drand says both](https://docs.drand.love/docs/timelock-encryption/) |
| It protects against a tampered web page | **No** | We serve the page. The public repo and the check page are the answer to that |

## Data

The schema is `convex/schema.ts`.

| Table | Holds | Rule |
|---|---|---|
| `rooms` | Name, the random code in its link, whether it is the sample | Anyone may look at the sample. Nobody can join it |
| `seats` | Name, hashed link secret, whether it is a house player, and the WorkOS user id if someone kept it | The secret itself is never stored. House seats pick at random and never vote |
| `envelopes` | Question, kind, options, rule, three times, drand round, stage, who sealed, fingerprint, key, answer, and why | Only `settling.ts` writes `answer` and `why` |
| `seals` | Locked text, fingerprint, times changed | One per seat |
| `calls` | The opened calls, points, stamp | Written once, after opening. `callsRead` on the envelope says when it is done |
| `readings` | Reader, value, fact, quote, printed output, picture, problem | Added to, never edited |
| `votes` | One answer per seat, or `cant_tell` | Only people who sealed count. If no friend sealed, those seated by closing |
| `sightings` | How late each screen lifted its flaps | One per seat |

Later adds to these: a Photon chat on `seats`, a locked voice note on `seals`, and the address of the outside copy on `envelopes`.

Ids inside a seal (`envelopeId`, `seatId`) are what stops one person copying another's seal: the copy opens, but it names the wrong seat.

## Functions

| Function | Kind | Who calls it | Does |
|---|---|---|---|
| `practice.begin`, `again` | mutation | Browser | A room, your seat, three house players and a race that opens 8 seconds after the time to seal its starter picked |
| `people.createRoom`, `join`, `room`, `clock` | mixed | Browser | Rooms, seats, the table, the server's time |
| `people.me`, `keep`, `moveSeat` | query, mutation | Browser, signed in | Your seats across rooms, tying one to your account, moving it to a new device |
| `people.listen` | action | Browser, with a seat, before closing | A one-minute pass, so the browser sends its sound straight to AssemblyAI |
| `envelopes.create` | mutation | Browser | Fixes the terms, picks the round, books closing and opening |
| `envelopes.seal` | mutation | Browser | Stores or replaces one seat's seal before `sealBy` |
| `looking.view` | query | Browser | The envelope as one seat may see it. Locked text is withheld until closing |
| `looking.proof` | query, and `GET /api/proof` | Anyone, after opening | Everything needed to check an envelope without the app |
| `envelopes.lock` | internal mutation | Scheduler | Stage `locked`, `sealedNames`, `root`, and wakes the machines |
| `opening.start` | internal mutation | Scheduler | Starts the fetch and checks back every 15 seconds until the key is stored |
| `opening.getBeacon` | internal action | `start` | Tries three drand relays in turn, twelve times, and checks the signature |
| `opening.open` | internal mutation | `getBeacon` | Stores the key and the stage together, then starts the readers |
| `opening.readCalls`, `saveCalls` | internal | `open`, and again at 10 and 40 seconds if needed | The server's own copy of the calls, for scoring |
| `machines.warmUp`, `race` | internal action | `lock`, `open` | Prepares both machines, then runs `race.py` on each |
| `pages.readPage`, `readAgain` | action, mutation | `open` at `settleAt`, or a friend | Firecrawl reads the page. Code checks the quote |
| `settling.addReading` | internal mutation | The readers | Adds one row, then settles |
| `settling.vote`, `settle` | mutation, internal | Browser, `saveCalls`, `addReading` | `decide()`, then `score()`. Runs again after every vote |
| `crons.sweep` | internal mutation | Every 5 minutes | Pushes on anything late, and tells Sentry |
| `practice.fill` | internal action | You, once after deploying | Builds the sample room with real seals |

## Files

`convex/` is kept small on purpose: sixteen files with `package.json`, each short enough to read in one go.

### Now

| # | File | Does |
|---|---|---|
| 1 | `convex/schema.ts` | Tables |
| 2 | `convex/convex.config.ts` | Components and key names, one comment each |
| 3 | `package.json` | Packages and scripts |
| 4 | `convex/crons.ts` | The sweep, and Sentry's check-in |
| 5 | `convex/envelopes.ts` | Ask, seal, lock |
| 6 | `convex/http.ts` | `/api/proof` |
| 7 | `convex/keys.ts` | Which partner keys are really set |
| 8 | `convex/looking.ts` | What a seat may see, and the proof |
| 9 | `convex/machines.ts` | Daytona and Instabox |
| 10 | `convex/opening.ts` | Fetch the key, open, read the calls |
| 11 | `convex/pages.ts` | Firecrawl |
| 12 | `convex/people.ts` | Rooms, seats, limits, the table, kept seats, the pass to speak |
| 13 | `convex/practice.ts` | The practice race and its house players, and the sample room |
| 14 | `convex/presence.ts` | Who is here. The component's hook calls it by this file's name |
| 15 | `convex/settling.ts` | Decide, score, vote |
| 16 | `convex/auth.config.ts` | Whose sign-ins count: WorkOS, or nobody when it is off |

Outside `convex/`: `shared/` (used by browser and server: `seal`, `settle`, `heard`, `race`, `check`, `hash`, `runners`), `runners/race.py` (what both machines run, copied into `shared/runners.ts` by `npm run embed`), `src/` (screens, and the sealing worker), `tests/`, `e2e/`, `scripts/`.

### Before more files

Merge before adding, in one commit with no change in behaviour:

| Merge | Into |
|---|---|
| `machines.ts`, `pages.ts` | `convex/readers.ts` |
| `looking.ts` | `convex/envelopes.ts` |
| `keys.ts` | `convex/people.ts` |

If the files below are ever added:

- `referee.ts` and `witness.ts` start with `"use node"`, so they can hold only actions.
- Keep tests out of `convex/`. They live in `tests/`.

## Config

`convex/convex.config.ts` is where a reader sees every partner at once. Two things about it aren't obvious:

- **Convex refuses to deploy without a value for Firecrawl, Instabox and the WorkOS client id.** So those three are required, and the word `off` means "no key yet". `npm run keys` fills it in, and `keys.ts` treats `off` as missing. Every other key is optional.
- **`httpPrefix: "/api"`** puts our own endpoints under `/api`, because the site owns `/`.

For a later release, this version with all eleven components was type-checked on 26 December 2026 against the versions in [REPOS.md](REPOS.md). Take each partner's lines when you add that partner, so the repo never names a key that nothing reads. Keep the `off` rule for the two that need it.

```ts
// convex/convex.config.ts
import { defineApp } from "convex/server";
import { v } from "convex/values";
import daytona from "@daytona/convex/convex.config.js";
import firecrawl from "@firecrawl/firecrawl-convex/convex.config";
import instabox from "@instabox-sh/convex/convex.config.js";
import photon from "@photon-ai/convex/convex.config";
import presence from "@convex-dev/presence/convex.config";
import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import supermemory from "@waynesutton/convex-supermemory/convex.config.js";
import workflow from "@convex-dev/workflow/convex.config";
import workOSAuthKit from "@convex-dev/workos-authkit/convex.config";

const key = v.optional(v.string()); // a missing key turns one feature off, never the app

const app = defineApp({
  httpPrefix: "/api", // webhooks live under /api, the site owns /
  env: {
    FIRECRAWL_API_KEY: v.string(),      // reads the settling page
    DAYTONA_API_KEY: v.string(),        // runs the settling command, first machine
    INSTABOX_API_KEY: v.string(),       // runs it again, second machine
    SENTRY_DSN: key,                    // late openings and browser errors
    ASSEMBLYAI_API_KEY: key,            // speech to text, spoken results, models
    ANCHORBROWSER_API_KEY: key,         // second reader for pages that need clicks
    COMPOSIO_API_KEY: key,              // puts dates and the fingerprint in a calendar
    GITCAFE_TOKEN: key,                 // public list of fingerprints
    PHOTON_PROJECT_ID: key, PHOTON_API_KEY: key, PHOTON_WEBHOOK_SECRET: key,
    SUPERMEMORY_API_KEY: key,           // remembers opened calls, one namespace a room
    TREG_TOKEN: key,                    // counted facts: views, ranks, prices
    WORKOS_CLIENT_ID: key, WORKOS_API_KEY: key, WORKOS_WEBHOOK_SECRET: key,
  },
});

app.use(staticHosting, { httpPrefix: "/" });
app.use(rateLimiter);
app.use(presence);
app.use(workflow);
app.use(photon);
app.use(workOSAuthKit, { env: { WORKOS_API_KEY: app.env.WORKOS_API_KEY } });
app.use(firecrawl, { env: { FIRECRAWL_API_KEY: app.env.FIRECRAWL_API_KEY } });
app.use(daytona, { env: { DAYTONA_API_KEY: app.env.DAYTONA_API_KEY } });
app.use(instabox, { env: { INSTABOX_API_KEY: app.env.INSTABOX_API_KEY } });
app.use(supermemory, { env: { SUPERMEMORY_API_KEY: app.env.SUPERMEMORY_API_KEY } });

export default app;
```

With this prefix, Photon's webhook is `https://<deployment>.convex.site/api/photon/webhook` and WorkOS's is `https://<deployment>.convex.site/api/workos/webhook`.

## When something fails

| What fails | What happens | What people see |
|---|---|---|
| One drand relay is down | Tries the next of three, twelve tries in all, then again after 15 seconds | "Waiting for the public key" |
| The opening job itself fails | The scheduled mutation runs exactly once and re-checks until the key is stored. The 5-minute sweep catches anything left | The same line, then it opens |
| Convex can't reach drand at all | A browser fetches the key and hands it to the server, which checks it anyway (not built yet) | The same line, then it opens |
| Someone copies another person's seal | The seat id inside does not match | "This seal is not Ben's, so it does not count." |
| A reader returns a wrong quote | Dropped in code, kept in the evidence as a problem | The reading, crossed out, with the reason |
| Two readers disagree | Nobody settles it but the voters | "The two readers disagree. You decide." |
| The coach or its model is down | The asker writes the rule in a form | Same screen, no suggestions |
| The microphone is refused | Typing | Same screen |
| A page tries to instruct the reader | The page is passed as data. The model can only return a value and a quote, and code checks both | Nothing |
| A partner has no key | Its feature is off | Nothing |
| Only one machine has a key, or none | Convex runs the same race itself as a stand-in reader, and says so | "Convex ran it here, standing in for a machine that isn't connected" |
| Reading the calls fails | Tried again at 10 and 40 seconds, then by the sweep | The cards still open. Points come later |

## Safety and limits

- Each seat link holds a random secret kept in that browser. Only its hash is stored.
- Rate limits are at the top of `convex/people.ts`: new rooms, races, joining, asking, sealing, reading a page. Add one for each paid call in a later release ([limits](PARTNERS.md#limits-to-set)).
- Settling commands come from `runners/`. Never run code typed by a player.
- Take web addresses only as `https`, and let Firecrawl fetch them, so our server never does.
- Clean every Sentry report: no names, no call text, no links with seat secrets. Keep session replay off, because it would record calls before they are sealed.

## Decisions, and what they cost

| Decision | Instead of | Cost |
|---|---|---|
| Timelock encryption | Hiding calls in the database until a date | A dependency on drand. In return, "we can't read it" is true |
| Timelock encryption | Commit first, reveal later | About 60 KB more to download. In return, nobody can refuse to open after seeing the others |
| `tlock-js` 0.9.0, pinned | A newer library | Its last commit was in March 2024. It was audited in 2023, and [math/01-SEALING.md](math/01-SEALING.md) has a second opener on maintained libraries that reads the same seals |
| Two readers that agree | One good model | Many questions wait for a second reader or a vote |
| Code checks every quote | Trusting structured output | Pages that show the answer only as a picture can't settle anything |
| Practice race on two companies' machines | One sandbox | A second account. In return, agreement between machines is the settling rule itself |
