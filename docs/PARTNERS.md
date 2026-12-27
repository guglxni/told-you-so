# Partners

What each Build Break partner does here, with its limits, its traps, and what is left out. Facts come from each partner's own docs and packages, read on 25 and 26 December 2026. Prices and limits can change.

**The code to lift is in [REPOS.md](REPOS.md), and what nobody could confirm is in [SOURCES.md](SOURCES.md).** "Left out" is here so that nobody adds a feature for show.

## At a glance

| Partner | Job | Release | File | Key |
|---|---|---|---|---|
| Convex | Holds everything, opens every screen in one update, runs the clock, hosts the site | 1 | `convex/` | none |
| Daytona | Runs the settling program on a clean machine | 1 | `machines.ts` | `DAYTONA_API_KEY` |
| Instabox | Runs the same program on a second company's machine | 1 | `machines.ts` | `INSTABOX_API_KEY` |
| Firecrawl | Reads the settling page, keeps the quote and picture | 1 | `pages.ts` | `FIRECRAWL_API_KEY` |
| Sentry | Says when an envelope opened late, and by how much | 1 | `crons.ts`, `src/sentry.ts` | `SENTRY_DSN` |
| Entire | Records how the app was built | 2, not in the first entry | `.entire/settings.json` | sign-in |
| AssemblyAI | Say your call instead of typing it | 1, waiting for its key | `people.ts`, `src/voice.ts`, `shared/heard.ts` | `ASSEMBLYAI_API_KEY` |
| Mastra | Question coach and page reader, with scored tests | 2 | `referee.ts` | none |
| Photon | "It's open" by WhatsApp, iMessage or Telegram | 2 | `talk.ts`, `http.ts` | `PHOTON_PROJECT_ID`, `PHOTON_API_KEY`, `PHOTON_WEBHOOK_SECRET` |
| Anchor Browser | Second reader, for pages that need clicks | 2 | `readers.ts` | `ANCHORBROWSER_API_KEY` |
| WorkOS | Keep your seat, so your record follows you | 1, waiting for its client id | `auth.config.ts`, `people.ts`, `src/Account.tsx` | `WORKOS_CLIENT_ID` |
| Supermemory | Brings back old calls on the same subject | 2 | `settling.ts` | `SUPERMEMORY_API_KEY` |
| Composio | Puts the date and fingerprint in a Google Calendar | 2 | `witness.ts` | `COMPOSIO_API_KEY` |
| Revyl | Shows two cloud devices opening together | 2 | `verify.config.ts` | sign-in |
| Git Cafe | Second home for the code, then a public list of fingerprints | 2, 3 | `witness.ts` | `GITCAFE_TOKEN` |
| Treg | Counted facts: views, ranks, prices | 3 | `readers.ts` | `TREG_TOKEN` |
| Hedra | The town crier's voice and face | 1, clips not made yet | `src/Crier.tsx`, `scripts/crier.mjs` | sign-in, on the builder's computer only |

Only release 1 is in the code. A partner is claimed in `hackathon.md` only once it has run against its live service.

## Convex · release 1

| Feature | What it does here |
|---|---|
| Live queries | Every screen gets the key, the evidence and the votes the moment they land |
| Transactions | The key and the "open" stage are written together, so no screen sees half an opening |
| Scheduled functions | `runAt` closes, opens and settles each envelope at its own second. [Scheduled mutations run exactly once](https://docs.convex.dev/scheduling/scheduled-functions) |
| Cron jobs | Every 5 minutes, look for anything that should be open and isn't |
| Both runtimes | The default one for drand, seals and most partners. Node only for Mastra and Composio |
| HTTP actions | Webhooks from Photon and WorkOS |
| File storage | Page pictures and locked voice notes |
| Full-text search | Find an old envelope by its words |
| Typed keys and components | One config file shows every partner and what it's for |
| Static hosting component | The site at `<deployment>.convex.site`, with one command |
| Presence component | Who is at the table |
| Rate limiter component | Protects the free allowances |
| Workflow component (release 2) | Settling as steps that survive a restart: read twice, compare, ask the room, score |

**[Free limits](https://docs.convex.dev/production/state/limits):** 1 million calls a month, 0.5 GB of data, 1 GB of files, 20 GB-hours of action time.

**Left out:** the AI Gateway, which needs a paid plan. The Agent component, because Mastra does that job. Aggregate, because a room's table has a few hundred rows at most.

## Daytona · release 1

**Job:** run the settling program on a clean machine, so the result doesn't come from our server.

- **Practice race:** create a throwaway sandbox at closing. At opening, write `race.py`, pass the public key, run it, store the output, delete the sandbox. The key is the seed, so nobody knows the winner before.
- **Code questions (release 2):** "Will all tests in this repo pass on Friday?" settles by a command fixed before sealing.

**Uses:** the [Convex component](https://www.npmjs.com/package/@daytona/convex), deleted once it stops, file writes, `run` with a time limit, live state on screen.

**Setup:** a key from app.daytona.io, with component version 2. Those keys are refused by the newer API that component version 3 calls. To move up, make a key at app.daytona.com first.

**Limits:** the event gives $100. The [pricing page](https://www.daytona.io/pricing) also lists $200 of free compute with no card, at $0.05 per vCPU-hour.

**Left out:** volumes, custom images, preview links.

## Instabox · release 1

**Job:** the second machine. The app settles the race only if both outputs match exactly.

**Uses:** the [Convex component](https://www.npmjs.com/package/@instabox-sh/convex), one long-lived machine that sleeps when idle and is woken at closing, `writeFile`, `exec`. If there's time, `desktopLink` gives a view-only link to its screen.

**[Free limits](https://www.instabox.sh/pricing):** one machine, 4 vCPUs, 8 GB, pauses after 30 idle minutes. Runs take turns, so one is enough. The key needs read, write and delete on machines.

**Check first:** that `python3` is on its default machine. Its docs don't say. If it isn't, install it once, since the machine is kept.

**An honest note:** it overlaps with Daytona. The reason for both is that agreement between two separate machines *is* the settling rule.

## Firecrawl · release 1, monitor in release 2

**Job:** the first reader for any question a web page can settle.

| Feature | What it does here |
|---|---|
| Scrape to text | The page the quote is checked against |
| Structured output | Returns the fact and the exact quote, nothing else |
| Screenshot | The picture on the evidence card |
| Search | Release 2: the coach suggests up to three pages that could settle it |
| [Monitor](https://docs.firecrawl.dev/features/monitoring-page) | Release 2: watches the page while people wait |

**[Free limits](https://www.firecrawl.dev/pricing):** 1,000 credits a month, 10 requests a minute. A reading costs 5 (1 for the page, 4 for structured output) and a search 2. That is up to 200 readings.

**Rule:** set `maxAge: 0`. A copy from before the settling time could settle a question wrongly.

**Until Anchor Browser joins,** a web question has one reader, so the room confirms the answer.

**Built:** scrape, screenshot, fact and quote, three tries, and "Read the page again". **Not built:** search and monitor.

**Left out:** crawl and map. One page settles a question.

## Sentry · release 1

**Job:** tell us when "it opens on time, everywhere" is broken.

- **Cron monitor:** the 5-minute sweep sends a [check-in over HTTP](https://docs.sentry.io/product/crons/getting-started/http/): fine, or an envelope is late. The free plan includes one monitor. Built.
- **Opening delay:** each browser reports how long after the opening second its first card turned ([how to measure it](math/05-RACE-AND-TIME.md#measuring-the-gap-between-screens)).
- **Errors** from the browser, cleaned first: no names, no call text, no seat links.
- **Uptime monitor** on the live address. The free plan includes one.

**[Free limits](https://sentry.io/pricing/):** 5,000 errors, 5 million spans, 5 GB of logs, 50 replays.

**Left out:** session replay, because it would record people's calls before they are sealed. Say that in the README.

## Entire · build tool

**Job:** a record of how the app was made, tied to commits.

**It is strongest from the first commit,** because it can't record what came before. The first entry was built without it. Turn it on in a later release, or leave it out. It [saves coding agent sessions](https://github.com/entireio/cli) beside each commit.

**Privacy:** the repo is public. Entire [removes keys and tokens by default](https://docs.entire.com/guides/configuration/privacy-and-redaction), but not email addresses, phone numbers or pictures. Turn on its personal data option, and never paste a secret into a session.

**An honest note:** it helps the entry and does nothing for players. List it under build tools.

## AssemblyAI · release 1, waiting for its key

**Built:** live speech to text, the answer options as key terms, and short-lived passes. Plain rules in `shared/heard.ts` turn the words into an answer, a confidence and a reason, and you check them before you seal. **Not built:** everything else in this table.

**Job:** voice in, voice out, and the models behind the coach and the reader.

| Feature | What it does here |
|---|---|
| Live speech to text | "No way, ninety percent sure, he said that last year too" fills in the answer, confidence and reason. You check it, then seal |
| Key terms | Friends' names and the answer options |
| [Mixed languages](https://www.assemblyai.com/docs/streaming/multilingual-transcription) | Hindi and English in one sentence. 32 languages, on by default |
| Short-lived tokens | The key stays on the server |
| Text to speech | The town crier reads out the result |
| [LLM Gateway](https://www.assemblyai.com/docs/llm-gateway) | One address for the models Mastra calls, with structured output |

**Use** `assemblyai-stt-3-7-realtime-agent`, which includes background voice filtering.

**[Free limits](https://www.assemblyai.com/pricing):** up to 333 hours of live speech, 5 new connections a minute. Limit the microphone button to match.

**Two traps:** the browser must send 16-bit PCM, so record through an AudioWorklet. Always send the end message, or the session keeps running.

**Not covered:** Kannada and Tamil weren't on the live model's list.

**Test on day one:** whether the free account reaches the LLM Gateway. The coach and the reader depend on it.

**Left out:** speaker labels and text redaction. One person speaks at a time.

## Mastra · release 2

**Job:** the two places that need a language model, kept away from the decision.

| Feature | What it does here |
|---|---|
| Agent with structured output | The coach returns a question, kind, options, rule, `outcomes`, source and dates, or says why it can't be settled |
| Workflow with parallel steps | The reader reads both sources side by side |
| Tools | The coach can search the web (Firecrawl) and look up old envelopes (Supermemory). The page reader has none |
| [Guardrails](https://mastra.ai/docs/agents/guardrails) | Cleans hidden characters from page text and flags pages that give orders |
| [Scorers](https://mastra.ai/docs/evals/overview) | Grade the coach on 30 saved claims and the reader on 20 saved pages |

**Where:** a Node action. Convex does the waiting between steps, so Mastra needs no database.

**Measured on 25 December:** version 1.91.0 bundles to 7.3 MB with an agent, a workflow and a scorer. Convex allows 230 MB. Structured output worked against a stand-in model server. It hasn't run inside Convex.

**Put the scores in the README,** with your real numbers: "The coach turned X of 30 vague claims into checkable ones."

**Left out:** its memory and storage, because Convex holds the data. `@convex-dev/mastra`, which is an early alpha.

## Photon · release 2

**Job:** bring people back when it opens, in the chat app they already use.

1. After sealing, the page shows a code and "Tell me when it opens".
2. The friend sends the code from WhatsApp, iMessage or Telegram. That links the chat to their seat.
3. At opening, one line and the link.
4. After settling, the result. Replying "no" opens the vote.

**Uses:** the [Convex component](https://www.npmjs.com/package/@photon-ai/convex) with saved messages, retries that never send twice, read marks and typing.

**Never take a call by chat.** It would arrive readable. Reply with the link.

**They must message first.** The component can't start a chat.

**[Free limits](https://photon.codes/docs/beta/plans-and-billing)** on the Beta plan: 25 people on shared iMessage and 25 on shared WhatsApp. Telegram has no fee per message. The event adds $100.

**Left out:** groups, polls, attachments. Sending to groups needs a paid line.

## Anchor Browser · release 2

**Job:** the second reader for pages, above all those that need a click to show the answer.

**Uses:** [a web task](https://docs.anchorbrowser.io/api-reference/ai-tools/perform-web-task.md) with an output schema (fact and quote), a [recording](https://docs.anchorbrowser.io/essentials/recording.md) on the evidence card, a [live view](https://docs.anchorbrowser.io/advanced/browser-live-view.md) while it reads. Send back the page's text too, so `checkReading()` can check the quote.

**[Free limits](https://docs.anchorbrowser.io/pricing):** $5 of credit a month, plus $100 from the event. A web task costs 1 to 10 cents a step. Stop at 15 steps, and end the session every time.

**Left out:** saved logins and proxies. The app reads public pages only.

## WorkOS · release 1, waiting for its client id

**Built:** AuthKit sign-in, "Keep this seat in my record", one page with your record across rooms, and moving a seat to a new device. We store the WorkOS user id and nothing else: no email, no name. That is why the component that copies users is left out. **Not built:** the rest of this section.

**Job:** keep your record. You play with a link, and sign in only when you want your score to follow you.

**Uses:** AuthKit sign-in, the [Convex component](https://www.npmjs.com/package/@convex-dev/workos-authkit) that keeps users in step, and [Radar](https://workos.com/docs/authkit/radar) against bots. Radar works with the hosted sign-in page with no extra code.

**Flow:** "Claim this seat" joins the seat to the account. After that only that account can use it.

**Setup:** Convex can [create and configure the WorkOS project](https://docs.convex.dev/auth/authkit/).

**[Free limits](https://workos.com/pricing):** 1 million users, 1,000 Radar checks.

**Left out:** company sign-on, directory sync, audit logs.

## Supermemory · release 2

**Job:** the friend who remembers what you said last time.

- **On the result:** "Ben has called this team to lose four times. He was right once."
- **While asking:** "This room asked something close in January."

**Uses:** `add` in the same transaction that settles the envelope, `search`, `profile` for a room, and `deleteNamespace` when a room is deleted, through the [Convex component](https://www.npmjs.com/package/@waynesutton/convex-supermemory).

**Rule:** only opened calls go in. Counts come from Convex. Supermemory only finds the related envelopes.

**[Free limits](https://supermemory.ai/pricing):** $5 of credit a month.

**Left out:** connectors to people's files and mail.

## Composio · release 2

**Job:** the outside witness. At closing it writes the fingerprint into a Google Calendar event at the opening time.

**Why a calendar:** Google keeps its own times for when an event was made and changed, in an account our database can't touch. It also reminds people.

**Uses:** [managed Google sign-in](https://docs.composio.dev/toolkits/googlecalendar), `GOOGLECALENDAR_CREATE_EVENT` at closing, `GOOGLECALENDAR_PATCH_EVENT` to add the result. Release 3: post the result to Slack or Discord.

**[Free limits](https://composio.dev/pricing):** 10,000 calls a month and then it stops, $2 of credit once, no card. Three calls an envelope is well inside that.

**Check first:** its package needs Node 22.22.3 or newer. Choose Node 24 in Convex.

**An honest note:** the calendar's owner can edit it. It proves less than a public list, and more than our word.

## Revyl · release 2, build tool

**Job:** show the main claim on two separate cloud devices.

**The test:** open one room in a cloud browser and on an iPhone simulator, seal from both, wait, and check in plain sentences that both show the same open cards. Then try to seal after closing and check that it's refused.

**Uses:** [Verify](https://docs.revyl.com/verify) sessions on web and iOS, `instruction`, `validation`, `screenshot`, and a recording of each run. Put one recording link in the README.

**[Free limits](https://www.revyl.com/pricing):** 1,200 device minutes a month, two devices at once, which is what the test needs. Needs Node 22.18 and a public https address.

## Git Cafe · release 2 as a build tool, release 3 in the app

**Job:** a second home for the code, then a public list of fingerprints.

- **Release 2:** import the repo with [Follow GitHub](https://git.cafe/docs/integrations/github-sync) and let it [run the existing GitHub Actions tests](https://git.cafe/docs/ci/actions). GitHub stays the main copy, because the event asks for a GitHub repo.
- **Release 3:** at closing, open an issue titled with the fingerprint in a public repo there.

**[Free limits](https://git.cafe/pricing):** unlimited public repos, 10,000 API requests an hour.

**An honest note:** without release 3 it's a build tool, and the event's own code labels it that way.

## Treg · release 3

**Job:** the reader for counted facts: "Will the trailer pass 10 million views by Friday?"

**Uses:** one address and one token for many data endpoints, a maximum price on each call, a tag for the room. Two different providers for one number, or Treg plus Firecrawl, make two readers.

**Where:** a plain request to [`https://treg.to/call/<endpoint>`](https://treg.to/docs). Skip the community component, whose README carries referral links.

**Cost:** a small prepaid balance. [YouTube video counts](https://treg.to/use-cases/video-details-views-and-stats) start at about $0.001 a call, from several providers, so two of them can be the two readers.

**Left out:** its sales and marketing data. No sports data turned up, so match results stay with the page readers.

## Hedra · release 1, clips not made yet

**Job:** the town crier's voice and face, for the opening and the result.

**Three short clips, made ahead of time:** "It's time!", "The room was wrong!" and "Nobody saw that coming!". `scripts/crier.mjs` has `elevenlabs-v3` say each line and `hedra-avatar` animate one **drawn** character (`src/crier/crier.svg`) to it, both through Hedra. Never a real person's face. `src/lines.ts` decides which one he says.

**Without it:** the drawing and the words show, and nothing else changes. Players never call Hedra, so the live app needs no key and costs nothing to run.

**Cost, read on 27 December 2026:** `hedra-avatar` is 5 cents a second at 720p, so three clips come to about $0.46 with the voices. The wallet is prepaid, separate from Studio credits, and no free API allowance was found. `npm run crier` shows the price and spends nothing. `npm run crier -- --make --max 2` makes the clips.

**If you want it live later:** the winner could tap "Make my victory clip" and hear their own voice note from the character. Ask them first, and allow one a day.

## Limits to set

These are in `convex/people.ts` now:

| Action | Limit | For |
|---|---|---|
| Make a room | 120 an hour, 40 at once | The whole app |
| Start a race | 60 an hour, 15 at once | The whole app. It starts machines |
| Take a seat | 40 an hour, 20 at once | Each room |
| Ask | 20 an hour, 6 at once | Each room |
| Seal | 20 a minute, 10 at once | Each seat |
| Read a page again | 6 an hour, 3 at once | Each room |

Add these in a later release:

| Action | Limit | Protects |
|---|---|---|
| Microphone | 4 new sessions a minute for the app, 60 seconds each | AssemblyAI, 5 a minute |
| Coach | 10 an hour for each room | Model credit |
| Web task | 2 for each envelope, 15 steps | Anchor credit |

The second table is a set of starting points chosen to sit under the free allowances, not measured needs.
