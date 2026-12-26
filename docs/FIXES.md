# Fixes for the tested core

Eleven faults in the prototype this app started from, found on 26 December 2026 by reading it against its maths and running it. With the fixes, the core's 29 tests and the type check pass (the original has 16 tests, and none of them caught these).

**The app already has all eleven.** Its code was read on 26 December: 1 to 9 came in from a patch, and it had found its own answers to 10 and 11. So use this page to understand why the code is as it is.

## The faults

| # | What goes wrong | Seen by running | Fix |
|---|---|---|---|
| 1 | **A slow phone clock stops the envelope from opening.** `tlock-js` compares the round's time with the phone's own clock and refuses, even with the right key in hand | "It's too early to decrypt the ciphertext" with a clock 10 seconds slow | `heldBeacon()` in `shared/seal.ts` hands the library a chain that began long ago. The signature check stays, and that is the real proof that the time has come |
| 2 | **The practice race can't be answered honestly.** Confidence starts at 50, but one of six marbles has a 17% chance | Read in `readCalls()`: any confidence under 50 becomes "no call" | The lowest confidence is `ceil(100 / k)` for k answers, and `quadratic()` in `shared/settle.ts` scores k answers. With two answers the points are the same as before |
| 3 | **A number written with a comma gives everybody 100 points** | Settled answer "1,204", call "9": 100 points | `parseNumber()` reads "1,204" and "1,00,000". Anything that is not a number stops the settling |
| 4 | **Two readers that write a number differently never agree** | "1,204" and "1204" went to the room | `canonical()` gives each answer one spelling |
| 5 | **A web page can never settle a yes or no question.** `checkReading()` wants the word "yes" inside the quote, and a score line does not say "yes" | "India won by 14 runs", value "yes": "The value is not in the quote" | The reader returns the fact, `checkReading()` checks the fact, and `answerFrom()` turns it into yes or no by a rule fixed before sealing (`rule.outcomes`) |
| 6 | **"5" is accepted from a page that says "-5"** | `checkReading("Low of -5 degrees", "5", ...)` passed | A minus sign now belongs to the number. "2-1" still contains "1" |
| 7 | **People who join after closing change who decides.** The majority was counted over everyone in the room at settling time | Two votes of three settled it, and one late joiner undid that | `lock` stores who sealed in `sealedNames`. Only they vote, and more than half of them decides |
| 8 | **The fingerprint left out the closing time, the envelope's id and the names.** Whoever runs the app could swap two people's names after closing and the check would still pass | Read in `terms()` and `envelopeRoot()` | All three are now in the hash, with a version label in front |
| 9 | **A reader whose newest reading failed still counted with its older one** | Read in `decide()` | A failed newest reading removes that reader's say |
| 10 | **The room can't overrule the readers once they agree.** `settle` only ran while the stage was `open`, so a vote after settling did nothing | Two readers said yes, two of three friends voted no: "not_ready" | `settle` also runs on a settled envelope. A majority replaces the answer and the points, or takes both away with "can't tell" |
| 11 | **A fast settle leaves everybody without points.** If both machines finish before the server has read the calls, the envelope settles with nothing to score. If reading the calls fails once, nothing tries again | Settled at 1 second with no rows in `calls` | `settle` waits until every seal has a row in `calls`, `saveCalls` runs it again, and the new `ensureRead` retries the reading every 10 seconds |

## Two traps in `tlock-js`

- **`tlock-js` fails in a Web Worker as it comes.** It looks for `window` to get random bytes, and failed with "randomBytes is not a function". The app gives it one first, with `lendCrypto()` in `shared/seal.ts`, and then it works. Don't remove that.
- **`tlock-js` prints the public key to the console every time a seal opens.** It is harmless, since the key is public by then, but anyone with the console open will see it. The app silences the console inside its worker only, which is the right place.

## What changed for callers

The app's own names differ for 10 and 11: `callsRead` on the envelope, and `readCalls` run three times, in place of `ensureRead`.

| Function | Before | After |
|---|---|---|
| `decide()` | `{ how, readings, votes, seats }` | `{ kind, how, readings, votes, voters }` |
| `score()` | `(kind, answer, calls)` | `(kind, answer, calls, k = 2)` where k is the number of options |
| `envelopeRoot()` | rows of `{ seatId, commitment }` | rows of `{ seatId, name, commitment }` |
| `settle` | Only from `open` | Call it after every reading **and every vote**, also when the envelope is settled. It can return `calls_not_read`, and it then runs itself again |
| `opening.open` | starts `readCalls` | starts `ensureRead`, which starts `readCalls` and checks back |
| `envelopes` table | | new optional field `sealedNames` |
| `rule` | | new optional field `outcomes` |

**One product decision is inside fix 7.** The plan said "more than half the room". This says "more than half of those who sealed", because a room of ten where four sealed could otherwise never outvote the readers.

An envelope locked before the fix keeps its old fingerprint, so its check page will show a mismatch under the new code. Settle or delete test envelopes before you switch.
