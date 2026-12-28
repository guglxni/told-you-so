# The race and the clocks

Why the practice race is fair, and what "at the same moment" means. Code: `runners/race.py`, `openingRound()`, `convex/opening.ts`.

## The race

Six marbles. The only input is the public signature that opens the envelope.

| Symbol | Meaning |
|---|---|
| `S` | drand's signature for the round, as lower-case hex |
| `n` | The step, from 0 |
| `h(n)` | `SHA-256("S:n")`, 32 bytes. Byte `i` belongs to marble `i` |
| `x(i)` | How far marble `i` has gone |

```
x(i) ← x(i) + 8 + ( byte i of h(n)  mod 25 )        each step moves 8 to 32
stop when somebody is past 1,000 and leads alone
```

**Why both machines agree.** Whole numbers and SHA-256 only. No clock, no random numbers, no decimals, no network. Two honest machines must print the same bytes, so the app compares the outputs as text.

**Why nobody can know early.** The winner depends on `S`, and `S` doesn't exist until drand publishes it. Sealing closes at least 5 seconds before, and `envelopes.create` enforces that.

**Why nobody can choose the winner.** Each round has one valid signature, and the round is fixed when the envelope is made. drand's servers working together could compute it early. A marble race isn't worth their trouble.

**Is it fair?** All six marbles follow the same rule on different bytes, so by symmetry each has a 1 in 6 chance. (`mod 25` makes some steps slightly likelier than others, because 256 isn't a multiple of 25. It's the same for every marble, so it helps nobody.)

Checked over 60,000 races with different seeds:

| | Expected | Seen |
|---|---|---|
| Wins for each marble | 10,000 | 9,864 to 10,110 |
| Chi-squared, 5 degrees of freedom | under 11.07 in 95 of 100 fair tests | 3.73 |
| Steps in a race | | 41 to 54, average 47.9 |

**A real race to test against.** With the beacon in [01-SEALING.md](01-SEALING.md#a-worked-beacon), **Dune** wins in 50 steps:

```
first step    32   30   31   32   26   27
last step    999  978  996 1003 1002  984        Amber Basalt Coral Dune Ember Fern
```

Ember was one point behind. The app draws the same steps over 5.5 seconds. The browser works the race out itself from the key (`shared/race.ts`), and a test checks that the TypeScript and the Python print the same line.

**Tell people the odds.** The fair confidence is 17%, and at that value the slider says "17% is a plain guess". It should also start there. It starts at 40% now.

## "It opens everywhere at once"

Three different times are involved. Only the first is exact.

| Step | How long | Who controls it |
|---|---|---|
| drand publishes the round | At a whole 3-second tick | drand |
| Convex gets it and checks it | One fetch and one signature check. If a relay is late, the next is asked half a second later | Us |
| Every screen gets the update | One change to one row, pushed to all | Convex and the network |

The flaps lift as soon as the key lands. Each phone then opens the seals itself behind them, in about 30 ms each on a fast machine and up to about 300 ms on a slow one.

**Don't claim "the same instant".** Say "in the same second", and only after measuring it. This is how.

### Measuring the gap between screens

Phone clocks are often wrong by seconds, so their own times can't be compared directly. First find each clock's error, with [Cristian's method](../PAPERS.md#12-clocks):

| Symbol | Meaning |
|---|---|
| `a`, `b` | The phone's time when it asks, and when the answer arrives |
| `t` | The server's time inside the answer |
| `d = t - (a + b) / 2` | How far the phone is behind the server |

```
true time on the phone  ≈  phone's time + d         wrong by at most (b - a) / 2
```

**Example.** The phone asks at 10,000.000 s and hears back at 10,000.120 s, and the server says 10,000.140. Then `d = 0.140 - 0.060 = 0.080`: the phone is 80 ms behind, give or take 60 ms.

The app asks four times and keeps the answer with the shortest round trip, because it has the smallest possible error (`useServerClock()` in `src/lib.ts`).

Then each browser reports `its time + d - opensAt` when its flaps lift (`opening.saw`). The spread for one envelope is the largest minus the smallest, and the page shows it: "2 screens opened within a tenth of a second of each other." The figure is only as good as each phone's error, up to half its round trip, so don't quote it finer than that. Sentry gets the same delay with no names in it.

**Report it like this:** "Across 40 openings on 3 devices, the screens were at most 0.6 s apart, half the time under 0.2 s." Those are example numbers. Put in your own, and say which devices.

### The countdown

Count down with the corrected time, `Date.now() + d`. With an uncorrected clock a slow phone reaches zero after the envelope has already opened.

A slow clock must never stop the opening itself. The signature is the proof that the time has come, not the phone's clock ([fix 1](../FIXES.md)).

## The rounds, in numbers

- quicknet makes 28,800 rounds a day.
- An opening time on a whole minute lands exactly on a round.
- `sealBy` must be at least 10 seconds ahead and `opensAt` at least 5 seconds after `sealBy`. Whoever starts a practice race picks 30 seconds to an hour to seal, and it opens 8 seconds after that. Any opening time moves to the second its round is published, at most 3 seconds later.
