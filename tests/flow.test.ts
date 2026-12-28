import { convexTest } from "convex-test";
import { expect, test, vi, beforeEach, afterEach } from "vitest";
import rateLimiter from "@convex-dev/rate-limiter/test";
import presence from "@convex-dev/presence/test";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";
import { fingerprint, sealCall, openCall, envelopeRoot, openingRound } from "../shared/seal";
import { terms } from "../convex/envelopes";
import { fits } from "../shared/settle";
import { inspect } from "../shared/check";
import { runRace } from "../shared/race";
const modules = import.meta.glob("../convex/**/*.{ts,js}");
const beacon = { round: 35142070, randomness: "0ad18551c9c25f75a57dbbec9bd979382a5ed322dbb806aabf226058703e50b8", signature: "8af3af3727902baaf9fc2b363171e59d3232f3aa3ba9861c5c2b2f77083b69592ef6fab0101253928aec95e6582109fc" };
const OPENS = 1692803367000 + (beacon.round - 1) * 3000;
beforeEach(() => { vi.stubEnv("FIRECRAWL_API_KEY", "off"); vi.stubEnv("INSTABOX_API_KEY", "off"); vi.stubEnv("WORKOS_CLIENT_ID", "off"); vi.useFakeTimers({ now: OPENS - 60_000, toFake: ["Date", "setTimeout", "clearTimeout"] }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
function fresh() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  presence.register(t);
  return t;
}
async function room(how: "web" | "friends" = "web") {
  const t = fresh();
  const ids = await t.run(async (ctx) => {
    const roomId = await ctx.db.insert("rooms", { name: "Flat 4", code: "flat00000004", isSample: false });
    const other = await ctx.db.insert("rooms", { name: "Other", code: "other0000000", isSample: false });
    const seats = [];
    for (const n of ["asha", "ben", "chi"]) seats.push(await ctx.db.insert("seats", { roomId, name: n, tokenHash: fingerprint("t-" + n) }));
    await ctx.db.insert("seats", { roomId: other, name: "eve", tokenHash: fingerprint("t-eve") });
    return { roomId, seats };
  });
  const id = await t.mutation(api.envelopes.create, { token: "t-asha", roomId: ids.roomId, question: "Will it rain?", kind: "yesno",
    rule: { how, source: "https://example.com", wording: "Yes if it rained.", settleAt: OPENS }, sealBy: OPENS - 20_000, opensAt: OPENS });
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
  const before = await t.query(api.looking.view, { token: "t-ben", id });
  expect(before!.seals.every((s) => s.sealed === null)).toBe(true);
  await expect(t.query(api.looking.view, { token: "t-eve", id })).rejects.toThrow(/no seat/);
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => { calls.push(u); if (calls.length === 1) return new Response("late", { status: 425 }); return new Response(JSON.stringify(beacon)); });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const v = (await t.query(api.looking.view, { token: "t-ben", id }))!;
  expect(v.envelope.stage).toBe("open");
  expect(calls.length).toBeGreaterThanOrEqual(2); // a late relay, then the next one
  const named = v.seals.map((x) => ({ ...x, name: v.envelope.sealedNames!.find((n) => n.seatId === x.seatId)!.name }));
  expect(v.envelope.root).toBe(envelopeRoot(terms(v.envelope), named)); // any browser can repeat this
  for (const s of v.seals) expect((await openCall(s.sealed!, s.commitment, v.envelope.beacon!)).seatId).toBe(s.seatId);
  await expect(t.mutation(api.envelopes.seal, { token: "t-ben", id, sealed: "x".repeat(3500), commitment: "a".repeat(64) })).rejects.toThrow(/closed/);
  await t.run(async (ctx) => { await ctx.db.insert("readings", { envelopeId: id, reader: "firecrawl", value: "yes", quote: "It rained" }); });
  expect(await t.mutation(internal.settling.settle, { id })).toMatch(/second reading/);
  await t.run(async (ctx) => { await ctx.db.insert("readings", { envelopeId: id, reader: "daytona", value: "Yes", quote: "It rained" }); });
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
  expect((await t.query(api.looking.view, { token: "t-ben", id }))!.envelope.stage).toBe("open");
});

const openIt = async (t: ReturnType<typeof fresh>) => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(beacon)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
};
test("the room settles it, can change its mind, and a late joiner can't vote", async () => {
  const { t, id, seats } = await room("friends");
  await t.mutation(api.envelopes.seal, { token: "t-asha", id, ...(await sealCall(call(id, seats[0], "yes", 90), beacon.round)) });
  await t.mutation(api.envelopes.seal, { token: "t-ben", id, ...(await sealCall(call(id, seats[1], "no", 80), beacon.round)) });
  await t.mutation(api.envelopes.seal, { token: "t-chi", id, ...(await sealCall(call(id, seats[2], "no", 60), beacon.round)) });
  await expect(t.mutation(api.settling.vote, { token: "t-asha", id, answer: "yes" })).rejects.toThrow(/opens/);
  await openIt(t);
  await t.mutation(api.people.join, { code: "flat00000004", name: "Dev", token: "t-dev".padEnd(32, "x") });
  await expect(t.mutation(api.settling.vote, { token: "t-dev".padEnd(32, "x"), id, answer: "yes" })).rejects.toThrow(/who sealed/);
  await expect(t.mutation(api.settling.vote, { token: "t-eve", id, answer: "yes" })).rejects.toThrow(/no seat/);
  await expect(t.mutation(api.settling.vote, { token: "t-asha", id, answer: "maybe" })).rejects.toThrow(/not an answer/);
  expect(await t.mutation(api.settling.vote, { token: "t-asha", id, answer: "yes" })).toMatch(/more than half/);
  expect(await t.mutation(api.settling.vote, { token: "t-ben", id, answer: "Yes" })).toBe("settled");
  const points = async () => (await t.query(api.people.room, { code: "flat00000004", token: "t-asha" }))!.seats.map((s) => s.points);
  expect(await points()).toEqual([99, 36, 64, 0]);
  // two of three change to no: the answer and every score follow
  await t.mutation(api.settling.vote, { token: "t-chi", id, answer: "no" });
  expect(await t.mutation(api.settling.vote, { token: "t-asha", id, answer: "no" })).toBe("settled");
  expect(await points()).toEqual([19, 96, 84, 0]);
  await t.mutation(api.settling.vote, { token: "t-chi", id, answer: "cant_tell" });
  await t.mutation(api.settling.vote, { token: "t-ben", id, answer: "cant_tell" });
  expect((await t.query(api.looking.view, { token: "t-ben", id }))!.envelope).toMatchObject({ stage: "no_call" });
  expect(await points()).toEqual([0, 0, 0, 0]);
});
test("an answer to some other question is not a call", async () => {
  const { t, id, seats } = await room();
  await t.mutation(api.envelopes.seal, { token: "t-asha", id, ...(await sealCall(call(id, seats[0], "purple", 90), beacon.round)) });
  await openIt(t);
  expect((await t.run((ctx) => ctx.db.query("calls").collect())).map((c) => c.ok)).toEqual([false]);
});
test("the practice race: house seals, one reader, then the only friend confirms", async () => {
  const t = fresh();
  vi.setSystemTime(OPENS - 38_000);
  const token = "t-judge".padEnd(32, "x");
  const id = await t.mutation(api.practice.begin, { code: "practice0001", name: "Judge", token });
  await t.action(internal.practice.houseSeals, { id }); // the fake clock would jump past the scheduled one
  await openIt(t);
  const v = (await t.query(api.looking.view, { token, id }))!;
  expect(v.seals).toHaveLength(3); // the house. The judge did not seal
  expect(v.calls.every((c) => c.ok)).toBe(true);
  expect(v.envelope).toMatchObject({ stage: "open", round: beacon.round, why: expect.stringMatching(/second reading/) });
  const { winner } = runRace(beacon.signature);
  expect(v.readings).toMatchObject([{ reader: "convex", value: winner }]);
  expect(await t.mutation(api.settling.vote, { token, id, answer: winner })).toBe("settled");
  expect((await t.query(api.looking.view, { token, id }))!.envelope.answer).toBe(winner);
});
test("nobody can ask for a program to be run, or for a page that is not https", async () => {
  const { t, roomId } = await room();
  const ask = (rule: { how: "run" | "web"; source: string }) => t.mutation(api.envelopes.create, { token: "t-asha", roomId, question: "Which one?", kind: "yesno",
    rule: { ...rule, wording: "As printed.", settleAt: OPENS }, sealBy: OPENS - 20_000, opensAt: OPENS });
  await expect(ask({ how: "run", source: "rm -rf /" })).rejects.toThrow(/practice race/);
  await expect(ask({ how: "web", source: "http://localhost/x" })).rejects.toThrow(/https/);
});
test("the proof appears only after opening, covers the names, and checks out", async () => {
  const { t, id, seats } = await room();
  await t.mutation(api.envelopes.seal, { token: "t-asha", id, ...(await sealCall(call(id, seats[0], "yes", 90), beacon.round)) });
  expect(await t.query(api.looking.proof, { id })).toBeNull();
  expect(await t.query(api.looking.proof, { id: "nonsense" })).toBeNull();
  await openIt(t);
  const p = (await t.query(api.looking.proof, { id }))!;
  expect(envelopeRoot(p.terms, p.seals)).toBe(p.root);
  expect(envelopeRoot([p.terms[0], "Will it rain!", ...p.terms.slice(2)], p.seals)).not.toBe(p.root);
  expect(envelopeRoot(p.terms, [{ ...p.seals[0], name: "ben" }])).not.toBe(p.root); // nobody can hand Asha's call to Ben
  expect((await inspect(p)).map((r) => r.ok)).toEqual([true, true, true, true]);
  const bent = { ...p, seals: [{ ...p.seals[0], commitment: p.seals[0].commitment.replace(/^./, (c) => (c === "0" ? "1" : "0")) }] };
  expect((await inspect(bent)).map((r) => r.ok)).toEqual([false, true, true, false]);
});

test("someone who had a seat but never sealed can't settle it for the others", async () => {
  const { t, id, seats } = await room("friends");
  await t.mutation(api.envelopes.seal, { token: "t-asha", id, ...(await sealCall(call(id, seats[0], "yes", 90), beacon.round)) });
  await openIt(t);
  await expect(t.mutation(api.settling.vote, { token: "t-ben", id, answer: "no" })).rejects.toThrow(/who sealed/);
  expect(await t.mutation(api.settling.vote, { token: "t-asha", id, answer: "yes" })).toBe("settled");
});
test("whoever starts a race picks how long everyone has to seal", async () => {
  const t = fresh(), token = "t-judge".padEnd(32, "x"), begin = (code: string, seconds?: number) => t.mutation(api.practice.begin, { code, name: "Judge", token: code + token, seconds });
  const now = OPENS - 900_000; vi.setSystemTime(now);
  const times = async (id: Awaited<ReturnType<typeof begin>>) => { const e = (await t.run((ctx) => ctx.db.get("envelopes", id)))!; return [e.sealBy - now, e.opensAt - e.sealBy]; };
  const [seal, gap] = await times(await begin("practice0003", 300));
  expect(seal / 1000).toBeCloseTo(300, 0); expect(gap).toBeGreaterThanOrEqual(8_000); expect(gap).toBeLessThanOrEqual(11_000);
  expect((await times(await begin("practice0004")))[0] / 1000).toBeCloseTo(30, 0);
  for (const bad of [5, 45.5, 4000]) await expect(begin("practice0005", bad)).rejects.toThrow(/30 seconds and an hour/);
});
test("an honest one-in-six guess at the race is a call, and a lower number is not", async () => {
  const t = fresh();
  vi.setSystemTime(OPENS - 38_000);
  const token = "t-judge".padEnd(32, "x");
  const id = await t.mutation(api.practice.begin, { code: "practice0002", name: "Judge", token });
  const v = (await t.query(api.looking.view, { token, id }))!;
  for (const [confidence, ok] of [[17, true], [16, false]] as const) {
    const c = { ...call(id, v.you!, "Fern", confidence) };
    expect(fits(c, { id, kind: "choice", options: v.envelope.options }, v.you!)).toBe(ok);
  }
});
test("a page that settles a question at opening is read after the key arrives, however late", async () => {
  const { t, id } = await room("web"); // settles at the moment it opens
  vi.stubGlobal("fetch", async () => new Response("late", { status: 425 }));
  const pages = () => t.run(async (ctx) => (await ctx.db.system.query("_scheduled_functions").collect()).filter((f) => f.name.includes("readPage")));
  await t.mutation(internal.envelopes.lock, { id });
  expect(await pages()).toHaveLength(0);
  vi.setSystemTime(OPENS + 45_000);
  await t.mutation(internal.opening.open, { id, beacon });
  const due = await pages();
  expect(due).toHaveLength(1);
  expect(due[0].scheduledTime).toBeGreaterThanOrEqual(OPENS + 45_000);
});

test("a signed-in friend keeps a seat and takes it to another device", async () => {
  const { t, roomId, seats } = await room("friends");
  const asha = t.withIdentity({ subject: "user_asha" }), eve = t.withIdentity({ subject: "user_eve" });
  expect(await t.query(api.people.me, {})).toBeNull();
  await expect(t.mutation(api.people.keep, { token: "t-asha", roomId })).rejects.toThrow(/Sign in first/);
  await expect(asha.mutation(api.people.keep, { token: "t-eve", roomId })).rejects.toThrow(/no seat/);
  await asha.mutation(api.people.keep, { token: "t-asha", roomId });
  await expect(eve.mutation(api.people.keep, { token: "t-asha", roomId })).rejects.toThrow(/Another account/);
  expect(await asha.query(api.people.me, {})).toMatchObject([{ name: "asha", room: "Flat 4", scored: 0 }]);
  expect(await eve.query(api.people.me, {})).toEqual([]);
  const fresh = "n".repeat(64);
  await expect(eve.mutation(api.people.moveSeat, { seatId: seats[0], token: fresh })).rejects.toThrow(/not kept/);
  await expect(t.mutation(api.people.moveSeat, { seatId: seats[1], token: fresh })).rejects.toThrow(/not kept/); // nobody signed in, a seat nobody kept
  await asha.mutation(api.people.moveSeat, { seatId: seats[0], token: fresh });
  expect((await t.query(api.people.room, { code: "flat00000004", token: fresh }))!.you).toBe(seats[0]);
  expect((await t.query(api.people.room, { code: "flat00000004", token: "t-asha" }))!.you).toBeNull();
});
test("a pass to speak needs a key, a seat and an open envelope, and never carries the call", async () => {
  const { t, id } = await room("friends");
  const sent: { url: string; body: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { sent.push({ url, body: String(init.body) }); return Response.json({ token: "pass" }); });
  await expect(t.action(api.people.listen, { token: "t-asha", id })).rejects.toThrow(/not set up/);
  vi.stubEnv("ASSEMBLYAI_API_KEY", "k-test");
  await expect(t.action(api.people.listen, { token: "t-eve", id })).rejects.toThrow(/no seat/);
  expect(sent).toEqual([]);
  expect(await t.action(api.people.listen, { token: "t-asha", id })).toBe("pass");
  expect(sent.map((s) => s.url)).toEqual(["https://token.assemblyai.com/v1/token"]);
  expect(sent[0].body).not.toContain("k-test");
  vi.setSystemTime(OPENS - 10_000);
  await expect(t.action(api.people.listen, { token: "t-asha", id })).rejects.toThrow(/closed/);
});
