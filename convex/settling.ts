import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { decide, score } from "../shared/settle";

/** The only place that sets an answer. Readers and models propose; this decides. */
export const settle = internalMutation({
  args: { id: v.id("envelopes") },
  returns: v.string(),
  handler: async (ctx, { id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env || env.stage !== "open" || Date.now() < env.rule.settleAt) return "not_ready";
    const readings = await ctx.db.query("readings").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(20);
    const votes = await ctx.db.query("votes").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    const seats = await ctx.db.query("seats").withIndex("by_room", (q) => q.eq("roomId", env.roomId)).take(200);
    const result = decide({ how: env.rule.how, readings, votes: votes.map((x) => x.answer), seats: seats.length });
    if (result.state === "waiting") return result.why;
    const calls = await ctx.db.query("calls").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(200);
    if (result.state === "no_call") {
      await ctx.db.patch("envelopes", id, { stage: "no_call" });
      return result.why;
    }
    const marked = score(env.kind, result.answer, calls);
    for (const c of calls) await ctx.db.patch("calls", c._id, marked.get(c.seatId) ?? {});
    await ctx.db.patch("envelopes", id, { stage: "settled", answer: result.answer });
    return "settled";
  },
});
