# Sealing and opening

Why nobody can open an envelope early, and why everybody can open it on time. Code: `shared/seal.ts`. Paper: [tlock, 2023](../PAPERS.md#1-the-sealing-scheme).

## In plain words

A group of independent servers called drand publishes a signature every 3 seconds, forever. Each signature is on a round number that is known in advance. The signature itself can't be known in advance, because no single server can make it.

The trick is that this signature also works as a **decryption key**. You can encrypt to "round 35,142,070" today, using only drand's public key. When drand signs that round, the signature opens it. Nobody has to hold a key for you, and nobody can forget to publish it.

## Symbols

| Symbol | Meaning | Size | In the code |
|---|---|---|---|
| `G1`, `G2` | Two groups of points on the curve BLS12-381 | 48 and 96 bytes a point | inside `tlock-js` |
| `GT` | The group a pairing lands in | 576 bytes | |
| `r` | Number of points in each group, a prime | 255 bits | |
| `g2` | A fixed starting point in `G2` | | |
| `e(A, B)` | The pairing: takes a point from each group, gives an element of `GT` | | |
| `s` | drand's secret key. Split between its servers, so no one has it whole | | nobody |
| `P = s·g2` | drand's public key | 96 bytes | `QUICKNET.public_key` |
| `R` | A round number | | `env.round` |
| `Q` | `H1(SHA-256(R as 8 bytes, big endian))`, a point in `G1` | 48 bytes | |
| `S = s·Q` | The signature drand publishes for round `R`. **This is the key** | 48 bytes | `beacon.signature` |
| `m` | The random file key that locks one call | 16 bytes | |
| `σ` | Fresh random bytes | 16 bytes | |
| `H1` to `H4` | Hash functions, all built from SHA-256 with different labels | | |
| `⊕` | Exclusive or, byte by byte | | |

The one property everything rests on:

```
e(a·A, b·B) = e(A, B)^(a·b)
```

A multiplier can move from one side of the pairing to the other.

## Checking a beacon

```
e(S, g2) = e(Q, P)
```

It holds for the real signature because `e(s·Q, g2) = e(Q, g2)^s = e(Q, s·g2)`. Anyone can check it with the public key, and that is why the app can take the beacon from any relay, or even from a player's browser.

A BLS signature has no random part, so each round has exactly one valid signature. drand can't choose between several to steer a result.

Code: `heldBeacon()` keeps `disableBeaconVerification: false`. Test: "beacon signature verifies, a fake does not".

## Sealing

The call is locked with an ordinary fast cipher under `m`. Then `m` is locked to round `R`:

```
σ  = 16 random bytes
k  = H3(σ, m)                      a number below r
U  = k·g2
V  = σ ⊕ H2( e(Q, P)^k )
W  = m ⊕ H4(σ)
```

`U`, `V` and `W` (96 + 16 + 16 = 128 bytes) travel with the locked call.

## Opening

With the signature `S`:

```
σ' = V ⊕ H2( e(S, U) )
m' = W ⊕ H4(σ')
accept only if  H3(σ', m')·g2 = U
```

**Why it works:** `e(S, U) = e(s·Q, k·g2) = e(Q, g2)^(s·k) = e(Q, P)^k`, the same value the sealer used.

**Why the last line matters:** it rebuilds `U` from what came out. If anybody changed a byte of `U`, `V` or `W`, it fails, so an altered seal is refused rather than opened to rubbish. This step is the Fujisaki-Okamoto method.

## Which round opens at 9 PM

quicknet's first round was at `G = 1692803367` (Unix seconds), with one every 3 seconds. For an opening time `t` in seconds:

```
R(t) = ceil( (t - G) / 3 ) + 1        published at  G + 3·(R - 1)
```

Rounding up means never early, and at most just under 3 seconds late. Code: `openingRound()`. Test: "opening round is never early".

| Opening time (India) | Round | Wait after the second |
|---|---|---|
| 28 Dec 2026, 1:29 PM | 35,213,792 | 0 s |
| 1 Jan 2027, 12:00 AM | 35,312,812 | 0 s |

`G` divides by 3 exactly, and so does every whole minute, so an opening time on a whole minute has no wait at all. For any other time, the app moves the opening to the round's own second and counts down to that.

## Why every seal has the same length

`encodeCall()` pads every call to 2,048 bytes. The rest is fixed by the age file format:

```
header       first line 22 + round line 83 + locked file key 174 + check line 48   =   327 bytes
body         16 random + 2,048 call + 16 authentication tag                        = 2,080 bytes
as text      ceil(2,407 / 3) × 4 = 3,212 letters, + 51 line ends, + 68 for BEGIN and END
                                                                                   = 3,331 characters
```

Measured: 3,331, for a short reason and for one of 500 letters. The length would grow by one step only when the round number reaches nine digits, in 2033.

A reason can hold about 1,890 English letters, or about 587 letters of Hindi when a voice note's key is inside too. The text box stops at 200, so nobody ever meets the limit.

## A worked beacon

Real values, so a test can use them. This is the beacon in `tests/`.

```
R                   35142070
R as 8 bytes        00000000021839b6
SHA-256 of that     eecaa50b3ac564054c639b0519614f14b228043c2545b717791d6e31a4ebe0c0
published           2026-12-25 20:12:54 UTC
S                   8af3af3727902baaf9fc2b363171e59d3232f3aa3ba9861c5c2b2f77083b6959
                    2ef6fab0101253928aec95e6582109fc
SHA-256(S)          0ad18551c9c25f75a57dbbec9bd979382a5ed322dbb806aabf226058703e50b8
```

The last line is the beacon's `randomness` field. It is only the hash of the signature, so it adds nothing new.

## What this rests on

| Assumption | If it fails |
|---|---|
| Fewer than the threshold of drand's servers work together | They could make future signatures and open seals early. The app can't detect it |
| drand keeps running until the opening time | The seal might never open. drand says this itself. Keep serious envelopes under a year or so |
| Two problems on BLS12-381 stay hard (the paper names them GDH and co-BDH) | Seals could be opened without the key. Estimates of the curve's strength sit around 115 to 120 bits ([papers](../PAPERS.md#13-how-strong-the-curve-is)) |
| SHA-256 behaves like a random function | The proof no longer applies |
| Nobody has a large quantum computer | It would break BLS12-381. Someone who saved the locked text could read it then, but calls are public after opening anyway |

**What the paper proves, and what it doesn't.** Theorem 1 shows the scheme is secure under the assumptions above. The version we read leaves the full proof for later. It says nothing about our app around it, and nobody has proved or audited our code. `tlock-js` was [audited by Kudelski in 2023](https://docs.drand.love/blog/2023/05/26/tlock-security-assessment). Version 0.9.0 came out after that audit.

## A second opener, from the paper

`tlock-js` has had no commit since March 2024. This is the same scheme on two maintained libraries. **Recommendation:** keep `tlock-js` for sealing and opening, and use this one on the "check it yourself" page. Then the page proves the result with separate code, which is worth much more than running the same library twice.

```bash
npm install age-encryption@0.4.0 @noble/curves@2.5.2 @noble/hashes@2.5.1
```

```ts
// src/lib/second-opener.ts
// The scheme of ePrint 2023/189 on age-encryption (file format) and @noble/curves (pairing).
import { bls12_381 as bls } from "@noble/curves/bls12-381.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { armor, Decrypter, type Stanza } from "age-encryption";

const { G1, G2 } = bls, Fp12 = bls.fields.Fp12, R = bls.fields.Fr.ORDER;
const DST = "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_";
const xor = (a: Uint8Array, b: Uint8Array) => a.map((x, i) => x ^ b[i]);

const roundId = (round: number) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(round));
  return sha256(b);
};
const H1 = (round: number) => G1.hashToCurve(roundId(round), { DST });
const H2 = (gt: Uint8Array) => sha256(concatBytes(utf8ToBytes("IBE-H2"), gt)).slice(0, 16);
const H4 = (sigma: Uint8Array) => sha256(concatBytes(utf8ToBytes("IBE-H4"), sigma)).slice(0, 16);
function H3(sigma: Uint8Array, msg: Uint8Array): bigint {
  const h = sha256(concatBytes(utf8ToBytes("IBE-H3"), sigma, msg));
  for (let i = 1; i < 65535; i++) {
    const d = sha256(concatBytes(new Uint8Array([i & 255, i >> 8]), h));
    d[0] >>= 1; // r has 255 bits
    const n = BigInt("0x" + bytesToHex(d));
    if (n < R) return n;
  }
  throw new Error("No scalar found.");
}
/** drand writes an element of GT with its highest coefficient first. */
function gtBytes(f: any): Uint8Array {
  const fp = (n: bigint) => hexToBytes(n.toString(16).padStart(96, "0"));
  const fp2 = (x: any) => [fp(x.c1), fp(x.c0)];
  const fp6 = (x: any) => [...fp2(x.c2), ...fp2(x.c1), ...fp2(x.c0)];
  return concatBytes(...fp6(f.c1), ...fp6(f.c0));
}

export function verifyBeacon(publicKey: string, round: number, signature: string): boolean {
  const sig = G1.Point.fromHex(signature);
  sig.assertValidity();
  return Fp12.eql(bls.pairing(sig, G2.Point.BASE), bls.pairing(H1(round) as any, G2.Point.fromHex(publicKey)));
}

class TimelockIdentity {
  constructor(private round: number, private signature: string) {}
  unwrapFileKey(stanzas: Stanza[]): Uint8Array | null {
    const s = stanzas.find((x) => x.args[0] === "tlock");
    if (!s || Number(s.args[1]) !== this.round) return null;
    const U = s.body.subarray(0, 96), V = s.body.subarray(96, 112), W = s.body.subarray(112, 128);
    const point = G2.Point.fromBytes(U);
    const sigma = xor(V, H2(gtBytes(bls.pairing(G1.Point.fromHex(this.signature), point))));
    const key = xor(W, H4(sigma));
    if (!G2.Point.BASE.multiply(H3(sigma, key)).equals(point)) throw new Error("This seal was altered.");
    return key;
  }
}

export async function secondOpen(sealed: string, round: number, signature: string): Promise<Uint8Array> {
  const d = new Decrypter();
  d.addIdentity(new TimelockIdentity(round, signature) as any);
  return d.decrypt(armor.decode(sealed));
}
```

**What was run, in both directions:** it opened seals made by `tlock-js` and got the same text and fingerprint. A matching sealer built the same way made seals that `tlock-js` opened, also 3,331 characters long. A changed letter and a false key were both refused. It also ran in Chromium. It has not been reviewed by anyone, so don't use it to seal.

## For the README

> Calls are locked in your browser to a future drand signature. The key does not exist until drand's servers publish it, so we can't read a call early, and neither can anyone who steals our database.
