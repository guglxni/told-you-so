# Requirements

Each line can be tested. **R1** is the round closing 28 December and is built. **R2** is the round closing 4 January, and **R3** comes after. "Test" names a test in the app, or says what to write.

Done means the test passes, the screen was opened at 375 px and 1280 px, and `hackathon.md` has an entry.

## Asking

| # | The app must | R | File | Test |
|---|---|---|---|---|
| A1 | Let anyone make a room and get a link, with no account | 1 | `people.ts` | `e2e/two-screens.spec.ts`: two new browsers take a seat with only a name |
| A2 | Take yes or no, a choice of up to 8, and a number with a unit | 1 | `envelopes.ts` | To write: 9 options and 1 option are refused. The check is in `create` |
| A3 | Fix the times, the rule and the wording when the envelope is made, and offer no way to change them | 1 | `envelopes.ts` | `seal.test.ts`: "root is order independent and covers terms". To write: no public mutation changes them |
| A4 | Offer a practice race that seals for as long as its starter picks, from 30 seconds, opens and settles by itself | 1 | `practice.ts`, `machines.ts` | `flow.test.ts`: "the practice race", `race.test.ts`, and `e2e` from start to settled |
| A5 | Turn a vague claim into a checkable question with a source. The asker approves it | 2 | `referee.ts` | To write: 30 saved claims, scored |
| A6 | Refuse a question whose answer changes by the minute, unless the source shows a dated value | 2 | `referee.ts` | Part of the 30 claims |
| A7 | Refuse questions about a private person's health, love life or death, and anything with money at stake | 2 | `referee.ts` | Part of the 30 claims. In R1, one line of house rules on the form |
| A8 | Say "this room asked something like this before", with a link | 2 | `settling.ts` | To write: never shows another room's envelope |

## Sealing

| # | The app must | R | File | Test |
|---|---|---|---|---|
| S1 | Lock the call in the browser. Answer, confidence and reason never reach the server readable | 1 | `shared/seal.ts` | `seal.test.ts`: "round trip". `e2e` reads every message the browser sends and finds none of the call's words |
| S2 | Make every seal the same size | 1 | `shared/seal.ts` | "size leaks nothing" |
| S3 | Allow a call to be replaced until closing, and show how many times | 1 | `envelopes.ts` | To write: `changes` goes up, the old seal is gone |
| S4 | Show who has sealed and who hasn't, and nothing else | 1 | `looking.ts` | `flow.test.ts`: locked text is withheld, another room gets nothing |
| S5 | Refuse seals after closing, by the server's clock | 1 | `envelopes.ts` | `flow.test.ts`: "Sealing has closed" |
| S6 | Let people speak the call and check the words before sealing. Say plainly that speech goes to AssemblyAI | 2 | `talk.ts` | To write: with the microphone refused, typing still works |
| S7 | Seal the voice note too, with its key and its fingerprint inside the seal | 2 | `talk.ts`, `shared/seal.ts` | To write: a swapped recording is refused |

## Opening

| # | The app must | R | File | Test |
|---|---|---|---|---|
| O1 | Publish one fingerprint of the terms, names and seals at closing | 1 | `envelopes.ts` | `flow.test.ts`: any browser can work it out again |
| O2 | Open every connected screen from one database update | 1 | `opening.ts` | `e2e`: two windows, within 1 second |
| O3 | Open each seal in the viewer's own browser and check it | 1 | `src/` | `seal.test.ts`: "changed ciphertext or commitment is caught" |
| O4 | Mark a seal that won't open, or belongs to another seat, as "no call", in full view | 1 | `opening.ts` | "a copied seal and a garbage seal are marked, not scored" |
| O5 | Give anyone in the room a "check it yourself" page | 1 | `src/Check.tsx`, `shared/check.ts` | `e2e`: passes, then fails after one changed letter. `flow.test.ts`: "the proof appears only after opening" |
| O6 | Keep a copy of the fingerprint where the app can't edit it | 2 | `witness.ts` | To write: with no key, closing still works |
| O7 | Open even if the phone's clock is wrong | 1 | `shared/seal.ts` | "a phone whose clock is slow still opens" |
| O8 | Never open on a false key, and keep trying until a real one arrives | 1 | `opening.ts` | "a false beacon opens nothing" |

## Settling

| # | The app must | R | File | Test |
|---|---|---|---|---|
| T1 | Need two different readers with one answer, or more than half of those who sealed | 1 | `shared/settle.ts` | "one reader never settles...", "a late joiner can't vote", "someone who had a seat but never sealed can't settle it" |
| T2 | Show the evidence: page, picture and quote, or the program and its output | 1 | `machines.ts`, `pages.ts`, `src/Settling.tsx` | `e2e`: the printed winner is on a card for each reader |
| T3 | Drop a reading whose quote isn't on the page or doesn't hold the fact | 1 | `shared/settle.ts` | "quotes are checked in code", "a quote is compared with what a person sees" |
| T4 | Let more than half of those who sealed overrule the readers, or call it unanswerable, also after it settled | 1 | `settling.ts` | `flow.test.ts`: "the room settles it, can change its mind" |
| T5 | Never let a model set the answer | 1 | `settling.ts` | To write: a search of `convex/` finds `answer:` written only there |
| T6 | Watch the source while waiting and read it again when it changes | 2 | `readers.ts` | To write: only if the free plan allows it. A friend can press "Read the page again" today |

## Scoring

| # | The app must | R | File | Test |
|---|---|---|---|---|
| P1 | Score yes or no and choices with the rule in [03-SCORING](math/03-SCORING.md) | 1 | `shared/settle.ts` | `settle2.test.ts`: "honesty pays" |
| P2 | Score numbers by who was closest | 1 | `shared/settle.ts` | `settle.test.ts`: "scores" |
| P3 | Stamp "told you so" only when you were right and fewer than half agreed with you | 1 | `shared/settle.ts` | `settle.test.ts`: "scores" |
| P4 | Keep a table by average, and after 10 calls show how often "80% sure" came true, with its range | 1, 2 | `people.ts` | To write: 7 of 10 gives 40% to 89% |

## For every release

| # | The app must | Test |
|---|---|---|
| Q1 | Work with every partner switched off: ask, seal, open, settle by vote | `e2e` passes with no keys set, on a local copy |
| Q2 | Work on a 375 px phone and a 1280 px laptop, with a keyboard, and with reduced motion | By hand, and `@axe-core/playwright` |
| Q3 | Send no call text, name or seat link to Sentry or the console | To write: read what `beforeSend` in `src/sentry.ts` returns |
| Q4 | Keep every secret out of the repo and out of the browser's code | Search the built files for key names before each release |
| Q5 | Stay inside the free allowances with rate limits | One limit for each paid call, listed in [PARTNERS.md](PARTNERS.md) |
| Q6 | Load the home page without the sealing code | The build puts it in its own file, `sealing.worker` |
