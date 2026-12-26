import { Buffer } from "buffer";
import { timelockEncrypt, timelockDecrypt, roundAt, roundTime, type ChainClient, type ChainInfo } from "tlock-js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { fingerprint } from "./hash";
export { fingerprint };

/** drand quicknet, pinned. A new round every 3 seconds. */
export const QUICKNET: ChainInfo = {
  hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  public_key:
    "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  period: 3,
  genesis_time: 1692803367,
  groupHash: "f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e",
  schemeID: "bls-unchained-g1-rfc9380",
  metadata: { beaconID: "quicknet" },
};

export type Beacon = { round: number; randomness: string; signature: string };
export type Call = {
  v: 1;
  envelopeId: string;
  seatId: string;
  answer: string;      // "yes", "42", or an option key
  confidence: number;  // whole percent, from lowestConfidence(k) to 100
  because: string;
  nonce: string;       // 32 random bytes, hex
  audioKey?: string;   // AES-GCM key for the sealed voice note
};

const PAD_TO = 2048; // every sealed call has the same size, so length says nothing

/** First round published at or after `opensAt`. */
export function openingRound(opensAt: number): number {
  const r = roundAt(opensAt, QUICKNET);
  return roundTime(QUICKNET, r) >= opensAt ? r : r + 1;
}

/** The second that round is published, in milliseconds. */
export const openingTime = (round: number) => roundTime(QUICKNET, round);

/** A client that answers only with one beacon we already hold. No network. */
export function heldBeacon(beacon?: Beacon): ChainClient {
  return {
    options: { disableBeaconVerification: false, noCache: true },
    latest: async () => { throw new Error("not used"); },
    get: async (round: number) => {
      if (!beacon || beacon.round !== round) throw new Error("This envelope is still sealed.");
      return beacon;
    },
    // tlock-js refuses to open when the phone's own clock is slow. The signature is the real proof that
    // the time has come, so give it a chain that began long ago.
    chain: () => ({ baseUrl: "", info: async () => ({ ...QUICKNET, genesis_time: 0 }) }),
  } as unknown as ChainClient;
}

export function encodeCall(call: Call): string {
  const { v, envelopeId, seatId, answer, confidence, because, nonce, audioKey } = call;
  const body = JSON.stringify([v, envelopeId, seatId, answer, confidence, because, nonce, audioKey ?? null]);
  const size = utf8ToBytes(body).length;
  if (size > PAD_TO) throw new Error("That call is too long to seal.");
  return body + " ".repeat(PAD_TO - size);
}

/** tlock-js looks for its random numbers on `window`, which workers and Convex don't have. Same source, other name. */
const lendCrypto = () => { (globalThis as { window?: unknown }).window ??= { crypto: globalThis.crypto }; };

export async function sealCall(call: Call, round: number) {
  lendCrypto();
  const plain = encodeCall(call);
  const sealed = await timelockEncrypt(round, Buffer.from(plain, "utf8"), heldBeacon());
  return { sealed, commitment: fingerprint(plain) };
}

export async function openCall(sealed: string, commitment: string, beacon: Beacon): Promise<Call> {
  const plain = (await timelockDecrypt(sealed, heldBeacon(beacon))).toString("utf8");
  if (fingerprint(plain) !== commitment) throw new Error("This call does not match its seal.");
  const [v, envelopeId, seatId, answer, confidence, because, nonce, audioKey] = JSON.parse(plain);
  return { v, envelopeId, seatId, answer, confidence, because, nonce, audioKey: audioKey ?? undefined };
}

/** One hash over the terms and every seal with its owner's name, in a fixed order. */
export function envelopeRoot(terms: unknown[], seals: { seatId: string; name: string; commitment: string }[]) {
  const rows = [...seals].sort((a, b) => (a.seatId < b.seatId ? -1 : 1)).map((s) => [s.seatId, s.name, s.commitment]);
  return fingerprint(JSON.stringify(["told-you-so/v1", terms, rows]));
}
