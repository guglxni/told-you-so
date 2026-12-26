# Testing

What to test, with what, and what has already been run.

```bash
npm test              # 37 tests of the maths and the backend. A few seconds. Needs python3
npm run typecheck
npm run e2e           # two real browsers, one full race. Needs the app running, or BASE_URL
npm run check -- "https://<deployment>.convex.site/api/proof?id=<envelope>"   # checks one envelope, no web page
```

`npx playwright install chromium` once, before the first `e2e`.

## What to keep running

| Test | Where | State | When |
|---|---|---|---|
| Seal, change, open, copy, altered, late key, false key, slow clock | `tests/seal.test.ts`, `flow.test.ts` | Passes | Every commit |
| Quotes, spellings, two readers, votes, overruling, points | `tests/settle*.test.ts`, `flow.test.ts` | Passes | Every commit |
| One key gives one race, in Python and in the browser | `tests/race.test.ts` | Passes | Every commit |
| Locked text is hidden until closing, other rooms get nothing | `tests/flow.test.ts` | Passes | Every commit |
| Two windows open within a second, nothing readable leaves the browser, one changed letter fails the check | `e2e/two-screens.spec.ts` | Reported by the build as passing on a local copy | Every push |
| The same on the live site | `BASE_URL=https://... npm run e2e` | Not run | After each deploy |
| Keyboard, labels, contrast | `@axe-core/playwright`, then by hand | To write | Before each release |
| Coach and page reader on saved cases | Mastra scorers | Later | When their prompts change |
| Web and iPhone open together | Revyl | Later | Before each release |
| A real phone on mobile data | You | Not done | Before each entry |

## Worth adding

- 9 options, 1 option and two equal options are refused.
- Replacing a seal puts `changes` up by one, and the old text is gone.
- `beforeSend` in `src/sentry.ts`, fed a report that holds a name, a call and a seat link, returns none of them.
- No file in `convex/` but `settling.ts` writes `answer`.
- For the voice note (later): a recording swapped after opening is refused.

The two windows in `e2e` are on one machine, so that test covers the update and not the network. The figure to quote comes from [phones](math/05-RACE-AND-TIME.md#measuring-the-gap-between-screens).

## By hand, before each entry

1. Seal on a phone and a laptop. Change one call. Watch both open.
2. Turn the phone's clock back 5 minutes and do it again.
3. Close the laptop before the opening and open it after.
4. Use a seat link from another room. It must be refused.
5. Seal in the last second.
6. Vote against the readers after the result is in.
7. Set every partner key to `off` on your dev deployment and do step 1.
8. Turn on reduced motion. Zoom to 200%. Use only the keyboard.
9. Open the console during an opening. No call text and no seat link may be there.

## What was really run

On 26 December 2026, on a cloud machine:

| Checked | Result |
|---|---|
| The app's code, copied from the project files | 37 tests and the type check pass, and it builds |
| Original core, from a clean unzip | 16 tests and the type check pass |
| Core with [the fixes](FIXES.md), from a clean unzip | 29 tests and the type check pass |
| Each fault in FIXES marked with a result | Shown to fail before the fix |
| Sealing and opening in Chromium at 375 px, normal and slowed 4 and 6 times | Times in [ARCHITECTURE](ARCHITECTURE.md#measured) |
| [Second opener](math/01-SEALING.md#a-second-opener-from-the-paper) against `tlock-js`, both ways | Agree |
| Scoring against the `scoringrules` package, 2,000 calls | Agree |
| 60,000 races | Fair |
| The later `convex.config.ts` with all component packages | Type-checks |
| `npm create convex@latest` with the React and Vite template | Works |

**Reported by the build, not repeated here:** the app on a local Convex server, the two-browser test, and four partners against stand-in servers.

**Not run by anyone yet:** a live Convex deployment, any partner's live service, a real phone, Safari or Firefox.
