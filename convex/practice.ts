import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, mutation, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { MARBLES } from "../shared/race";
import { sealCall } from "../shared/seal";
import { book, keepSeal } from "./envelopes";
import { limits, openRoom, seatFor, seatsIn } from "./people";

const LOCK_MS = 8_000; // from closing to opening
const sealMs = (seconds = 30) => {
  if (!Number.isInteger(seconds) || seconds < 30 || seconds > 3600) throw new Error("Pick between 30 seconds and an hour to seal.");
  return seconds * 1000;
};
const HOUSE = ["The Coin", "The Dice", "The 8 Ball"];

async function bookRace(ctx: MutationCtx, roomId: Id<"rooms">, seatId: Id<"seats">, seconds?: number) {
  const sealBy = Date.now() + sealMs(seconds), opensAt = sealBy + LOCK_MS;
  const id = await book(ctx, roomId, seatId, {
    question: "Six marbles race. Which one wins?", kind: "choice", options: MARBLES, sealBy, opensAt,
    rule: { how: "run", source: "runners/race.py", settleAt: opensAt,
      wording: "The winner that runners/race.py prints when the public key that opens this envelope is its seed." },
  });
  await ctx.scheduler.runAfter(0, internal.practice.houseSeals, { id });
  return id;
}

async function seatHouse(ctx: MutationCtx, roomId: Id<"rooms">) {
  // "house" is no SHA-256 hash, so no link can ever open these seats
  for (const name of HOUSE) await ctx.db.insert("seats", { roomId, name, tokenHash: `house:${roomId}:${name}`, house: true });
}

/** "Try it in a minute": a room, your seat, three house players and a race. */
export const begin = mutation({
  args: { code: v.string(), name: v.string(), token: v.string(), seconds: v.optional(v.number()) },
  returns: v.id("envelopes"),
  handler: async (ctx, { seconds, ...a }) => {
    await limits.limit(ctx, "practice", { throws: true });
    const { roomId, seatId } = await openRoom(ctx, { ...a, roomName: "Practice table" });
    await seatHouse(ctx, roomId);
    return await bookRace(ctx, roomId, seatId, seconds);
  },
});

export const again = mutation({
  args: { token: v.string(), roomId: v.id("rooms"), seconds: v.optional(v.number()) },
  returns: v.id("envelopes"),
  handler: async (ctx, { token, roomId, seconds }) => {
    const seat = await seatFor(ctx, token, roomId);
    await limits.limit(ctx, "practice", { throws: true });
    return await bookRace(ctx, roomId, seat._id, seconds);
  },
});

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
const roll = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

/** The house picks at random. These are the only calls the server makes itself. */
export const houseSeals = internalAction({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const table = await ctx.runQuery(internal.practice.houseAt, { id });
    for (const seatId of table?.seats ?? []) {
      const s = await sealCall({ v: 1, envelopeId: id, seatId, answer: MARBLES[roll(MARBLES.length)],
        confidence: 17, because: "Picked at random. One in six.", nonce: hex(32) }, table!.round);
      await ctx.runMutation(internal.practice.keepHouseSeal, { id, seatId, ...s });
    }
    return null;
  },
});

export const houseAt = internalQuery({
  args: { id: v.id("envelopes") },
  returns: v.union(v.null(), v.object({ round: v.number(), seats: v.array(v.id("seats")) })),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    return env && { round: env.round, seats: (await seatsIn(ctx, env.roomId)).filter((s) => s.house).map((s) => s._id) };
  },
});

export const keepHouseSeal = internalMutation({
  args: { id: v.id("envelopes"), seatId: v.id("seats"), sealed: v.string(), commitment: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, seatId, ...s }) => {
    const env = await ctx.db.get("envelopes", id);
    if (env?.stage === "sealing" && Date.now() < env.sealBy) await keepSeal(ctx, env, seatId, s);
    return null;
  },
});

/**
 * The sample room: made-up friends, real seals. Run it once after deploying:
 *     npx convex run --prod practice:fill
 * It goes through the same closing, drand key, opening and scoring as everyone else's envelopes.
 */
const FRIENDS = ["Noor", "Teo", "Wren", "Ilse"];
const ROUNDS: { question: string; kind: "yesno" | "number" | "choice"; unit?: string; options?: string[]; wording: string;
  calls: [string, number, string][]; votes?: string[]; opensIn: number; run?: boolean }[] = [
  { question: "Will Teo finish the city run in under two hours?", kind: "yesno", wording: "Yes if his official time starts with a 1.",
    calls: [["no", 85, "He trained for nine days."], ["yes", 95, "Watch me."], ["no", 70, "Love him, but no."], ["no", 60, "That hill at the end."]],
    votes: ["yes", "yes", "yes"], opensIn: 30_000 },
  { question: "How many people will come to Ilse's housewarming?", kind: "number", unit: "people", wording: "Everyone through the door before midnight, hosts included.",
    calls: [["24", 50, "Half of them won't reply."], ["40", 50, "She invited the whole choir."], ["31", 50, "Counted the group chat."], ["18", 50, "I only own eleven chairs."]],
    votes: ["33", "33", "33", "33"], opensIn: 30_000 },
  { question: "Six marbles race. Which one wins?", kind: "choice", options: MARBLES, run: true, opensIn: 30_000,
    wording: "The winner that runners/race.py prints when the public key that opens this envelope is its seed.",
    calls: [["Fern", 20, "Always green."], ["Coral", 30, "Good name."], ["Fern", 60, "Noor is right for once."], ["Dune", 17, "One in six. It is marbles."]],
    votes: [] },
  { question: "Will Wren still have the same phone in December 2027?", kind: "yesno", wording: "Yes if it is the same handset, repairs allowed.",
    calls: [["no", 90, "It has met the floor too often."], ["no", 75, "The screen is mostly tape."], ["yes", 65, "It's called loyalty."], ["yes", 55, "Out of spite."]],
    opensIn: -1 },
];

export const open = internalMutation({
  args: { code: v.string() },
  returns: v.array(v.object({ id: v.id("envelopes"), round: v.number(), seats: v.array(v.id("seats")) })),
  handler: async (ctx, { code }) => {
    const roomId = await ctx.db.insert("rooms", { name: "The sample table", code, isSample: true });
    const seats = [];
    for (const name of FRIENDS) seats.push(await ctx.db.insert("seats", { roomId, name, tokenHash: `sample:${code}:${name}` }));
    const now = Date.now(), made = [];
    for (const [n, r] of [...ROUNDS].reverse().entries()) {
      const opensAt = r.opensIn > 0 ? now + r.opensIn : Date.UTC(2027, 11, 1, 12);
      const id = await book(ctx, roomId, seats[n % 4], {
        question: r.question, kind: r.kind, options: r.options, unit: r.unit, sealBy: now + 22_000, opensAt,
        rule: { how: r.run ? "run" : "friends", source: r.run ? "runners/race.py" : undefined, wording: r.wording, settleAt: opensAt },
      });
      made.push({ id, round: (await ctx.db.get("envelopes", id))!.round, seats });
      if (r.votes) await ctx.scheduler.runAt(opensAt + 12_000, internal.practice.settle, { id, votes: r.votes });
    }
    return made.reverse();
  },
});

export const fill = internalAction({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const code = "sample" + Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("");
    const made = await ctx.runMutation(internal.practice.open, { code });
    for (const [i, e] of made.entries())
      for (const [j, [answer, confidence, because]] of ROUNDS[i].calls.entries()) {
        const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
        const s = await sealCall({ v: 1, envelopeId: e.id, seatId: e.seats[j], answer, confidence, because, nonce }, e.round);
        await ctx.runMutation(internal.practice.keep, { id: e.id, seatId: e.seats[j], ...s });
      }
    return `/r/${code} opens in about half a minute and settles soon after.`;
  },
});

export const keep = internalMutation({
  args: { id: v.id("envelopes"), seatId: v.id("seats"), sealed: v.string(), commitment: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, seatId, ...s }) => { await keepSeal(ctx, (await ctx.db.get("envelopes", id))!, seatId, s); return null; },
});

/** The made-up friends vote. A race with no agreeing machines is settled by them too. */
export const settle = internalMutation({
  args: { id: v.id("envelopes"), votes: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { id, votes }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env) return null;
    if (!env.callsRead) { await ctx.scheduler.runAfter(15_000, internal.practice.settle, { id, votes }); return null; }
    if (env.rule.how === "run") {
      if (env.stage !== "open") return null;
      const read = await ctx.db.query("readings").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(20);
      const winner = read.find((r) => r.value)?.value;
      if (!winner) return null;
      votes = [winner, winner, winner];
    }
    const seats = await ctx.db.query("seats").withIndex("by_room", (q) => q.eq("roomId", env.roomId)).take(20);
    for (const [i, answer] of votes.entries()) await ctx.db.insert("votes", { envelopeId: id, seatId: seats[i]._id, answer });
    await ctx.scheduler.runAfter(0, internal.settling.settle, { id });
    return null;
  },
});
