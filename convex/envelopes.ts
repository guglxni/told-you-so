import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { envelopeRoot, openingRound, openingTime } from "../shared/seal";
import { limits, line, seatFor, seatsIn } from "./people";
import { kind, rule } from "./schema";

const SEALED_LENGTH = { min: 3000, max: 4500 }; // one fixed size in practice, checked again on opening
const YEAR = 366 * 24 * 60 * 60 * 1000;

type Terms = Pick<Doc<"envelopes">, "question" | "kind" | "options" | "unit" | "rule" | "sealBy" | "opensAt">;

/** Fix the terms and book the closing and the opening. Nothing edits an envelope's terms after this. */
export async function book(ctx: MutationCtx, roomId: Id<"rooms">, askedBy: Id<"seats">, t: Terms) {
  const round = openingRound(t.opensAt);
  const opensAt = openingTime(round); // the key exists from this second on, at most 3 s later than asked
  const settleAt = Math.max(t.rule.settleAt, opensAt);
  const id = await ctx.db.insert("envelopes", { ...t, rule: { ...t.rule, settleAt }, opensAt, round, roomId, askedBy, stage: "sealing" });
  await ctx.scheduler.runAt(t.sealBy, internal.envelopes.lock, { id });
  await ctx.scheduler.runAt(opensAt, internal.opening.start, { id });
  return id;
}

export const create = mutation({
  args: {
    token: v.string(), roomId: v.id("rooms"), question: v.string(), kind,
    options: v.optional(v.array(v.string())), unit: v.optional(v.string()),
    rule, sealBy: v.number(), opensAt: v.number(),
  },
  returns: v.id("envelopes"),
  handler: async (ctx, { token, roomId, ...a }) => {
    const seat = await seatFor(ctx, token, roomId);
    await limits.limit(ctx, "ask", { key: roomId, throws: true });
    const now = Date.now();
    if (a.sealBy < now + 10_000 || a.opensAt < a.sealBy + 5_000) throw new Error("Leave time to seal before it opens.");
    if (a.rule.settleAt < a.opensAt) throw new Error("It can't settle before it opens.");
    if (a.rule.settleAt > now + 2 * YEAR) throw new Error("Pick a date within two years.");
    if (a.rule.how === "run") throw new Error("Only the practice race runs a program.");
    if (a.rule.how === "web" && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(a.rule.source ?? "")) throw new Error("Give the full https address of the page.");
    const options = a.kind === "choice" ? (a.options ?? []).map((o) => line(o, "each option", 60)) : undefined;
    if (options && (options.length < 2 || options.length > 8 || new Set(options.map((o) => o.toLowerCase())).size < options.length))
      throw new Error("Give 2 to 8 different options.");
    const { outcomes } = a.rule;
    if (outcomes && (a.kind !== "yesno" || a.rule.how !== "web" || JSON.stringify(outcomes).length > 1000)) throw new Error("Only a yes or no question read from a page can have words to look for.");
    return await book(ctx, roomId, seat._id, {
      ...a, options, question: line(a.question, "the question", 200),
      unit: a.kind === "number" && a.unit?.trim() ? line(a.unit, "the unit", 20) : undefined,
      rule: { ...a.rule, source: a.rule.how === "web" ? a.rule.source!.slice(0, 500) : undefined,
        wording: line(a.rule.wording, "how it settles", 400) },
    });
  },
});

export async function keepSeal(ctx: MutationCtx, env: Doc<"envelopes">, seatId: Id<"seats">, s: { sealed: string; commitment: string }) {
  if (env.stage !== "sealing" || Date.now() >= env.sealBy) throw new Error("Sealing has closed.");
  if (!/^[0-9a-f]{64}$/.test(s.commitment)) throw new Error("Bad fingerprint.");
  if (s.sealed.length < SEALED_LENGTH.min || s.sealed.length > SEALED_LENGTH.max) throw new Error("Bad seal.");
  const old = await ctx.db.query("seals")
    .withIndex("by_envelope_seat", (q) => q.eq("envelopeId", env._id).eq("seatId", seatId)).unique();
  if (old) await ctx.db.patch("seals", old._id, { ...s, changes: old.changes + 1 });
  else await ctx.db.insert("seals", { ...s, envelopeId: env._id, seatId, changes: 0 });
}

/** The server gets ciphertext and a fingerprint. The call itself is never an argument. */
export const seal = mutation({
  args: { token: v.string(), id: v.id("envelopes"), sealed: v.string(), commitment: v.string() },
  returns: v.null(),
  handler: async (ctx, { token, id, ...s }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env) throw new Error("No such envelope.");
    const seat = await seatFor(ctx, token, env.roomId);
    await limits.limit(ctx, "seal", { key: seat._id, throws: true });
    await keepSeal(ctx, env, seat._id, s);
    return null;
  },
});

/** Everything that is fixed before the first seal. Any change to it changes the root. */
export const terms = (e: Terms & { _id: string; round: number }) =>
  [e._id, e.question, e.kind, e.options ?? null, e.unit ?? null, e.rule.how, e.rule.source ?? null,
   e.rule.wording, e.rule.outcomes ?? null, e.rule.settleAt, e.sealBy, e.opensAt, e.round];

export const lock = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.stage !== "sealing") return null;
    const seals = await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    const names = new Map((await seatsIn(ctx, env.roomId)).map((s) => [s._id, s.name]));
    const rows = seals.map((s) => ({ seatId: s.seatId, name: names.get(s.seatId) ?? "", commitment: s.commitment }));
    await ctx.db.patch("envelopes", id, { stage: "locked", root: envelopeRoot(terms(env), rows),
      sealedNames: rows.map(({ seatId, name }) => ({ seatId, name })) });
    if (env.rule.how === "run") await ctx.scheduler.runAfter(0, internal.machines.warmUp, { id });
    return null;
  },
});
