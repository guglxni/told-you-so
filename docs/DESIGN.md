# Design

How it looks, moves and speaks. The styles are in `src/styles.css`, with the landing page in `src/home.css`, and this file says why they are that way and what to keep to when you add a screen. Values here were read from the app on 28 December 2026.

## The idea

**Manila envelopes on a pale blue-grey table, seen from above.** Real edges, a fold you can see, and one wax stamp in one strong blue. The table is quiet so that the paper stands out.

The inside of every envelope has the blue print that real ones carry to stop people reading through the paper. It appears where something is hidden: inside an envelope, around the locked text, and behind the invitation at the foot of the landing page.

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
| `--seal` | `#2136c9` | The wax, the main button, links, "told you so" | 6.1 on the table, 8.4 on a card, 8.6 under white |
| `--seal-deep` | `#17269a` | A button under the pointer | |
| `--link` | the seal blue, or `#b4c0ff` in the evening | Links, quiet buttons, the focus ring | |
| `--edge` | `#69718c` | The edge of fields and answers | 3.4 on the table, 4.7 on a card |
| `--bad` | `#a3231b` | Something failed | 5.3 on the table, 7.3 on a card |

- **Blue means "yours to press" or "it counts".** Don't use it for decoration.
- **Red is only for something that failed.** A wrong call isn't a failure, so it stays in `--soft` with the word "Wrong".
- **Right and wrong always have words,** never colour alone.
- **Day and evening.** The table is light, and it goes dark (`#171e3b`) while an envelope is locked. The lights come up when it opens. Paper stays lit in both, so cards set their own colours. It follows the game, not the device.

## Type

| Role | Face | Size |
|---|---|---|
| Landing headline | Chubbo 700, line height 1 | 44 to 84 px |
| Countdown, the answer | Chubbo 700, tabular numbers | 52 to 96 px |
| Section heads on the landing page | Chubbo 700 | 30 to 52 px |
| Question, page title | Chubbo 700, line height 1.08 | 28 to 44 px |
| Names of answers, card heads | Chubbo 700 | 18 to 24 px |
| Everything else | Schibsted Grotesk 400 and 600, line height 1.5 | 17 px |
| Quiet notes | Schibsted Grotesk | 14 to 15 px, never less |
| What a friend wrote | Kalam 400, and nothing else uses it | 15 to 32 px |
| Fingerprints and printed output, and nothing else | DM Mono | 13 px |

Chubbo is by Indian Type Foundry. Its licence allows use on a site but not a copy in a public repo, so it loads from Fontshare, with Besley standing in if that fails. The others come from Fontsource under the SIL Open Font License 1.1. Sentence case everywhere, with no all-capital labels.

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
| `Night` | One evening told by scrolling, on the landing page | Forwards and backwards. Shown finished with reduced motion |
| `Demo` | A note you seal for real for 15 seconds, beside what the server would get | Empty, sealed, opened, failed |
| `Light` | Window light and leaf shadow behind the headline | Still with reduced motion, plain without WebGL |
| `Share` | A picture of what you are sending, with ways to send it | Drawing it, ready, failed with the link still there |
| Sound switch | A speaker in the header | On, off, and missing when the build has no sound track |
| Lane | A marble on a track, name and place | Racing, finished |

Build new screens from these. Add a new part only when none fits.

**The slider should start at the lowest value.** On the race it now starts at 40%, where the honest answer is 17%, and people leave sliders where they find them.

## Motion

**Something moves because you did something, or because an envelope opened.** One thing at a time, in the order it would happen on a real table.

| When | What |
|---|---|
| Somebody seals | The envelope drops onto the table in 400 ms, then the wax is pressed into it |
| Last 10 seconds | The time beats once a second |
| 0 ms | The wax breaks and every flap lifts together, in 600 ms. The lights come up |
| 500 ms on | The cards slide out one after another, 220 ms apart |
| 1,600 ms | The race starts, for 5.5 seconds. The winner hops |
| Once settled | The stamp lands, in 280 ms |

- The order is the same on every screen, because it comes from the order people sat down.
- Seals are opened during the flaps, in the worker. If a card isn't ready, its envelope waits and the others go on.
- Somebody who arrives more than 15 seconds late sees it already open.
- **On the landing page,** the envelopes land, the wax is pressed and the name is written. Further down, scrolling runs the evening, brings two printouts together to compare, and draws the invitation out of its envelope. Those two need scroll timelines, and without them everything is simply in place.
- Coming in uses `--out`, moving across uses `--move`. Nothing grows from zero, and pressing a button takes it to 97%.
- **Reduced motion:** nothing moves or changes size. Colours may still fade. Test it.

## Sound

Wax when a call is sealed, a bell and paper when envelopes open, marbles while they roll, a thud for the stamp.

- Browsers allow no sound before a tap or a key. Somebody who only scrolls hears nothing, and the race that starts by itself on the landing page is silent.
- A page that loads already open stays quiet.
- The speaker in the header turns it all off, and the browser remembers.
- No sound carries anything the words don't.
- The sounds were made with ElevenLabs, whose terms forbid sharing them as loose files. `scripts/sounds.sh` mixes them into one track, which stays out of the repo and is built into the site.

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

## Pictures people share

`public/share.png` is what any link to the site shows. The rest are drawn in the browser by `src/picture.ts`, from the same envelope drawings the page uses, in two shapes: 1080 by 1920 for a story, 1200 by 675 for a post.

- **An invitation is sealed, by night.** The room or the question, one envelope, and a code to scan.
- **A result is open, by day.** The question, the answer, everyone's calls and points, and the stamp if somebody earned it.
- In a story, everything stays between 230 and 1,600 px, clear of Instagram's own buttons.
- A result has names on it, so the panel says that beside the buttons. Its link goes to the front page, never to the room.
- An invitation lets anyone with the link sit down, so the panel says that too.
