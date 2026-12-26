import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { fetchBeacon } from "drand-client";
import { heldBeacon, openCall, QUICKNET, type Beacon } from "../shared/seal";

const RELAYS = ["https://api.drand.sh", "https://api2.drand.sh", "https://api3.drand.sh"];
const RETRY_MS = 3_000;

/** Runs at opensAt. Scheduled mutations run exactly once; the action may fail, so this checks back. */
export const start = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.beacon || (env.stage !== "locked" && env.stage !== "sealing")) return null;
    await ctx.scheduler.runAfter(0, internal.opening.getBeacon, { id, round: env.round });
    await ctx.scheduler.runAfter(RETRY_MS, internal.opening.start, { id });
    return null;
  },
});

export const getBeacon = internalAction({
  args: { id: v.id("envelopes"), round: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, round }) => {
    for (const relay of RELAYS) {
      try {
        const res = await fetch(`${relay}/${QUICKNET.hash}/public/${round}`, { signal: AbortSignal.timeout(4_000) });
        if (!res.ok) continue;
        const beacon = (await res.json()) as Beacon;
        await fetchBeacon(heldBeacon(beacon), round); // checks the signature against the pinned key
        await ctx.runMutation(internal.opening.open, { id, beacon: { round, randomness: beacon.randomness, signature: beacon.signature } });
        return null;
      } catch { /* try the next relay; start() comes back in 3 s */ }
    }
    return null;
  },
});

/** One transaction: every subscribed screen gets the beacon in the same update. */
export const open = internalMutation({
  args: { id: v.id("envelopes"), beacon: v.object({ round: v.number(), randomness: v.string(), signature: v.string() }) },
  returns: v.null(),
  handler: async (ctx, { id, beacon }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.beacon || env.stage !== "locked" || beacon.round !== env.round) return null;
    await ctx.db.patch("envelopes", id, { stage: "open", beacon, openedAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.opening.readCalls, { id });
    return null;
  },
});

export const sealsToRead = internalQuery({
  args: { id: v.id("envelopes") },
  handler: async (ctx, { id }) => ({
    env: await ctx.db.get("envelopes", id),
    seals: await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200),
  }),
});

/** The server opens its own copy so it can score. Browsers do the same and don't rely on this. */
export const readCalls = internalAction({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const { env, seals } = await ctx.runQuery(internal.opening.sealsToRead, { id });
    if (!env?.beacon) return null;
    const calls = [];
    for (const s of seals) {
      try {
        const c = await openCall(s.sealed, s.commitment, env.beacon);
        const mine = c.envelopeId === id && c.seatId === s.seatId; // a copied seal is not a call
        const sane = c.confidence >= 50 && c.confidence <= 100 && c.answer.length <= 200;
        calls.push(mine && sane
          ? { seatId: s.seatId, ok: true, answer: c.answer, confidence: c.confidence, because: c.because }
          : { seatId: s.seatId, ok: false });
      } catch { calls.push({ seatId: s.seatId, ok: false }); }
    }
    await ctx.runMutation(internal.opening.saveCalls, { id, calls });
    return null;
  },
});

export const saveCalls = internalMutation({
  args: { id: v.id("envelopes"), calls: v.array(v.object({ seatId: v.id("seats"), ok: v.boolean(),
    answer: v.optional(v.string()), confidence: v.optional(v.number()), because: v.optional(v.string()) })) },
  returns: v.null(),
  handler: async (ctx, { id, calls }) => {
    const done = await ctx.db.query("calls").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).first();
    if (done) return null;
    for (const c of calls) await ctx.db.insert("calls", { envelopeId: id, ...c });
    return null;
  },
});
