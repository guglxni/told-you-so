# Hackathon log

- **Project:** Told You So
- **Event:** Build Break
- **What it does:** Friends seal predictions that nobody can read early, the server included; at the chosen second every screen opens them together, and the answer is settled by evidence and the room.
- **Live app:** https://bright-aardvark-779.convex.site
- **Repo:** https://github.com/guglxni/told-you-so
- **Frontend:** Convex static hosting
- **Convex deployment:** https://bright-aardvark-779.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/presence, @firecrawl/firecrawl-convex, @daytona/convex, @instabox-sh/convex
- **Partner stack:** convex, firecrawl, daytona, assemblyai, sentry
- **Convex features:** schema, indexes, realtime queries, mutations, actions, scheduled functions, crons, HTTP actions, file storage, typed environment variables, components
- **Auth:** none
- **AI models:** assemblyai-stt-3-7-realtime-agent
- **Started:** 2026-12-26T02:03:03Z
- **Last updated:** 2026-12-28T00:46:52Z

## Partner evidence

- **Convex:** one transaction stores the public key and opens every screen, the scheduler closes and opens each envelope, live queries carry votes and evidence, and the same deployment serves a copy of the site (`convex/schema.ts`, `convex/envelopes.ts`, `convex/opening.ts`, `convex/settling.ts`, `convex/convex.config.ts`)

- **Firecrawl:** reads the web page that settles a question and keeps the exact line and a picture, on when its key is set (`convex/pages.ts`, `convex/convex.config.ts`)

- **Daytona:** runs the marble race on a throwaway machine, so the result does not come from our own server. On when its key is set (`convex/machines.ts`, `convex/convex.config.ts`)

- **AssemblyAI:** turns a spoken call into text in your browser, on when its key is set. The sound goes straight from the browser on a one-minute pass, and our server never gets the words (`src/voice.ts`, `convex/people.ts`, `shared/heard.ts`)

- **Sentry:** takes browser errors, how late each screen opened, and a check every five minutes for late envelopes, with names, questions and calls left out (`src/sentry.ts`, `convex/crons.ts`)

Built, but not yet run against the real service, so not in the list above: Instabox as the second race machine (`convex/machines.ts`), WorkOS for keeping a seat (`convex/auth.config.ts`, `src/Account.tsx`), and Hedra for the town crier's clips (`scripts/crier.mjs`).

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

### 2026-12-27 - b39a35b
First run on Convex Cloud, on a development deployment. Two separate browsers sealed, opened 3 ms apart, settled and checked, with drand's key fetched by Convex itself (`e2e/two-screens.spec.ts`).

First run of Firecrawl against its real service, and it found two faults. A page that says "1,000 credits per month" could not answer a question asked in credits, and a quote joined from two sentences was thrown away whole. Now the question's own unit may follow a number, and only the sentence that passes the existing check is kept. After that, four live readings out of four counted (`shared/settle.ts`, `convex/pages.ts`, `tests/settle.test.ts`).

Added a town crier who calls the opening and speaks up when the room was wrong or nobody saw it coming. He is a drawing with words for now. The script that gives him a voice and a moving face through Hedra is written and priced, and has not been run (`src/Crier.tsx`, `src/lines.ts`, `scripts/crier.mjs`).

First run of Daytona against its real service. It refused our key, because the component called a newer API than the key was made for. With version 2 of the component the race ran on a real machine and printed the same winner as Convex (`convex/machines.ts`).

First run of Sentry: a test error from the live site arrived, and so did a check-in for late envelopes from the development deployment (`src/sentry.ts`, `convex/crons.ts`).

Built two more features that stay hidden until their keys are set. You can say your call out loud, and plain rules turn the words into an answer, a confidence and a reason for you to check. You can also sign in to keep a seat, see your record across rooms, and move the seat to another device (`shared/heard.ts`, `src/voice.ts`, `src/Speak.tsx`, `src/Me.tsx`, `convex/people.ts`).

Put the app live on Convex, with a sample room. Two separate browsers sealed, opened together, settled and checked on the live site. 45 unit tests pass (`e2e/two-screens.spec.ts`, `tests/`).

Switched Firecrawl and Daytona on for the live site and ran both there. Daytona printed the same winner as Convex. Firecrawl's readings counted for three questions out of four. For the fourth it pointed at the wrong sentence, so the check refused it and the friends' votes decided.

First run of AssemblyAI against its real service, on the development deployment. Four calls, spoken by computer voices into a browser's microphone, filled in the form. Every confidence was right, and three answers of four. One "Fern" was heard as "known", so the answer stayed empty to pick by hand. None of the words were sent to our server (`src/voice.ts`, `shared/heard.ts`, `tests/heard.test.ts`).

Put the site on Azure Static Web Apps as well, with Convex still the whole backend. The two-browser run passed there, and Sentry received a test error from it (`scripts/azure.mjs`, `public/staticwebapp.config.json`).

Connected sign-in to a WorkOS staging environment. The sign-in page opens from both live addresses. Nobody has signed in all the way yet (`convex/auth.config.ts`, `src/Account.tsx`).

Switched spoken calls on for the live app. One call on each live address filled in the right answer and confidence, and no words reached our server. A colon after the answer was left in the reason, so that is fixed and tested (`shared/heard.ts`, `tests/heard.test.ts`).

### 2026-12-28 - 3887498
Redrew the whole app and the landing page. Envelopes now have folds, wax and the blue print real ones have inside, and the room goes dark while an envelope is locked. The landing page tells one evening as you scroll, shows two real printouts of the same race, and lets you seal a line for 15 seconds with the app's own code. In a test that line never left the browser (`src/Home.tsx`, `src/Night.tsx`, `src/Demo.tsx`, `src/Light.tsx`, `src/home.css`, `src/styles.css`).

Added motion and sound that follow the game: wax when a call is sealed, a bell and paper at the opening, marbles, and a stamp. It stays silent until you tap or press a key, and a switch turns it off. The sounds were made with ElevenLabs (`src/sound.ts`, `src/parts.tsx`, `scripts/sounds.sh`).

The race now waits until the cards are out. Two separate browsers sealed, opened 6 ms apart, settled and checked on the new design. No text fell below the contrast rule on plain backgrounds, and nothing ran off the side at 1280, 375 or 320 px (`docs/DESIGN.md`, `e2e/two-screens.spec.ts`).

Took down the Azure copy. Convex serves the site and runs the backend, so a second host added work and nothing else (`package.json`, `README.md`).

Made it easy to bring friends. A room or a single question can be sent by link, code, WhatsApp, X, the phone's share menu or a picture sized for an Instagram story, and a settled result can be shared the same way. In a test three browsers sat at one table, and the codes inside the finished pictures scanned to the right room. The phone's share menu was tested with a stand-in, not on a real phone (`src/Share.tsx`, `src/picture.ts`).

Whoever starts a race now picks how long everyone has to seal, from 30 seconds to 30 minutes, and a question can use any number of minutes. Result pictures failed in Safari, which refuses to save a canvas painted with an SVG pattern, so the pattern is now drawn to a small canvas first. "Keep this seat" was only on the room page, so it is now on a settled result and on your record too (`src/Seat.tsx`, `src/picture.ts`, `convex/practice.ts`, `tests/flow.test.ts`).
