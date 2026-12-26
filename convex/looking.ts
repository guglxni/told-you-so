import { v } from "convex/values";
import { internalQuery, query } from "./_generated/server";
import { keys } from "./keys";
import { terms } from "./envelopes";
import { seatFor, seatsIn } from "./people";
import schema, { beacon } from "./schema";

const sealRow = v.object({ seatId: v.id("seats"), changes: v.number(), commitment: v.string(), sealed: v.union(v.null(), v.string()) });

/** What a seat may see, live. Ciphertext goes out only once the envelope is locked. */
export const view = query({
  args: { token: v.optional(v.string()), id: v.string() },
  returns: v.union(v.null(), v.object({
    envelope: v.object({ ...schema.tables.envelopes.validator.fields, _id: v.id("envelopes"), _creationTime: v.number() }),
    you: v.union(v.null(), v.id("seats")),
    seats: v.array(v.object({ _id: v.id("seats"), name: v.string(), house: v.boolean() })),
    seals: v.array(sealRow),
    calls: v.array(v.object({ seatId: v.id("seats"), ok: v.boolean(), points: v.optional(v.number()), toldYouSo: v.optional(v.boolean()) })),
    readings: v.array(v.object({ ...schema.tables.readings.validator.fields, _id: v.id("readings"), _creationTime: v.number(),
      picture: v.union(v.null(), v.string()) })),
    votes: v.array(v.object({ seatId: v.id("seats"), answer: v.string() })),
    sightings: v.array(v.number()),
    machines: v.array(v.string()),
  })),
  handler: async (ctx, { token, id: raw }) => {
    const id = ctx.db.normalizeId("envelopes", raw);
    const env = id && (await ctx.db.get("envelopes", id));
    if (!id || !env) return null;
    const room = await ctx.db.get("rooms", env.roomId);
    const you = room?.isSample ? null : (await seatFor(ctx, token ?? "", env.roomId))._id;
    const seats = await seatsIn(ctx, env.roomId);
    const seals = await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    const calls = await ctx.db.query("calls").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(200);
    const readings = await ctx.db.query("readings").withIndex("by_envelope", (q) => q.eq("envelopeId", id)).take(20);
    const votes = await ctx.db.query("votes").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    const seen = await ctx.db.query("sightings").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    return {
      envelope: env, you,
      seats: seats.map((s) => ({ _id: s._id, name: s.name, house: !!s.house })),
      seals: seals.map((s) => ({ seatId: s.seatId, changes: s.changes, commitment: s.commitment,
        sealed: env.stage === "sealing" ? null : s.sealed })),
      calls: calls.map((c) => ({ seatId: c.seatId, ok: c.ok, points: c.points, toldYouSo: c.toldYouSo })),
      readings: await Promise.all(readings.map(async (r) => ({ ...r, picture: r.pictureId ? await ctx.storage.getUrl(r.pictureId) : null }))),
      votes: votes.map((x) => ({ seatId: x.seatId, answer: x.answer })),
      sightings: seen.map((s) => s.lateMs),
      machines: [keys.daytona && "daytona", keys.instabox && "instabox"].filter((m): m is string => !!m),
    };
  },
});

/** For the check page and anyone it is sent to. Works only after opening. The names are in it because the fingerprint covers them. */
export const proof = query({
  args: { id: v.string() },
  returns: v.union(v.null(), v.object({
    envelopeId: v.string(), terms: v.array(v.any()), root: v.string(), beacon,
    seals: v.array(v.object({ seatId: v.string(), name: v.string(), commitment: v.string(), sealed: v.string() })),
  })),
  handler: async (ctx, { id: raw }) => {
    const id = ctx.db.normalizeId("envelopes", raw);
    const env = id && (await ctx.db.get("envelopes", id));
    if (!id || !env?.beacon || !env.root) return null;
    const seals = await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", id)).take(200);
    const names = new Map(env.sealedNames?.map((x) => [x.seatId, x.name]));
    return { envelopeId: id, terms: terms(env), root: env.root, beacon: env.beacon,
      seals: seals.map(({ seatId, commitment, sealed }) => ({ seatId, name: names.get(seatId) ?? "", commitment, sealed })) };
  },
});

/** For our own actions: the whole row. */
export const envelope = internalQuery({
  args: { id: v.id("envelopes") },
  returns: v.union(v.null(), v.object({ ...schema.tables.envelopes.validator.fields, _id: v.id("envelopes"), _creationTime: v.number() })),
  handler: async (ctx, { id }) => await ctx.db.get("envelopes", id),
});
