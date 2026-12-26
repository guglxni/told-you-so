import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { cleanAnswer, decide, score, tidy } from "../shared/settle";
import { seatFor, seatsIn } from "./people";
import { reader } from "./schema";

/**
 * Who decides: the friends who sealed, as fixed at closing. If none of them did, the friends who were seated by then.
 * Late joiners never count, and house seats never vote.
 */
function voters(seats: Doc<"seats">[], env: Doc<"envelopes">) {
  const friends = seats.filter((s) => !s.house && s._creationTime <= env.sealBy);
  const sealed = friends.filter((s) => env.sealedNames?.some((x) => x.seatId === s._id));
  return new Set((sealed.length ? sealed : friends).map((s) => s._id));
}

/**
 * The only place that sets an answer. Readers and models propose; this decides.
 * It runs again when a vote or a reading lands, so more than half of them can still overrule the readers.
 */
async function decideNow(ctx: MutationCtx, id: Id<"envelopes">): Promise<string> {
  const env = await ctx.db.get("envelopes", id);
  if (!env?.callsRead || Date.now() < env.rule.settleAt) return "not_ready";
  const readings = await ctx.db.query("readings").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(20);
  const say = voters(await seatsIn(ctx, env.roomId), env);
  const votes = (await ctx.db.query("votes").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200)).filter((x) => say.has(x.seatId));
  const result = decide({ kind: env.kind, how: env.rule.how, readings, votes: votes.map((x) => x.answer), voters: say.size });
  if (result.state === "waiting") {
    if (env.stage === "open" && env.why !== result.why) await ctx.db.patch("envelopes", id, { why: result.why });
    return result.why;
  }
  const calls = await ctx.db.query("calls").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(200);
  if (result.state === "no_call") {
    for (const c of calls) await ctx.db.patch("calls", c._id, { points: undefined, toldYouSo: undefined });
    await ctx.db.patch("envelopes", id, { stage: "no_call", answer: undefined, why: result.why });
    return result.why;
  }
  const marked = score(env.kind, result.answer, calls, env.options?.length ?? 2);
  for (const c of calls) await ctx.db.patch("calls", c._id, marked.get(c.seatId) ?? {});
  const answer = env.options?.find((o) => tidy(o) === result.answer) ?? result.answer; // as it was written
  await ctx.db.patch("envelopes", id, { stage: "settled", answer, why: result.why });
  return "settled";
}

export const settle = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.string(),
  handler: async (ctx, { id }) => await decideNow(ctx, id),
});

/** One vote a seat, changeable. It counts only once more than half of those who sealed agree. */
export const vote = mutation({
  args: { token: v.string(), id: v.id("envelopes"), answer: v.string() },
  returns: v.string(),
  handler: async (ctx, { token, id, answer: raw }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env) throw new Error("No such envelope.");
    const seat = await seatFor(ctx, token, env.roomId);
    if (!env.callsRead) throw new Error("Wait until it opens.");
    if (Date.now() < env.rule.settleAt) throw new Error("It is too early to settle this one.");
    if (!voters(await seatsIn(ctx, env.roomId), env).has(seat._id)) throw new Error("Only friends who sealed a call can settle this one.");
    const answer = raw === "cant_tell" ? raw : cleanAnswer(env, raw);
    if (!answer) throw new Error("That is not an answer to this question.");
    const old = await ctx.db.query("votes").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id).eq("seatId", seat._id)).unique();
    if (old) await ctx.db.patch("votes", old._id, { answer });
    else await ctx.db.insert("votes", { envelopeId: id, seatId: seat._id, answer });
    return await decideNow(ctx, id);
  },
});

/** Evidence is added and never edited. A reading with a problem is kept, shown and not counted. */
export const addReading = internalMutation({
  args: { id: v.id("envelopes"), reader, value: v.optional(v.string()), fact: v.optional(v.string()), quote: v.optional(v.string()),
    output: v.optional(v.string()), pictureId: v.optional(v.id("_storage")), problem: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { id, ...reading }) => {
    await ctx.db.insert("readings", { envelopeId: id, ...reading });
    await ctx.scheduler.runAfter(0, internal.settling.settle, { id });
    return null;
  },
});
