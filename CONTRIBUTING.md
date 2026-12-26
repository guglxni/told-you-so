# Contributing

Thanks for looking. Small, tested changes are the easiest to take in.

1. Set the app up as in the [README](README.md#run-it). No partner keys are needed.
2. Read [`AGENTS.md`](AGENTS.md). Its rules hold for people as well as coding agents. [`docs/INDEX.md`](docs/INDEX.md) points to the one file you need.
3. Make a branch, change one thing, and add a test that fails without your change.
4. Run `npm test`, `npm run typecheck` and `npm run build`. CI runs the same three.
5. Open a pull request and say what you ran and what you didn't.

## Two things to know first

- **`shared/seal.ts` is a format, not only code.** A change to how a call is packed or how the fingerprint is made breaks every envelope that already exists, unless it comes with a new version label.
- **`convex/` is kept small on purpose.** Sixteen files with `package.json`, so a newcomer can read all of it. Merge two before adding one.

After editing `runners/race.py`, run `npm run embed`. A test compares it with its TypeScript copy.

By sending a change you agree that it is released under the [MIT licence](LICENSE).
