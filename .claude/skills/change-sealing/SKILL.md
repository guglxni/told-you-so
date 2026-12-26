---
name: change-sealing
description: The safe way to change how calls are sealed, fingerprinted, opened, settled or scored in Told You So. Use before any edit to shared/seal.ts, shared/settle.ts, runners/, shared/race.ts, or the terms and lock functions in convex/envelopes.ts, and when a seal won't open or a check fails.
---

# Change the sealing or the scoring

These files decide whether the app's promise is true. A mistake here is silent: the screens still work.

## Before

1. Read the document for the part you're changing:
   - sealing and opening: `docs/math/01-SEALING.md`
   - fingerprints and what they cover: `docs/math/02-FINGERPRINTS.md`
   - points and the stamp: `docs/math/03-SCORING.md`
   - quotes, readers and votes: `docs/math/04-SETTLING.md`
   - the race, rounds and clocks: `docs/math/05-RACE-AND-TIME.md`
2. Write down which promise in the "What the proof covers" table of `docs/ARCHITECTURE.md` your change touches.
3. Write the failing test first.

## While

- Any change to what goes into a hash needs a new label in place of `told-you-so/v1`, and the old check must still work for old envelopes.
- Never loosen a check to make a test pass.
- Don't log a call, a nonce or a seat token, not even while debugging.

## After

Run `npm test`, then show that these still fail as they should:

- a seal with one letter changed
- a seal copied to another seat
- a key for the wrong round
- a key with a false signature
- two people's names swapped after closing

And that this still works: a phone whose clock is a minute slow.

Update the document and its worked example with numbers you got by running the code.
