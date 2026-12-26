import { convexTest } from "convex-test";
import { expect, test, vi, beforeEach, afterEach } from "vitest";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";
import { fingerprint, sealCall, openCall, envelopeRoot, openingRound } from "../shared/seal";
import { terms } from "../convex/envelopes";
const modules = import.meta.glob("../convex/**/*.ts");
const beacon = { round: 35142070, randomness: "0ad18551c9c25f75a57dbbec9bd979382a5ed322dbb806aabf226058703e50b8", signature: "8af3af3727902baaf9fc2b363171e59d3232f3aa3ba9861c5c2b2f77083b69592ef6fab0101253928aec95e6582109fc" };
const OPENS = 1692803367000 + (beacon.round - 1) * 3000;
beforeEach(() => { vi.useFakeTimers({ now: OPENS - 60_000, toFake: ["Date", "setTimeout", "clearTimeout"] }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
async function room() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const roomId = await ctx.db.insert("rooms", { name: "Flat 4", isSample: false });
    const other = await ctx.db.insert("rooms", { name: "Other", isSample: false });
    const seats = [];
    for (const n of ["asha", "ben", "chi"]) seats.push(await ctx.db.insert("seats", { roomId, name: n, tokenHash: fingerprint("t-" + n) }));
    await ctx.db.insert("seats", { roomId: other, name: "eve", tokenHash: fingerprint("t-eve") });
    return { roomId, seats };
  });
  const id = await t.mutation(api.envelopes.create, { token: "t-asha", roomId: ids.roomId, question: "Will it rain?", kind: "yesno",
    rule: { how: "web", source: "https://example.com", wording: "Yes if it rained.", settleAt: OPENS }, sealBy: OPENS - 20_000, opensAt: OPENS });
  return { t, id, ...ids };
}
const call = (id: string, seatId: string, answer: string, confidence: number) => ({ v: 1 as const, envelopeId: id, seatId, answer, confidence, because: "just watch", nonce: "cd".repeat(32) });
test("seal, lock, open from the public beacon, settle, score", async () => {
  const { t, id, seats } = await room();
  const answers = [["yes", 90], ["no", 80], ["no", 60]] as const;
  const names = ["asha", "ben", "chi"];
  for (let i = 0; i < 3; i++) {
    const s = await sealCall(call(id, seats[i], answers[i][0], answers[i][1]), openingRound(OPENS));
    await t.mutation(api.envelopes.seal, { token: "t-" + names[i], id, ...s });
  }
  // nobody can fetch ciphertext while sealing is open, and another room can't look at all
  const before = await t.query(api.envelopes.view, { token: "t-ben", id });
  expect(before!.seals.every((s) => s.sealed === null)).toBe(true);
  await expect(t.query(api.envelopes.view, { token: "t-eve", id })).rejects.toThrow(/no seat/);
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => { calls.push(u); if (calls.length === 1) return new Response("late", { status: 425 }); return new Response(JSON.stringify(beacon)); });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const v = (await t.query(api.envelopes.view, { token: "t-ben", id }))!;
  expect(v.envelope.stage).toBe("open");
  expect(calls.length).toBeGreaterThanOrEqual(2); // a late relay, then the next one
  expect(v.envelope.root).toBe(envelopeRoot(terms(v.envelope), v.seals)); // any browser can repeat this
  for (const s of v.seals) expect((await openCall(s.sealed!, s.commitment, v.envelope.beacon!)).seatId).toBe(s.seatId);
  await expect(t.mutation(api.envelopes.seal, { token: "t-ben", id, sealed: "x".repeat(3500), commitment: "a".repeat(64) })).rejects.toThrow(/closed/);
  await t.run(async (ctx) => { await ctx.db.insert("readings", { envelopeId: id, reader: "firecrawl", value: "yes", quote: "It rained" }); });
  expect(await t.mutation(internal.settling.settle, { id })).toMatch(/second reading/);
  await t.run(async (ctx) => { await ctx.db.insert("readings", { envelopeId: id, reader: "anchor", value: "Yes", quote: "It rained" }); });
  expect(await t.mutation(internal.settling.settle, { id })).toBe("settled");
  const done = await t.run((ctx) => ctx.db.query("calls").collect());
  expect(done.map((c) => [c.answer, c.points, c.toldYouSo])).toEqual([["yes", 99, true], ["no", 36, false], ["no", 64, false]]);
});
test("a copied seal and a garbage seal are marked, not scored", async () => {
  const { t, id, seats } = await room();
  const s = await sealCall(call(id, seats[0], "yes", 90), beacon.round);
  await t.mutation(api.envelopes.seal, { token: "t-asha", id, ...s });
  await t.mutation(api.envelopes.seal, { token: "t-ben", id, ...s }); // ben copies asha's ciphertext
  await t.mutation(api.envelopes.seal, { token: "t-chi", id, sealed: "x".repeat(3500), commitment: "a".repeat(64) });
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(beacon)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const rows = await t.run((ctx) => ctx.db.query("calls").collect());
  expect(rows.map((c) => c.ok)).toEqual([true, false, false]);
});
test("a false beacon opens nothing", async () => {
  const { t, id } = await room();
  let n = 0;
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(++n <= 3 ? { ...beacon, signature: "8b" + beacon.signature.slice(2) } : beacon)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(n).toBeGreaterThanOrEqual(4); // three relays lied, a later try opened it
  expect((await t.query(api.envelopes.view, { token: "t-ben", id }))!.envelope.stage).toBe("open");
});
