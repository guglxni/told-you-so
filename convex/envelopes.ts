import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { envelopeRoot, fingerprint, openingRound } from "../shared/seal";
import { rule } from "./schema";

const SEALED_LENGTH = { min: 3000, max: 4500 }; // one fixed size in practice, checked again on opening

export async function seatFor(ctx: QueryCtx | MutationCtx, token: string, roomId: Id<"rooms">) {
  const seat = await ctx.db.query("seats").withIndex("by_token", (q) => q.eq("tokenHash", fingerprint(token))).unique();
  if (!seat || seat.roomId !== roomId) throw new Error("This link has no seat in this room.");
  return seat;
}

export const create = mutation({
  args: {
    token: v.string(), roomId: v.id("rooms"), question: v.string(),
    kind: v.union(v.literal("yesno"), v.literal("number"), v.literal("choice")),
    options: v.optional(v.array(v.string())), unit: v.optional(v.string()),
    rule, sealBy: v.number(), opensAt: v.number(),
  },
  returns: v.id("envelopes"),
  handler: async (ctx, { token, ...a }) => {
    const seat = await seatFor(ctx, token, a.roomId);
    const now = Date.now();
    if (a.sealBy < now + 10_000 || a.opensAt < a.sealBy + 5_000) throw new Error("Leave time to seal before it opens.");
    if (a.rule.settleAt < a.opensAt) throw new Error("It can't settle before it opens.");
    const id = await ctx.db.insert("envelopes", {
      ...a, askedBy: seat._id, round: openingRound(a.opensAt), stage: "sealing",
    });
    await ctx.scheduler.runAt(a.sealBy, internal.envelopes.lock, { id });
    await ctx.scheduler.runAt(a.opensAt, internal.opening.start, { id });
    return id;
  },
});

export const seal = mutation({
  args: {
    token: v.string(), id: v.id("envelopes"), sealed: v.string(), commitment: v.string(),
    voiceId: v.optional(v.id("_storage")),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const env = await ctx.db.get("envelopes", a.id);
    if (!env) throw new Error("No such envelope.");
    const seat = await seatFor(ctx, a.token, env.roomId);
    if (env.stage !== "sealing" || Date.now() >= env.sealBy) throw new Error("Sealing has closed.");
    if (!/^[0-9a-f]{64}$/.test(a.commitment)) throw new Error("Bad commitment.");
    if (a.sealed.length < SEALED_LENGTH.min || a.sealed.length > SEALED_LENGTH.max) throw new Error("Bad seal.");
    const old = await ctx.db.query("seals")
      .withIndex("by_envelope_seat", (q) => q.eq("envelopeId", a.id).eq("seatId", seat._id)).unique();
    const row = { sealed: a.sealed, commitment: a.commitment, voiceId: a.voiceId };
    if (old) await ctx.db.patch("seals", old._id, { ...row, changes: old.changes + 1 });
    else await ctx.db.insert("seals", { ...row, envelopeId: a.id, seatId: seat._id, changes: 0 });
    return null;
  },
});

/** Everything that is fixed before the first seal. Any change to it changes the root. */
export const terms = (e: { question: string; kind: string; options?: string[]; unit?: string;
  rule: { how: string; source?: string; wording: string; settleAt: number }; opensAt: number; round: number }) =>
  [e.question, e.kind, e.options ?? null, e.unit ?? null, e.rule.how, e.rule.source ?? null,
   e.rule.wording, e.rule.settleAt, e.opensAt, e.round];

export const lock = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.stage !== "sealing") return null;
    const seals = await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    await ctx.db.patch("envelopes", id, { stage: "locked", root: envelopeRoot(terms(env), seals) });
    // await ctx.scheduler.runAfter(0, internal.witness.publish, { id });
    return null;
  },
});

/** What a room may see. Ciphertext goes out only once the envelope is locked. */
export const view = query({
  args: { token: v.string(), id: v.id("envelopes") },
  handler: async (ctx, { token, id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env) return null;
    const seat = await seatFor(ctx, token, env.roomId);
    const seals = await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    return {
      envelope: env,
      you: seat._id,
      seals: seals.map((s) => ({
        seatId: s.seatId, changes: s.changes, commitment: s.commitment,
        sealed: env.stage === "sealing" ? null : s.sealed,
      })),
    };
  },
});
