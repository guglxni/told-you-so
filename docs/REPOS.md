# Repos and packages to reuse

What to clone, what to install, which part to lift, where it goes and what to change. Every repo below was cloned and opened on 26 December 2026, and each commit is the one that was read.

**The rule:** install a package when there is one. Clone only to read an example or lift a file. Clone outside the app's folder, so nothing gets committed by accident or pushes real code off the event's reading list.

## 1. Start the app

```bash
npm create convex@latest told-you-so -- -t react-vite
cd told-you-so
npx skills add waynesutton/buildbreak -a claude-code -y   # the event's build log skill
```

- The template is [convex/templates](https://github.com/convex/templates/tree/main/template-react-vite) (Apache-2.0): Vite 8, React 19, Tailwind 4, TypeScript, ESLint. It saves the whole project setup.
- It comes with its own `AGENTS.md` and `CLAUDE.md`. **Replace both with ours.** Ours already holds Convex's block, which `npx convex dev` would otherwise add back.
- Delete the sample `convex/myFunctions.ts`, and replace `convex/schema.ts` with the core's.
- [`waynesutton/buildbreak`](https://github.com/waynesutton/buildbreak) (MIT) installs one skill. Say `/buildbreak` to update `hackathon.md`. It never commits or submits.

**The app already did this.** Section 1 matters only if you start again.

Then bring in the tested core (`shared/`, `convex/`, `runners/`, `tests/`) and [its fixes](FIXES.md).

```bash
npm install tlock-js@0.9.0 drand-client@1.4.2 @noble/hashes@2.5.1 buffer@6.0.3
npm install -D convex-test@0.0.76 vitest@5.1.2 @edge-runtime/vm@5
```

## 2. Clone the examples

Needs the [GitHub CLI](https://cli.github.com) signed in (`gh auth status`, or `gh auth login`). Run this from the folder above the app:

```bash
mkdir -p tys-refs && cd tys-refs

get() { # owner/repo, commit
  dir=$(basename "$1")
  gh repo clone "$1" "$dir" -- --depth 1 --quiet &&
    git -C "$dir" fetch --quiet --depth 1 origin "$2" &&
    git -C "$dir" checkout --quiet "$2" &&
    echo "$dir at $(git -C "$dir" rev-parse --short HEAD)"
}

get convex/presence                                    afd7e838e03c9e0208ca8c9719f26c8b412b18be
get daytona/integrations                               1c1183e7da654f93f428ac0f08926be6a6900114
get InsForge/instabox-convex                           3d1c477fe1aa60ff1e8bc1f1a901e745f3c06e49
get firecrawl/firecrawl-convex                         d4056f1e70b6a459ed88df2bb97fa2016816a751
get drand/tlock-js                                     17d817ee259e79381111dd75009b0f022c39ace3
```

Those five are for the parts the app already has. For the round closing 4 January you need these:

```bash
get AssemblyAI/realtime-transcription-browser-js-example 8e83018e5c5296a62e8d01fcbda7488ea29d8a07
get photon-hq/convex                                   07e6f606b46a1ee2fc3041c6ddd33ef2876d0fac
get get-convex/workos-authkit                          fd6ee53df2b835c32bbceed1d7c7bf5e7506b683
get convex/workflow                                    c97c44b276c4c12b2033c5a8ef20fa6057282291
get waynesutton/supermemory-convex-component           a366ba7935174ef935de75b2292b1f91036ba09b
get RevylAI/verify                                     e1bc21049c1a30a23a8b6d417a9dafc566f4acc2
```

**No `gh`?** Swap that line for `git clone --quiet --depth 1 "https://github.com/$1.git" "$dir"`. The rest is the same.

**What was run:** every repo cloned with `git`, and the fetch and checkout steps worked. `gh repo clone` itself could not run on the machine that wrote this file, because its GitHub access is limited, so the `gh` line was checked against `gh repo clone --help` only (gh 2.89.0).

## 3. What to lift, and where it goes

### For the round closing 28 December

All of these are in the app now. The table says where each came from and what was changed.

| Repo | Lift | Put it in | Change | What it saves |
|---|---|---|---|---|
| [drand/tlock-js](https://github.com/drand/tlock-js) (Apache-2.0 or MIT) | Nothing. Install it. Read [`src/crypto/ibe.ts`](https://github.com/drand/tlock-js/blob/17d817ee259e79381111dd75009b0f022c39ace3/src/crypto/ibe.ts) beside [math/01-SEALING.md](math/01-SEALING.md) | `shared/seal.ts` already wraps it | Keep `heldBeacon()`. Never call its `mainnetClient()`, which does its own fetching | All the timelock cryptography |
| [convex/presence](https://github.com/convex/presence) (Apache-2.0) | The three functions in the README: `heartbeat`, `list`, `disconnect` | `convex/presence.ts` | Check the seat token in `heartbeat`. Use the seat id as `userId` and the room id as `roomId`. Draw the people as envelopes, not with its `FacePile` | "Who is at the table" without a heartbeat design |
| [convex/static-hosting](https://github.com/convex/static-hosting) (Apache-2.0) | Nothing. `npm install @convex-dev/static-hosting`, then `npx @convex-dev/static-hosting setup` | `convex.config.ts`, `package.json` | It never overwrites an existing `deploy` script. Check that `npm run deploy` runs it | A second host, its DNS and its deploy |
| [daytona/integrations](https://github.com/daytona/integrations/tree/main/packages/convex) (Apache-2.0) | The `createSandbox`, `writeFile`, `run`, `deleteSandbox` calls | `convex/machines.ts` | `persistent: false`, `lifetimeSeconds: 900`. Write `runners/race.py`, run `python3 /root/race.py` with `BEACON` in `envs`. Pass the envelope id as `idempotencyKey` | Sandbox life cycle, retries, live status |
| [InsForge/instabox-convex](https://github.com/InsForge/instabox-convex) (Apache-2.0) | `example/convex/workspace.ts` | `convex/machines.ts` | One shared sandbox: a fixed `ownerId` and `key`, never from the browser. `autoSuspendAfterSeconds: 600` | The second machine |
| [firecrawl/firecrawl-convex](https://github.com/firecrawl/firecrawl-convex) (MIT) | The `scrape` and `search` wrappers in its README | `convex/pages.ts` | Ask for `markdown`, a screenshot, and JSON with `fact` and `quote`. Set `maxAge: 0`, or an old copy could settle a question. Run `checkReading()` before saving | Page reading, screenshots, structured output |
| [convex/convex-test](https://github.com/convex/convex-test) (Apache-2.0) | Nothing. Install it | `tests/` | Pass `import.meta.glob("../convex/**/*.ts")`, since our tests live outside `convex/` | A real backend for tests |

Python 3.12 is on Daytona's default image, by its README. Instabox's README does not say whether `python3` is there, so check that first.

### For the round closing 4 January

| Repo | Lift | Put it in | Change | What it saves |
|---|---|---|---|---|
| [AssemblyAI/realtime-transcription-browser-js-example](https://github.com/AssemblyAI/realtime-transcription-browser-js-example) (MIT) | `public/audio-processor.js` whole, and `createMicrophone()` from `public/index.js` | `public/audio-processor.js`, `src/lib/microphone.ts` | **Fix one bug:** it sends `subarray(0, n).buffer`, which is the whole queue, so some sound is sent twice. Use `slice(0, n).buffer`. Make the token in a Convex action, never in the browser. Set the model named in [PARTNERS.md](PARTNERS.md) | Microphone to 16-bit audio, the part that is easy to get wrong |
| [photon-hq/convex](https://github.com/photon-hq/convex) (Apache-2.0) | `example/convex/photon.ts` and `agent.ts` | `convex/talk.ts` | Reply only with a link or a result. Import from `"@photon-ai/convex"` in `talk.ts`, or the event's reader won't see Photon | Webhook checks, saved messages, retries that never send twice |
| [get-convex/workos-authkit](https://github.com/get-convex/workos-authkit) (Apache-2.0) | `example/convex/auth.ts`, `http.ts` | `convex/people.ts`, `convex/http.ts` | **Delete its sample rule that turns away Gmail addresses.** Joining a claimed seat must check the signed-in user | User sync |
| [convex/workflow](https://github.com/convex/workflow) (Apache-2.0) | `example/convex/userConfirmation.ts`, which waits for a person | `convex/settling.ts` | Two readers in `Promise.all`, then wait for votes | Settling that survives a restart |
| [waynesutton/supermemory-convex-component](https://github.com/waynesutton/supermemory-convex-component) (MIT) | The `add` and `search` calls in its README | `convex/settling.ts` | One namespace per room, taken from the envelope, never from the browser. Opened calls only | Memory with status and safe deletes |
| [RevylAI/verify](https://github.com/RevylAI/verify) (Apache-2.0) | `examples/web-store/` | `verify.config.ts`, `verify/open-together.mts` | Two sessions, web and iOS, on the same room link | The cloud devices |
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui) (MIT) | `npx shadcn@latest init`, then `npx shadcn@latest add slider button dialog toggle-group` | `src/components/ui/` | The app uses plain CSS and its own controls, so skip this unless a new screen needs a dialog. Then restyle it with [DESIGN.md](DESIGN.md) | Slider and dialog that work with a keyboard and a screen reader |

`shadcn` was only run as far as its help text here, because its component server was out of reach.

### To check our own maths

| Repo | Use it for | Result |
|---|---|---|
| [frazane/scoringrules](https://github.com/frazane/scoringrules) (Apache-2.0, Python, 0.12.0) | Comparing our `quadratic()` with an independent Brier score | Run here on 2,000 random calls: the largest difference was 1.1 x 10^-16, which is rounding |
| [drand/tlock](https://github.com/drand/tlock) (Apache-2.0 or MIT, Go) | Its `tle` tool can open one of our seals with no code of ours | Not run: it fetches the key from drand, which was out of reach here |
| [FiloSottile/typage](https://github.com/FiloSottile/typage) (BSD-3-Clause) and [paulmillr/noble-curves](https://github.com/paulmillr/noble-curves) (MIT) | A second opener built from the paper, in [math/01-SEALING.md](math/01-SEALING.md) | Run here: it opens our seals, and `tlock-js` opens its seals |
| [thibmeu/tlock-rs](https://github.com/thibmeu/tlock-rs) (MIT, Rust) | A third implementation that compiles for browsers | Read, not run |

## 4. Read, don't copy

These are entries in the same event. Read for ideas. Nothing is copied from them.

| Repo | Worth reading for |
|---|---|
| [HamdanEsmail/aloud](https://github.com/HamdanEsmail/aloud) (Apache-2.0, round 1 winner) | How its README reports what was measured and what was not |
| [martinvibes/same-second](https://github.com/martinvibes/same-second) (MIT) | How it proves that no message carries a hidden price early. The closest entry to ours |
| [Sage-Future/fatebook](https://github.com/Sage-Future/fatebook) (MIT, not an entry) | How it words questions, and its calibration chart in `components/CalibrationChart.tsx`. It is tied to Chart.js and its own server, so draw ours as a small SVG |

## 5. Package versions

Checked on npm on 26 December 2026. Each is the newest release that day. Pin them exactly.

| Package | Version | Licence |
|---|---|---|
| `convex` | 1.52.0 | Apache-2.0 |
| `tlock-js` | 0.9.0 (March 2024) | Apache-2.0 or MIT |
| `drand-client` | 1.4.2 (May 2025) | Apache-2.0 or MIT |
| `@noble/hashes` | 2.5.1 | MIT |
| `@convex-dev/static-hosting` | 0.2.2 | Apache-2.0 |
| `@convex-dev/presence` | 0.4.1 | Apache-2.0 |
| `@convex-dev/rate-limiter` | 0.5.0 | Apache-2.0 |
| `@convex-dev/workflow` | 0.5.1 | Apache-2.0 |
| `@convex-dev/workos-authkit` | 0.3.0 | Apache-2.0 |
| `@daytona/convex` | 3.0.0 | Apache-2.0 |
| `@instabox-sh/convex` | 0.2.1 | Apache-2.0 |
| `@firecrawl/firecrawl-convex` | 0.1.1 | MIT |
| `@photon-ai/convex` | 0.3.1 | Apache-2.0 |
| `@waynesutton/convex-supermemory` | 0.2.1 | MIT |
| `@sentry/react` | 11.29.0 | MIT |
| `@mastra/core` | 1.91.0 | Apache-2.0, except folders named `ee` |
| `@composio/core` | 0.36.0 | ISC. Needs Node 22.22.3 |
| `@revyl/verify` | 0.9.4 | Apache-2.0. Needs Node 22.18 |
| `@hedra/sdk` | 10.0.0 | Apache-2.0 |
| `anchorbrowser` | 1.0.0 | Apache-2.0 |
| `assemblyai` | 4.45.0 | MIT |
| `convex-test` | 0.0.76 | Apache-2.0 |
| `vitest` | 5.1.2 | MIT |
| `@playwright/test` | 1.66.1 | Apache-2.0 |
| `chrono-node` | 2.10.3 | MIT. "Friday at 9" becomes a date |
| `zod` | 4.6.7 | MIT. Shapes for what models return |
| `motion` | 15.0.3 | MIT. The flaps lifting |
| `qrcode.react` | 4.2.0 | ISC. Join by scanning |
| `html-to-image` | 2.3.8 | MIT. The share picture. Install it, never clone it: the repo is over 500 MB |
| `wavesurfer.js` | 8.1.6 | BSD-3-Clause. The voice note's waveform |

The voice note is locked with Web Crypto (AES-GCM), which is built into the browser.

## 6. Skills for the coding agent

Each partner publishes a skill that keeps an agent off old APIs. Install one only when you start on that partner:

```bash
npx skills add convex/agent-skills
npx skills add firecrawl/skills
npx skills add getsentry/sentry-for-ai
npx skills add AssemblyAI/assemblyai-skill
npx skills add mastra-ai/skills --skill mastra
npx skills add photon-hq/skills --skill photon
npx skills add workos/skills
npx skills add ComposioHQ/skills
```

These repos were opened, and the commands come from their READMEs. Only `waynesutton/buildbreak` was installed as a test. A skill runs with your agent's full permissions, so read it before you accept it.

## 7. Leave these out

| Package | Why |
|---|---|
| `@convex-dev/mastra` | An early alpha (0.0.1-alpha.4). Call Mastra from a Node action |
| `convex-sentry` | Version 0.0.0, community. A plain check-in request does the job |
| `@listeningkit/treg` | Community, with referral links in its README |
| `opentimestamps` | Last released in January 2021, LGPL. The calendar and Git Cafe copies cover this |
| `canvas-confetti` | The envelopes are the celebration |
| `vite-plugin-node-polyfills` | Not needed. `tlock-js` built and ran in Chromium without it, despite a build warning about `crypto` |

## 8. Licence duties

- **Installed from npm:** nothing to do beyond keeping the packages listed in `package.json`.
- **A file or function copied in:** keep its copyright line and licence name at the top of the file, with the repo's address and commit. For Apache-2.0, also say that you changed it.
- **Fonts:** the ones in [DESIGN.md](DESIGN.md) are under the SIL Open Font License. Ship its text with the site.
- Our own code is MIT.
