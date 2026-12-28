# Told You So

[![CI](https://github.com/guglxni/told-you-so/actions/workflows/ci.yml/badge.svg)](https://github.com/guglxni/told-you-so/actions/workflows/ci.yml) [![MIT licence](https://img.shields.io/badge/licence-MIT-2338c9)](LICENSE)

**Everyone calls it. Nobody can peek, including us. It opens everywhere at once.**

Friends argue about what will happen, and afterwards everybody "knew it". Told You So takes each person's call in secret, opens them all at the chosen second on every screen, finds out who was right, and keeps the record.

![Five opened envelopes with each friend's call, above a marble race under way](docs/shots/opening.png)

**Live:** [the app, served by Convex](https://bright-aardvark-779.convex.site). Press **Start a race**: pick how long everyone has to seal, make your call on a marble race, and watch it open. No account, nothing to install.

Built for [Build Break](https://buildbreak.sh) on Convex.

## How it works

1. You seal your call in your own browser, locked to a key that does not exist yet. Convex gets the locked text and its fingerprint, never the call.
2. The key is a signature that [drand](https://drand.love), a public randomness service run by many independent organisations, publishes at the opening second.
3. At closing, one fingerprint is fixed over the question, the rule, the times, the names and every seal.
4. At opening, Convex checks drand's signature and stores it in one transaction. Every open screen gets it in the same update and opens the seals itself.
5. Readers bring evidence, plain code decides, and more than half of the friends who sealed can overrule it.

Points reward being right and being honest about how sure you were: saying 90% and being wrong costs more than saying 60% and being wrong.

## Playing with friends

Start a room and you get a link, a code to scan and a picture to send. Up to 20 people can join, each on their own phone or laptop, with no account. You see who is here, and every envelope opens on all your screens together.

You can invite people to the room, or straight to one question before it closes. When it settles, share the result the same way: your phone's share menu, WhatsApp, X, or a picture sized for a story. Websites can't post to Instagram by themselves, so on a phone the button opens the share menu with the picture ready and the link copied, and on a laptop it saves the picture.

## What the proof covers

| Claim | True? | Why |
|---|---|---|
| We can't read a call early | Yes, if drand is honest | The server never holds the call or the key |
| Nobody can change a call, the question or the rule after closing | Yes, once you have seen the fingerprint | It would stop matching. Your browser notes it while the envelope is locked and compares it later |
| We can't drop a call before closing | **No** | Check that your envelope shows as sealed |
| It proves who typed the call | **No** | It proves which seat link was used |
| It can't fail | **No** | Enough drand operators acting together could open early. If drand stopped, the seals might never open |
| It protects you from a tampered page | **No** | We serve the page. The check below runs without it |

Check any opened envelope without the app:

```bash
npm run check -- "https://<deployment>.convex.site/api/proof?id=<envelope>"
```

## Who decides

- **Friends:** more than half of those who sealed must agree.
- **A web page:** Firecrawl reads the page and points at a line. Code checks that the line is on the page and that the answer is in the line. That is one reader, so the friends still confirm.
- **The marble race:** two separate machines run [`runners/race.py`](runners/race.py) with drand's key as the seed. If both print the same winner, it is settled. When a machine has no key, Convex runs the same race in its place and the screen says so; with neither machine, the friends confirm.

No model ever sets an answer. Only [`convex/settling.ts`](convex/settling.ts) does. House players and people who join late never vote.

## Built with

Convex does most of the work: live queries, transactions, scheduled functions, a cron, actions, an HTTP endpoint and file storage, plus the static hosting, presence and rate limiter components.

Each partner switches on when its key is set. The app works with all of them off.

| Partner | Its job | Where | Run against the real service? |
|---|---|---|---|
| Daytona | First machine for the race, a throwaway one | [`convex/machines.ts`](convex/machines.ts) | Yes, on 28 December |
| Instabox | Second machine for the race | [`convex/machines.ts`](convex/machines.ts) | Not yet |
| Firecrawl | Reads the page that settles a question, with quote and picture | [`convex/pages.ts`](convex/pages.ts) | Yes, on 27 December |
| Hedra | The town crier's voice and face, in clips made ahead of time | [`src/Crier.tsx`](src/Crier.tsx), [`scripts/crier.mjs`](scripts/crier.mjs) | Not yet, the clips aren't made |
| Sentry | Late openings, browser errors, how late each screen opened. Never questions, names or calls | [`convex/crons.ts`](convex/crons.ts), [`src/sentry.ts`](src/sentry.ts) | Yes, on 28 December |
| AssemblyAI | Say your call instead of typing it. The sound goes from your browser to AssemblyAI, not to us | [`src/voice.ts`](src/voice.ts), [`convex/people.ts`](convex/people.ts) | Yes, on 28 December |
| WorkOS | Sign in, if you want your record to follow you to another device | [`src/Account.tsx`](src/Account.tsx), [`convex/auth.config.ts`](convex/auth.config.ts) | Not yet |

Open source it stands on: [tlock-js](https://github.com/drand/tlock-js) and [drand-client](https://github.com/drand/drand-client) for the sealing, React, Vite, noble-hashes, qrcode.react, Vitest, convex-test and Playwright. Fonts are Chubbo by Indian Type Foundry, loaded from [Fontshare](https://www.fontshare.com/fonts/chubbo), and Besley, Schibsted Grotesk, DM Mono and Kalam under the SIL Open Font License.

Sounds were made with [elevenlabs.io](https://elevenlabs.io). Their terms forbid sharing them as loose files, so they are in the live site but not in this repo, and a copy you build yourself is silent.

## What was tested

On 26 December 2026, on Convex's own open source backend running locally, not yet on Convex Cloud:

- 37 unit tests, using real drand signatures.
- One full run in two separate browsers against the site as Convex serves it: both sealed, neither call left its browser in readable form, both opened within a tenth of a second of each other, the race settled, and changing one letter broke the check. Both browsers were on one computer. That computer could not reach drand, so a stand-in relay passed on drand's real signature a few seconds late.
- The four partners against stand-in servers written from their packages' source. The race program really ran twice and both outputs matched.
- Not tested yet: a real phone, and Instabox, Hedra and WorkOS with real accounts.

On 27 December 2026, on a Convex Cloud development deployment that fetched drand's real key itself:

- 40 unit tests, and the full run in two separate browsers. They opened 3 ms apart.
- Firecrawl read a real page for four questions in four rooms. All four quotes were found on the page and counted.

On 28 December 2026:

- 45 unit tests.
- On the development deployment, Daytona ran the race on a real throwaway machine and printed the same winner as Convex.
- On the development deployment, AssemblyAI heard four spoken calls, played from computer voices into a browser's microphone. All four confidences and three of the four answers were right. It heard one "Fern" as "known", which left the answer empty to pick by hand.
- Firecrawl read the same four questions on the live site. Three counted. The fourth pointed at the wrong sentence, so the check refused it and the friends decided.
- On the live site, the full run in two separate browsers. They opened within a millisecond of each other. Daytona ran the race there too. Sentry received a test error from it, and the check for late envelopes from the development deployment.

## Run it

Node 22 or newer. `npm test` also needs `python3`.

```bash
git clone https://github.com/guglxni/told-you-so.git && cd told-you-so
npm install
npx convex dev --once   # signs you in and makes a project; the first push stops and asks for three values
npm run keys            # writes "off" for those three, so nothing is needed to play
npx convex dev --once   # now it goes through
npm run dev             # the site; keep `npx convex dev` open in another terminal while you edit convex/
```

Turn a partner on. Leave the value out and it asks for it, so the key stays out of your shell history:

```bash
npx convex env set FIRECRAWL_API_KEY
npx convex env set DAYTONA_API_KEY
npx convex env set INSTABOX_API_KEY
npx convex env set SENTRY_DSN
npx convex env set ASSEMBLYAI_API_KEY
npx convex env set WORKOS_CLIENT_ID   # then run npx convex dev --once again
```

Go live:

```bash
npm run keys -- --prod   # once
npm run deploy           # backend, and the site on Convex
npm run sample           # fills the sample room, once
```

Test it: `npm test`, `npm run typecheck`, and `BASE_URL=https://<deployment>.convex.site npm run e2e` for the two-browser run (`npx playwright install chromium` first).

Start with [`docs/INDEX.md`](docs/INDEX.md) for the design, the maths and the decisions. To change something, read [CONTRIBUTING](CONTRIBUTING.md). To report a way round the seal, read [SECURITY](SECURITY.md).

## Where it came from

The code that seals, settles and scores began as a small tested prototype on 25 December 2026, before this repo existed. Eleven faults in it were then found and fixed here, each with a test. Everything else was built from 26 December.

[MIT licence](LICENSE).
