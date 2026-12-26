# Told You So: tested core

The part of the app that has to be right, with tests. Not a finished app: no screens, no partner calls.

- `shared/seal.ts`: seal and open a call with drand timelock encryption, the fingerprint, the envelope root
- `shared/settle.ts`: check a reading's quote, decide the answer, score
- `convex/`: schema, sealing, locking, opening, settling
- `runners/race.py`: the practice race that Daytona and Instabox both run
- `tests/`: 16 tests, using a real drand quicknet beacon

    npm install
    npm test
    npm run typecheck

Checked on 26 December 2026 with Convex's test library. It has not run on a real Convex deployment.
`convex/_generated` is the test copy: `npx convex dev` replaces it.
`npm test` needs `python3` for the race test.

MIT licence.
