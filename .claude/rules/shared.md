---
paths:
  - "shared/**/*.ts"
  - "runners/**"
---

# The maths

This code runs in the browser and on the server, and both must get the same bytes.

- `seal.ts` is explained in `docs/math/01-SEALING.md` and `02-FINGERPRINTS.md`. `settle.ts` is in `03-SCORING.md` and `04-SETTLING.md`. `runners/race.py` is in `05-RACE-AND-TIME.md`.
- If you change a formula, change its document and its worked example in the same commit, and run the example.
- Integers and SHA-256 only in `runners/`. No floating point, no clock, no random numbers, no network.
- After changing `runners/race.py`, change `shared/race.ts` to match and run `npm run embed`. The tests compare all three.
- Don't swap `heldBeacon()` for a client that fetches. The caller decides where the key comes from.
- A new round trip test is not enough. Also test an altered seal, a wrong key and a slow clock.
