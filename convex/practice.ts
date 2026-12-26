import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, mutation, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { MARBLES } from "../shared/race";
import { sealCall } from "../shared/seal";
import { book, keepSeal } from "./envelopes";
import { limits, openRoom, seatFor, seatsIn } from "./people";

const SEAL_MS = 30_000, OPEN_MS = 38_000;
const HOUSE = ["The Coin", "The Dice", "The 8 Ball"];

async function bookRace(ctx: MutationCtx, roomId: Id<"rooms">, seatId: Id<"seats">) {
  const now = Date.now();
  const id = await book(ctx, roomId, seatId, {
    question: "Six marbles race. Which one wins?", kind: "choice", options: MARBLES, sealBy: now + SEAL_MS, opensAt: now + OPEN_MS,
    rule: { how: "run", source: "runners/race.py", settleAt: now + OPEN_MS,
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
  args: { code: v.string(), name: v.string(), token: v.string() },
  returns: v.id("envelopes"),
  handler: async (ctx, a) => {
    await limits.limit(ctx, "practice", { throws: true });
    const { roomId, seatId } = await openRoom(ctx, { ...a, roomName: "Practice table" });
    await seatHouse(ctx, roomId);
    return await bookRace(ctx, roomId, seatId);
  },
});

export const again = mutation({
  args: { token: v.string(), roomId: v.id("rooms") },
  returns: v.id("envelopes"),
  handler: async (ctx, { token, roomId }) => {
    const seat = await seatFor(ctx, token, roomId);
    await limits.limit(ctx, "practice", { throws: true });
    return await bookRace(ctx, roomId, seat._id);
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
