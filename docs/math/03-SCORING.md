# Scoring

How points work, and why saying what you really think is the best way to play. Code: `quadratic()`, `lowestConfidence()` and `score()` in `shared/settle.ts`.

## The rule

You pick one of `k` answers and say how sure you are.

| Symbol | Meaning |
|---|---|
| `k` | Number of possible answers. Yes or no is 2, the marble race is 6, the most is 8 |
| `p` | Your confidence in your pick, from 0 to 1 |
| `rest = (1 - p) / (k - 1)` | What is left, shared equally over the other answers |

```
points = 100 × (1 - loss / 2)

right:  loss = (1 - p)² + (k - 1) × rest²
wrong:  loss = p² + (1 - rest)² + (k - 2) × rest²
```

`loss` is the distance, squared, between what you said and what happened, added up over all the answers. This is the Brier score, first used for weather forecasts, turned round so that more is better.

**With two answers it is simple:** `100 × (1 - (1 - p)²)` when right, and `100 × (1 - p²)` when wrong.

**The lowest confidence you can give is an even guess,** `ceil(100 / k)` percent: 50 for yes or no, 34 for three answers, 17 for six, 13 for eight. If you are less sure than that, another answer is a better pick.

### Points table

Right / wrong, from the code:

| You say | Yes or no | 3 answers | 6 answers | 8 answers |
|---|---|---|---|---|
| The lowest | 50%: 75 / 75 | 34%: 67 / 66 | 17%: 59 / 58 | 13%: 57 / 56 |
| 50% | 75 / 75 | 81 / 56 | 85 / 45 | 86 / 43 |
| 60% | 84 / 64 | 88 / 48 | 90 / 38 | 91 / 37 |
| 70% | 91 / 51 | 93 / 38 | 95 / 31 | 95 / 29 |
| 80% | 96 / 36 | 97 / 27 | 98 / 22 | 98 / 21 |
| 90% | 99 / 19 | 99 / 14 | 99 / 11 | 99 / 11 |
| 100% | 100 / 0 | 100 / 0 | 100 / 0 | 100 / 0 |

**The line for the slider:** "80% sure: 96 points if you're right, 36 if you're wrong." Show both numbers and let people feel the trade.

## Why honesty wins

Say you believe your pick has chance `q`. Your average points when you say `p` are

```
A(p) = q × right(p) + (1 - q) × wrong(p)
```

With two answers this works out to `100 × (1 - q(1 - q) - (p - q)²)`. The only part you control is `-(p - q)²`, and it is zero exactly when `p = q`. So the best thing to say is what you believe.

| You believe 80%, you say | Average points |
|---|---|
| 60% | 80 |
| **80%** | **84** |
| 100% | 80 |

A rule with this property is called **proper**. [Gneiting and Raftery](../PAPERS.md#8-scoring) prove it for the Brier score over any number of answers.

**With more answers,** you can only name one pick and we share out the rest. If you really believe the others are uneven, your best choice is still your likeliest answer, at your real confidence. The reason: average loss is a constant plus the squared distance from your true beliefs. For a pick with belief `q`, the best `p` is `q`, and what is left is smaller the further `q` is above `1/k`. So the likeliest answer wins.

**Checked in code:** for 400 random sets of beliefs with 2 to 8 answers, no other pick or confidence beat it, within rounding. Our function also matched the [`scoringrules`](https://github.com/frazane/scoringrules) package on 2,000 random calls, with a largest difference of 1.1 × 10⁻¹⁶.

### Why the old rule had to go

The first version used the two-answer formula for every question, with a lowest confidence of 50%. On the marble race, where each marble has a 1 in 6 chance:

| Say | Old rule, average points | New rule, average points |
|---|---|---|
| 17% (the truth) | not allowed | **58** |
| 50% | 75 | 52 |
| 70% | 58 | 41 |
| 100% | 17 | 17 |

And if low confidence had been allowed, picking an answer you give 10% and saying "10%" averaged 91 points, more than the 76 for an honest 40% on the favourite. The new rule makes the favourite better, 64 against 62.5.

## Numbers

"How many runs will India score?" is scored by rank, not by the formula:

```
points = 100 × (1 - people strictly closer / people who called)
```

Settled at 1,204 with calls of 1,190, 1,250, 1,250 and 9: the points are 100, 75, 75 and 25. An answer that isn't a number gets 0.

This is easy to explain, but **it isn't a proper rule.** Someone may do better by guessing where nobody else is than by saying their real guess. That is fine for a game, and the README should not claim the honesty property for numbers.

A later version could ask for a range: "80% sure it's between `l` and `u`". The interval score, lower is better, is proper:

```
width (u - l)  +  10 × how far the truth fell outside        (10 = 2 / 0.2, for an 80% range)
```

## The "told you so" stamp

You get it when you were right **and** fewer than half of the people who called agreed with you. You count yourself.

| Said yes and it was yes | People who called | Stamp |
|---|---|---|
| 1 | 2 | No, exactly half |
| 1 | 3 | Yes |
| 2 | 4 | No, exactly half |
| 2 | 5 | Yes |

For numbers, the stamp goes to the single closest person, if at least two people called.

## The table over time

**Show the average, not the sum.** Every call earns points, and an even guess on yes or no always gives 75, so a sum rewards whoever plays most. Show the average with the number of calls beside it, and rank people only after 5 calls. The number 5 is a judgement, not a result.

**Don't give a prize for first place.** The honesty argument is about average points. When only finishing first matters, exaggerating can pay. Two players both believe 60%, and one says it honestly. The other's chance of finishing ahead:

| Other player says | 50% | 60% | 65% or more |
|---|---|---|---|
| Chance to finish first (a draw counts half) | 40% | 50% | 60% |

[Witkowski and others](../PAPERS.md#8-scoring) study this problem for forecasting contests. It's one more reason to keep prizes out.

## "Your 80% came true 7 times out of 10"

Release 2 shows this once somebody has 10 calls. Ten is very few, so show a range as well. Use the Wilson interval, which [Brown, Cai and DasGupta](../PAPERS.md#8-scoring) recommend for small counts.

| Symbol | Meaning |
|---|---|
| `x`, `n` | Times right, out of times called |
| `h = x / n` | The share |
| `z = 1.96` | For a 95% range |

```
centre = (h + z²/2n) / (1 + z²/n)
half   = z × sqrt( h(1 - h)/n + z²/4n² ) / (1 + z²/n)
```

| Right | Range |
|---|---|
| 7 of 10 | 40% to 89% |
| 8 of 10 | 49% to 94% |
| 24 of 30 | 63% to 91% |
| 80 of 100 | 71% to 87% |

So with 10 calls, "7 of 10" is consistent with being well judged, over-sure or under-sure. **Say it like this:** "You said about 80%, and 7 of 10 came true. That fits." Say "you tend to be too sure" only when the average of what they said lies outside the range.

Group calls as 50 to 64, 65 to 79 and 80 to 100. With more groups each one is nearly empty.

## What isn't claimed

- That people's percentages mean anything on their first call. They get better with practice, and the practice race is there for that.
- That points compare fairly between questions. An easy question gives everyone more, so compare people inside one room, on the same envelopes.
