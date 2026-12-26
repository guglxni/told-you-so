import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, mutation } from "./_generated/server";
import { fetchBeacon } from "drand-client";
import { heldBeacon, openCall, QUICKNET, type Beacon } from "../shared/seal";
import { fits } from "../shared/settle";
import { keys } from "./keys";
import { seatFor } from "./people";
import schema, { beacon as beaconShape } from "./schema";

const RELAYS = ["https://api.drand.sh", "https://api2.drand.sh", "https://api3.drand.sh"];
const TRIES = 12, PAUSE_MS = 500; // a new key reaches the relays within about a second
const CHECK_BACK_MS = 15_000;

/** Runs at opensAt. Scheduled mutations run exactly once; the action may fail, so this checks back. */
export const start = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.beacon || (env.stage !== "locked" && env.stage !== "sealing")) return null;
    await ctx.scheduler.runAfter(0, internal.opening.getBeacon, { id, round: env.round });
    await ctx.scheduler.runAfter(CHECK_BACK_MS, internal.opening.start, { id });
    return null;
  },
});

export const getBeacon = internalAction({
  args: { id: v.id("envelopes"), round: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, round }) => {
    const relays = keys.relays ?? RELAYS;
    for (let n = 0; n < TRIES; n++) {
      const relay = relays[n % relays.length];
      try {
        const res = await fetch(`${relay}/${QUICKNET.hash}/public/${round}`, { signal: AbortSignal.timeout(4_000) });
        if (!res.ok) throw new Error("not yet");
        const { randomness, signature } = (await res.json()) as Beacon;
        const beacon = { round, randomness, signature };
        await fetchBeacon(heldBeacon(beacon), round); // checks the signature against the pinned public key
        await ctx.runMutation(internal.opening.open, { id, beacon });
        return null;
      } catch { await new Promise((r) => setTimeout(r, PAUSE_MS)); } // next relay; start() also comes back
    }
    return null;
  },
});

/** One transaction: every subscribed screen gets the key in the same update. */
export const open = internalMutation({
  args: { id: v.id("envelopes"), beacon: beaconShape },
  returns: v.null(),
  handler: async (ctx, { id, beacon }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.beacon || env.stage !== "locked" || beacon.round !== env.round) return null;
    await ctx.db.patch("envelopes", id, { stage: "open", beacon, openedAt: Date.now() });
    for (const wait of [0, 10_000, 40_000]) await ctx.scheduler.runAfter(wait, internal.opening.readCalls, { id }); // later ones only if needed
    if (env.rule.how === "run") await ctx.scheduler.runAfter(0, internal.machines.race, { id });
    // from here, not at closing: an envelope that opens late still gets its page read
    if (env.rule.how === "web") await ctx.scheduler.runAt(Math.max(Date.now(), env.rule.settleAt), internal.pages.readPage, { id, tries: 0 });
    return null;
  },
});

export const sealsToRead = internalQuery({
  args: { id: v.id("envelopes") },
  returns: v.object({
    env: v.union(v.null(), v.object({ ...schema.tables.envelopes.validator.fields, _id: v.id("envelopes"), _creationTime: v.number() })),
    seals: v.array(v.object({ ...schema.tables.seals.validator.fields, _id: v.id("seals"), _creationTime: v.number() })),
  }),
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
    if (!env?.beacon || env.callsRead) return null;
    const calls = [];
    for (const s of seals) {
      try {
        const c = await openCall(s.sealed, s.commitment, env.beacon);
        // a copied seal, or an answer to some other question, is not a call
        calls.push(fits(c, { id, kind: env.kind, options: env.options }, s.seatId)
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
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.callsRead) return null;
    for (const c of calls) await ctx.db.insert("calls", { envelopeId: id, ...c });
    await ctx.db.patch("envelopes", id, { callsRead: true });
    await ctx.scheduler.runAfter(0, internal.settling.settle, { id }); // a reading may already be in
    return null;
  },
});

/** A screen says when its flaps lifted, so the room can see how close together they were. */
export const saw = mutation({
  args: { token: v.string(), id: v.id("envelopes"), lateMs: v.number() },
  returns: v.null(),
  handler: async (ctx, { token, id, lateMs }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env?.openedAt || Date.now() - env.openedAt > 60_000 || !(lateMs > -5_000 && lateMs < 60_000)) return null;
    const seat = await seatFor(ctx, token, env.roomId);
    const old = await ctx.db.query("sightings").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id).eq("seatId", seat._id)).first();
    if (!old) await ctx.db.insert("sightings", { envelopeId: id, seatId: seat._id, lateMs: Math.round(lateMs) });
    return null;
  },
});
