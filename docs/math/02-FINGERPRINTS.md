# Fingerprints

How anyone can tell that nothing was changed after closing. Code: `fingerprint()`, `encodeCall()` and `envelopeRoot()` in `shared/seal.ts`, `terms()` and `lock` in `convex/envelopes.ts`.

Sealing stops early **reading**. Fingerprints stop later **changing**. They are separate promises and each needs its own check.

## One call's fingerprint

```
c = SHA-256( encodeCall(call) )
encodeCall = JSON [1, envelopeId, seatId, answer, confidence, because, nonce, audioKey], padded with spaces to 2,048 bytes
```

| Symbol | Meaning |
|---|---|
| `c` | The fingerprint, 32 bytes, shown as 64 letters and digits. Called `commitment` in the code |
| `nonce` | 32 random bytes made in the browser for this one call |

Two properties are needed:

**It can't be changed later (binding).** To swap "yes" for "no" you would need a second call with the same SHA-256. Nobody has ever found two inputs with the same SHA-256.

**It gives nothing away (hiding).** `c` is stored in the open while sealing is still on. Without the nonce it would be worthless: "yes" or "no" with 51 possible confidences and no reason makes 102 calls, and a laptop tries them all at once. The nonce adds 256 random bits, so there is nothing to try.

An honest detail: that second property isn't a consequence of SHA-256 having no collisions. [Halevi and Micali](../PAPERS.md#6-fingerprints) warn about exactly this. We assume SHA-256 behaves like a random function, which the sealing already assumes.

### Worked example

```
[1,"env1","ben","fern",70,"Look at the way it leans.","00…01",null]     126 letters, padded to 2,048

confidence 70, nonce ending 01   18606bafe6277b0cf224700ba8a8986ba039f14299636bbc503f600788254964
confidence 71, nonce ending 01   e45fe5687afa5d5f8667b31d5fe4e5d0968f0f57efce1c14b55296e55ed641d9
confidence 70, nonce ending 02   ff1e8b9e22a7db24115bb8efa0f81228cd13f471d0ab4051502a041016a5cb7a
```

(The nonce is 64 digits: 63 zeros and a 1. Real ones are random.)

One point of confidence changes every part of it. That is what the "change one letter" button shows.

## Why the ids are inside

`envelopeId` and `seatId` sit inside the sealed text. Without them Ben could copy Asha's locked text into his own seat and get her call when it opens. With them, the copy opens and names the wrong seat, so it becomes "no call". Test: "a copied seal and a garbage seal are marked, not scored".

## One fingerprint for the whole envelope

At closing the server makes one hash over everything that must not change:

```
root = SHA-256( JSON [ "told-you-so/v1", terms, rows ] )

terms = [ envelope id, question, kind, options, unit, how, source, wording, outcomes,
          settleAt, sealBy, opensAt, round ]
rows  = [ seatId, name, c ] for everyone who sealed, sorted by seatId
```

- **The label** in front stops a hash made for one purpose, or by an older version, from passing as another. Change it if you ever change what goes in.
- **Sorting** means the order in the database can't matter.
- **Names** are inside, so nobody can swap who said what.

In a worked example with two people, listing them in another order gives the same root, and swapping their two names gives a different one:

```
as sealed        1ba85c71b885c34cc5f5f26707aa6c282840a2c1def629c51e3880f3d4aca94c
names swapped    01d4c8015ce5050a621ea0c39ac3907289c0bb18d296206897c01515ef8d4919
```

A plain hash is enough for a room of 20, because the check page downloads every row anyway. A Merkle tree would let someone check one row without the rest. It would be the right choice for thousands, and it is only decoration here.

## Why a copy goes outside

A root in our own database proves little. We could change a call, work out a new root, and show that.

A copy that we can't edit, posted at closing, ends that. It also stops us showing one root to Asha and another to Ben, a problem that [Certificate Transparency](../PAPERS.md#7-one-list-for-everybody) calls a split view. The simplest useful copy is people themselves. Each browser that watches while the envelope is locked notes the root, and the check page compares it. Two friends can also read the first few characters to each other.

| Copy | Who could still change it |
|---|---|
| Our database only | We could |
| Each friend's browser, noted while it was locked | Nobody but that friend |
| The group chat, pasted by a friend | Nobody, once people have seen it |
| Google Calendar event (Composio) | The calendar's owner. Google keeps the times |
| Public issue on Git Cafe (release 3) | We could edit it, and the edit would show if their history shows edits. Not checked |

## The check page

Everything runs in the visitor's browser, and each step says whether it holds. The steps are in `shared/check.ts`, which `npm run check` also uses without any page of ours.

1. Check the beacon: `e(S, g2) = e(Q, P)`.
2. Check the round: `openingRound(opensAt)` gives the envelope's round.
3. Open each seal.
4. Hash each opened call and compare it with its fingerprint.
5. Check that the envelope and seat inside match the row it came from.
6. Work out the root again from the terms, names and rows, and compare it with the one this browser noted.
7. "Change one letter" edits the question in memory and runs the steps again. The root no longer matches.

**To make it stronger:** the page uses the same library that made the seals. Do steps 1 and 3 a second time with the [second opener](01-SEALING.md#a-second-opener-from-the-paper), and show "Two separate programs agree".

## The voice note (release 2)

The recording is locked with AES-GCM under a fresh random 32-byte key, and that key goes inside the sealed call. Two rules:

- **Put the locked file's fingerprint inside too.** After opening, everyone knows the key, so whoever holds the storage could lock a different recording with it. Store `audioKey` as `<key>.<SHA-256 of the locked file>`. The format doesn't change, and it still fits.
- **Use each key once.** A second recording means a new key and a new 12-byte starting value.

The length of the locked file shows how long somebody spoke. Cap recordings at 20 seconds and pad them all to one size if you want to hide that.

## What fingerprints don't show

- That we didn't drop a call **before** closing. The friend can check that their own fingerprint is in the list. The app doesn't yet do that for them, and it should: the browser already keeps their fingerprint.
- Who typed the call. They show which seat link was used.
- That the web page itself is honest.
