# Product

What Told You So does and how each screen behaves. Release 1 is built, and lines marked release 2 or 3 aren't. The testable list is in [REQUIREMENTS.md](REQUIREMENTS.md), the look and the words are in [DESIGN.md](DESIGN.md), and how it's built is in [ARCHITECTURE.md](ARCHITECTURE.md).

## The product in one paragraph

A web app for groups of friends who argue about what will happen. It takes everyone's call in secret, opens them all at once, finds out who was right, and keeps the record.

**For:** a group chat of 3 to 20 people. One person asks, the others arrive by link. Nobody installs anything or makes an account to play.

**Works when:** a stranger can open the link, seal a call and see it open, without being told how.

## The six steps

1. **Ask.** Somebody opens a room and writes a question. In release 2 a coach turns a vague claim into one with a clear answer, a source and a date.
2. **Seal.** Each friend gives an answer, how sure they are, and why. The browser locks it before it leaves the phone.
3. **Lock.** At closing time the app publishes one fingerprint of the question, the rule and every seal.
4. **Open.** The public key comes out at the chosen second, and every screen opens together.
5. **Settle.** Two independent readers must find the same answer, with evidence. More than half of the people who sealed can overrule them.
6. **Keep score.** Points for being right and for being honest about how sure you were. A stamp for being right when most were wrong.

## Three kinds of question

| Kind | Example | Answer |
|---|---|---|
| Yes or no | Will it rain in Bengaluru on 1 January? | Yes, no |
| Choice, up to 8 | Which marble wins? | One of the options |
| Number, with a unit | How many runs will India score? | A number |

And three ways to settle one: **a web page** two readers can check, **a program** two machines can run, or **the friends** by vote.

## Three times

| Time | Means | Limits |
|---|---|---|
| `sealBy` | Sealing closes | At least 10 seconds from now |
| `opensAt` | Every call opens | At least 5 seconds after closing |
| `settleAt` | The answer is looked for | Not before opening |

Opening and settling are separate on purpose. New Year calls open at midnight and settle months later.

## Screens

Every screen is used on a phone first. Waiting, opening and result also need a wide layout, because many people will open the link on a laptop.

### Home

One line of explanation and three ways in: **Start a race**, **Open the sample room**, **Start a room**.

- **First visit:** "Start a race" is the main button, with one field for your name.
- **Returning:** your rooms are listed.

### Room

Its envelopes, newest first, the table of players, and who is here now.

- **Empty:** one button, "Ask the first question".
- **One person:** the link to share, large, with a QR code.
- **Full:** envelopes sorted by what needs you: seal now, opening soon, settled.

### New envelope

Release 1: a form with the question, its kind, three times, the way to settle, and the rule in plain words. Release 2 adds the coach: one text box, then its version beside yours.

- **Rule for a page:** which words mean yes, and which mean no.
- **Coach thinking, coach offline:** the form is always there.
- **After saving:** "You can't change this once somebody could have sealed." Show the terms once more before saving.

### Seal

Answer, slider, reason, and a microphone in release 2.

- The slider goes from the lowest honest confidence for that question to 100, and shows both outcomes: "Right gets you 96 points. Wrong gets you 36."
- The reason is optional, up to 200 letters.
- **Sealed:** your own call, which only this browser can show, and "What we received": the locked text itself. Then "Change it", until closing.
- **Changed:** everyone sees how many times, not what.
- **Too late:** "Sealing has closed."

### Waiting

One envelope for each friend, a countdown, and the envelope's fingerprint after closing.

- **Open for calls:** who has sealed, who hasn't.
- **Locked:** the countdown, and the fingerprint. The browser notes it, so the check page can compare it later.
- **Waiting for the public key:** at zero, if the key is a few seconds late. Never an error.

### Opening

All flaps lift together, then one card for each friend, in the same order on every screen: the order they sat down.

- **One seal won't open:** "We couldn't open Ben's seal, so it doesn't count." The others go on.
- **Joined late, or came back later:** the opened cards, with no animation, and the time it opened.
- **Reduced motion:** the cards appear.

### Settling

The question, a card for each reader with its evidence, and the vote.

- **Reading:** which readers are at work.
- **Agreed:** both quotes, the pictures, or both outputs side by side.
- **Disagreed:** "The readers disagree. The room decides."
- **One reader only** (web questions in release 1): the quote and picture, and the vote.
- **Friends decide:** the vote alone.
- **No call:** "More than half say it can't be told, so nobody scores."

### Result

The answer, everyone's call and points, the stamps, and a picture to share. "Not right? You can overrule it" stays available. The line under the answer says who or what decided.

### Check it yourself

The seals, the public key, the fingerprint, and steps that each say "Holds" or "Broken" ([what they do](math/02-FINGERPRINTS.md#the-check-page)). "Change one letter of the question" makes the check fail. The table of what this doesn't prove is on the page.

Anyone with the link can open it, once the envelope is open. The names and calls are on it, and the page says so. The same proof is at `/api/proof`, and `npm run check` repeats the steps with no page of ours.

### Practice race

Six lanes, six marbles. Whoever starts it picks the time to seal, one minute unless they change it, then eight seconds until it opens, then the race. Three house players pick at random, so a visitor alone still sees four envelopes open. The printed outputs are shown below: "Both printouts are the same, byte for byte."

Someone alone gets their own seat and a QR code to join from a phone, so they can see two screens open.

## The table

Average points, number of calls, stamps. Release 2 ranks people only after 5 calls, and after 10 it adds: "You said about 80%, and 7 of 10 came true."

## Sample room

Open to anyone, read only, already full: two questions settled by the friends, one race, and one envelope sealed until December 2027.

The friends are made up, and the room says so. The seals, the key and the scores are real, because `practice.fill` takes them through the same steps as any room. In release 2, add a room of real New Year calls from people who agreed to it.

## Out of scope

Money, odds and prizes. Public rooms with strangers. A native app. Group chat bots. Taking a call by chat message. Changing a question after it exists. Questions about a private person's health, love life or death.
