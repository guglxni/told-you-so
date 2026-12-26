# Proposal

One page on what Told You So is and why it should exist.

## The idea

**Everyone calls it. Nobody can peek, including us. It opens everywhere at once.**

Friends argue about what will happen: a match, a launch, who quits first. Afterwards everybody "knew it". Told You So takes each person's call in secret, opens them all at the chosen second on every screen, finds out who was right, and keeps the record.

It works from a link. Nobody installs an app or makes an account to play.

## Why it isn't just a poll

| In a group chat or a poll | Here |
|---|---|
| Later answers copy earlier ones | Nobody sees any call until all of them open |
| "I said that!" | Your words, your confidence and the time you sealed them |
| Whoever runs the app could look | The key doesn't exist until the opening second |
| Someone decides who was right, and argues | The rule is fixed before anyone seals, and two independent readers check it |
| Loud people win | Points reward being right **and** being honest about how sure you were |

## Who it's for

A group of 3 to 20 friends who already have a chat. The first real use is a set of New Year calls: sealed on 31 December, opened at midnight.

## What makes it hard to copy

1. **We can't read a call early.** Each one is locked in the browser to a future signature from drand, a public randomness service run by independent organisations. This isn't a promise about our behaviour.
2. **Anyone can check it.** One page shows the seals, the public key and the steps, and a button that changes one letter to show the check fail.
3. **No model decides.** Models may read and suggest. Plain code checks every quote, two readers must agree, and more than half of the people who sealed can overrule them.
4. **Anyone can see all of it in a minute.** The practice race seals, opens and settles on its own.

## What already exists

| App | What it shares | What differs here |
|---|---|---|
| [Unveilr](https://appshunter.io/ios/app/unveilr/id6762460552) and [Oracool](https://apps.apple.com/app/oracool/id6756481577) | Secret or sealed predictions shared with friends, on the App Store | The rule is fixed before sealing, the operator can't open early, anyone can check that, and it runs from a link |
| [Fatebook](https://github.com/Sage-Future/fatebook) | Predictions with confidence, the same kind of score | Made for tracking your own forecasts. Not sealed, no shared opening |
| [Same Second](https://github.com/martinvibes/same-second), in this event | Hidden prices that flip on every screen together | Here the server itself can't read what is hidden, and something is settled afterwards |

## Why this stack

The opening is the product, and it needs one change to reach every screen at the same time. That is what a Convex live query does. The scheduler closes and opens each envelope on its own second, and one transaction stores the key and the new stage together, so nobody sees half an opening. Each partner's job is in [PARTNERS.md](PARTNERS.md).

## What it doesn't do

No money, odds or prizes. No public rooms with strangers. No calls by chat message, because they would arrive readable. No proof of who was holding the phone. The full list of limits is in [ARCHITECTURE.md](ARCHITECTURE.md#what-the-proof-covers), and it belongs on the check page as well.
