# Design

How it looks, moves and speaks. The styles are in `src/styles.css`, and this file says why they are that way and what to keep to when you add a screen. Values here were read from the app on 26 December 2026.

## The idea

**Manila envelopes on a pale blue-grey table, seen from above.** Real edges, a fold you can see, and one wax stamp in one strong blue. The table is quiet so that the paper stands out.

No padlocks, no chains or blocks, no glowing gradients, no confetti. The envelope says "sealed" without any of them.

## Colours

Contrast worked out against WCAG 2.1. Normal text needs 4.5. Large text, icons and the edges of controls need 3.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--table` | `#d3d9e6` | The background, everywhere | |
| `--table-deep` | `#bdc6d9` | Race lanes | |
| `--ink` | `#1a2036` | Text | 11.4 on the table, 15.7 on a card, 9.1 on manila |
| `--soft` | `#4a5270` | Second-level text | 5.4 on the table, 7.5 on a card |
| `--card` | `#fdfcf8` | Cards, fields, evidence | |
| `--manila` | `#e3bd80` | The envelope, and questions still sealed | |
| `--manila-deep` | `#cf9f5a` | Its flap | |
| `--manila-lip` | `#edcd99` | Its folds | |
| `--seal` | `#2136c9` | The wax, the main button, links, "told you so" | 6.1 on the table, 8.4 on a card, 8.6 under white |
| `--seal-deep` | `#17269a` | The wax's edge, a button under the pointer | |
| `--bad` | `#a3231b` | Something failed | 5.3 on the table, 7.3 on a card |

- **Blue means "yours to press" or "it counts".** Don't use it for decoration.
- **Red is only for something that failed.** A wrong call isn't a failure, so it stays in `--soft` with the word "Wrong".
- **Right and wrong always have words,** never colour alone.
- One theme. A dark-mode switch would add work and nothing else.

**One thing to fix:** the edge of fields and answer buttons is `#8e99b8`, which has 2.0 against the table and 2.8 against the card. Change it to `#69718c` (3.4 and 4.7).

## Type

| Role | Face | Size |
|---|---|---|
| Countdown, the answer | Besley 680 | 48 to 80 px |
| Home headline | Besley 640 | 34 to 60 px |
| Question, page title | Besley 640, line height 1.14 | 28 to 44 px |
| Names of answers, card heads | Besley 620 to 660 | 18 to 22 px |
| Everything else | Schibsted Grotesk 400 and 600, line height 1.5 | 17 px |
| Quiet notes | Schibsted Grotesk | 14 to 15 px, never less |
| Fingerprints and printed output, and nothing else | DM Mono | 13 px |

All three come from Fontsource 6.0.0 under the SIL Open Font License 1.1. Sentence case everywhere, with no all-capital labels.

## Space and shape

- Pages are at most 80 rem wide, 44 rem for a form or the check page. The edge is 4% of the width, from 16 to 48 px.
- Paper has corners of 3 or 4 px. Controls have 6 px.
- Anything you tap is at least 44 px high.
- Envelopes fill a row by themselves, at least 148 px each, or 176 px on a laptop.
- From 960 px, an envelope's page splits: the question and the time stay on the left while the paper scrolls on the right.

## Parts

| Part | Looks like | States |
|---|---|---|
| `Paper` in `src/parts.tsx` | Envelope, wax with initials, name under it | Missing: a dashed outline. Sealed. Open: the card slides out |
| Card | Answer and confidence, reason, points | Right, wrong, "We could not open Ben's seal" |
| Stamp | "Told you so", blue outline, tilted 6 degrees | Appears once the result is in |
| Button | Blue, words that say what happens: "Seal it" | Busy says "Sealing" |
| Quiet button | Blue underlined text | |
| Slider | From the lowest confidence to 100, with both outcomes under it | |
| Reading | Who read it, the value, the quote, the picture or the output | Counted, struck through with the reason, still running |
| Lane | A marble on a track, name and place | Racing, finished |

Build new screens from these. Add a new part only when none fits.

**The slider should start at the lowest value.** On the race it now starts at 40%, where the honest answer is 17%, and people leave sliders where they find them.

## The one moving moment

Only the opening moves. Everything else stays still.

| When | What |
|---|---|
| 0 ms | The wax fades and every flap lifts together, in 600 ms |
| 500 ms on | The cards slide out one after another, 220 ms apart, 450 ms each |
| Once settled | The stamp lands, in 280 ms |

- The order is the same on every screen, because it comes from the order people sat down.
- Seals are opened during the flaps, in the worker. If a card isn't ready, its envelope waits and the others go on.
- Somebody who arrives more than 15 seconds late sees it already open.
- **Reduced motion:** nothing moves. Test it.

The race is the second exception. It runs for 5.5 seconds.

## Access

- A label on every control, and a focus ring of 3 px in blue.
- The countdown is spoken once a minute, not once a second.
- The race has its result in its label, for people who can't watch it.
- Every new screen must work with the keyboard, at 200% zoom and at 320 px wide.

## Words

Write short sentences. No em dashes. Say what happened and what to do next.

| Say | Not |
|---|---|
| Call | Bet, wager, prediction market |
| Seal | Encrypt, commit |
| It opens at 9:00 PM | The beacon round matures |
| Waiting for the public key | Fetching beacon |
| The readers disagree. The room decides. | Consensus failed |
| We could not open Ben's seal, so it does not count. | Error |
| It can't be told | Void |

- **"Two readers"**, never "AI", for whatever reads pages. Name the partner on its card.
- **Avoid "Called it!"** as a slogan. Another entry uses that stamp.
- Technical words belong on the check page, each with one plain sentence.

### Lines to use as they are

| Where | Line |
|---|---|
| Home | Everyone calls it. Nobody can peek. Not even us. |
| After sealing | Only this browser can show you that. |
| What we received | This is all that left your browser. We can't read it, and the key that can does not exist until 9:00 PM. |
| Slider at its lowest | 17% is a plain guess. |
| Beside the microphone (later) | Speech goes to AssemblyAI to become text. Type if you would rather keep it on your phone. |
| One reader only | These are the words. You say what they mean. |

## The share picture

The question, the answer, everyone's calls and points, on a card. It leaves the room with names on it, so say that beside the button.
