import { expect, test } from "vitest";
import * as tl from "tlock-js";
import { sealCall, openCall, openingRound, QUICKNET, envelopeRoot, heldBeacon, type Call } from "../shared/seal";
import { fetchBeacon } from "drand-client";
// real quicknet beacon, read from api.drand.sh on 25 Dec 2026
const beacon = { round: 35142070, randomness: "0ad18551c9c25f75a57dbbec9bd979382a5ed322dbb806aabf226058703e50b8", signature: "8af3af3727902baaf9fc2b363171e59d3232f3aa3ba9861c5c2b2f77083b69592ef6fab0101253928aec95e6582109fc" };
const call: Call = { v: 1, envelopeId: "e1", seatId: "s1", answer: "yes", confidence: 80, because: "भाई, देख लेना 🚀", nonce: "ab".repeat(32) };
test("round trip with a real beacon", async () => {
  const s = await sealCall(call, beacon.round);
  expect(await openCall(s.sealed, s.commitment, beacon)).toEqual({ ...call, audioKey: undefined });
});
test("wrong round cannot open", async () => {
  const s = await sealCall(call, beacon.round + 1);
  await expect(openCall(s.sealed, s.commitment, beacon)).rejects.toThrow(/still sealed/);
  // a beacon that lies about its round
  await expect(openCall(s.sealed, s.commitment, { ...beacon, round: beacon.round + 1 })).rejects.toThrow();
});
test("changed ciphertext or commitment is caught", async () => {
  const s = await sealCall(call, beacon.round);
  await expect(openCall(s.sealed, "00".repeat(32), beacon)).rejects.toThrow(/does not match/);
  const i = 700; const bad = s.sealed.slice(0, i) + (s.sealed[i] === "A" ? "B" : "A") + s.sealed.slice(i + 1);
  await expect(openCall(bad, s.commitment, beacon)).rejects.toThrow();
});
test("size leaks nothing", async () => {
  const a = await sealCall({ ...call, because: "" }, beacon.round);
  const b = await sealCall({ ...call, because: "x".repeat(900) }, beacon.round);
  expect(a.sealed.length).toBe(b.sealed.length);
  console.log("sealed bytes", a.sealed.length);
});
test("beacon signature verifies, a fake does not", async () => {
  expect((await fetchBeacon(heldBeacon(beacon), beacon.round)).signature).toBe(beacon.signature);
  const fake = { ...beacon, round: beacon.round + 1 };
  await expect(fetchBeacon(heldBeacon(fake), fake.round)).rejects.toThrow();
  const sig = { ...beacon, signature: "8b" + beacon.signature.slice(2) };
  await expect(fetchBeacon(heldBeacon(sig), sig.round)).rejects.toThrow();
});
test("opening round is never early", () => {
  const t = 1692803367000 + (beacon.round - 1) * 3000;
  expect(openingRound(t)).toBe(beacon.round);
  expect(openingRound(t + 1)).toBe(beacon.round + 1);
  expect(tl.roundTime(QUICKNET, openingRound(t + 1))).toBeGreaterThanOrEqual(t + 1);
});
test("root is order independent and covers terms", () => {
  const a = [{ seatId: "b", name: "Ben", commitment: "2" }, { seatId: "a", name: "Asha", commitment: "1" }];
  expect(envelopeRoot(["q"], a)).toBe(envelopeRoot(["q"], [...a].reverse()));
  expect(envelopeRoot(["q"], a)).not.toBe(envelopeRoot(["q2"], a));
  expect(envelopeRoot(["q"], a)).not.toBe(envelopeRoot(["q"], [{ ...a[0], name: "Asha" }, { ...a[1], name: "Ben" }])); // names can't be swapped
});
test("speed", async () => {
  const t0 = performance.now(); const s = await sealCall(call, beacon.round); const t1 = performance.now();
  await openCall(s.sealed, s.commitment, beacon); console.log("seal ms", Math.round(t1 - t0), "open ms", Math.round(performance.now() - t1));
});
test("a phone whose clock is slow still opens", async () => {
  const s = await sealCall(call, beacon.round);
  const now = Date.now;
  Date.now = () => 1692803367000 + (beacon.round - 1) * 3000 - 60_000;
  try { expect((await openCall(s.sealed, s.commitment, beacon)).answer).toBe("yes"); } finally { Date.now = now; }
});
