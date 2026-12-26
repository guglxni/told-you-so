import { v } from "convex/values";
import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { keys } from "./keys";
import { fingerprint } from "../shared/seal";

/** Set to stay inside the partners' free plans for a few busy rooms. */
export const limits = new RateLimiter(components.rateLimiter, {
  newRoom: { kind: "token bucket", rate: 120, period: HOUR, capacity: 40 },
  practice: { kind: "token bucket", rate: 60, period: HOUR, capacity: 15 }, // starts machines
  join: { kind: "token bucket", rate: 40, period: HOUR, capacity: 20 },
  ask: { kind: "token bucket", rate: 20, period: HOUR, capacity: 6 },
  seal: { kind: "token bucket", rate: 20, period: MINUTE, capacity: 10 },
  readPage: { kind: "token bucket", rate: 6, period: HOUR, capacity: 3 },
});

const MOST_SEATS = 20;

const line = (raw: string, what: string, max: number) => {
  const text = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!text) throw new Error(`Write ${what} first.`);
  if (text.length > max) throw new Error(`Keep ${what} under ${max} characters.`);
  return text;
};
export { line };

/** The seat this secret belongs to, in this room and no other. */
export async function seatFor(ctx: QueryCtx | MutationCtx, token: string, roomId: Id<"rooms">) {
  const seat = await ctx.db.query("seats").withIndex("by_token", (q) => q.eq("tokenHash", fingerprint(token))).unique();
  if (!seat || seat.roomId !== roomId) throw new Error("This link has no seat in this room.");
  return seat;
}

export const seatsIn = (ctx: QueryCtx | MutationCtx, roomId: Id<"rooms">) =>
  ctx.db.query("seats").withIndex("by_room", (q) => q.eq("roomId", roomId)).take(MOST_SEATS);

/** The browser makes both secrets. Only their hash (seat) or the public code (room) is kept. */
export async function openRoom(ctx: MutationCtx, a: { code: string; roomName: string; name: string; token: string }) {
  if (!/^[a-z0-9]{12}$/.test(a.code) || a.token.length < 32) throw new Error("Bad link. Reload and try again.");
  if (await ctx.db.query("rooms").withIndex("by_code", (q) => q.eq("code", a.code)).unique()) throw new Error("That link is taken.");
  const roomId = await ctx.db.insert("rooms", { name: line(a.roomName, "a room name", 40), code: a.code, isSample: false });
  const seatId = await ctx.db.insert("seats", { roomId, name: line(a.name, "your name", 24), tokenHash: fingerprint(a.token) });
  return { roomId, seatId };
}

export const createRoom = mutation({
  args: { code: v.string(), roomName: v.string(), name: v.string(), token: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    await limits.limit(ctx, "newRoom", { throws: true });
    await openRoom(ctx, a);
    return null;
  },
});

export const join = mutation({
  args: { code: v.string(), name: v.string(), token: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const room = await ctx.db.query("rooms").withIndex("by_code", (q) => q.eq("code", a.code)).unique();
    if (!room || room.isSample) throw new Error("There is no room at this link.");
    if (a.token.length < 32) throw new Error("Bad link. Reload and try again.");
    await limits.limit(ctx, "join", { key: room._id, throws: true });
    const seats = await seatsIn(ctx, room._id);
    const name = line(a.name, "your name", 24);
    if (seats.length >= MOST_SEATS) throw new Error(`This room is full: ${MOST_SEATS} seats.`);
    if (seats.some((s) => s.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a ${name} here. Pick another name.`);
    await ctx.db.insert("seats", { roomId: room._id, name, tokenHash: fingerprint(a.token) });
    return null;
  },
});

const row = v.object({
  _id: v.id("seats"), name: v.string(), house: v.boolean(),
  points: v.number(), scored: v.number(), stamps: v.number(),
});

/** The room, its table and its envelopes. Without a seat you see the name and nothing else. */
export const room = query({
  args: { code: v.string(), token: v.optional(v.string()) },
  returns: v.union(v.null(), v.object({
    _id: v.id("rooms"), name: v.string(), isSample: v.boolean(), you: v.union(v.null(), v.id("seats")),
    seats: v.array(row),
    envelopes: v.array(v.object({
      _id: v.id("envelopes"), question: v.string(), stage: v.string(), sealBy: v.number(), opensAt: v.number(),
      settleAt: v.number(), sealed: v.number(), answer: v.optional(v.string()), unit: v.optional(v.string()),
    })),
  })),
  handler: async (ctx, { code, token }) => {
    const found = await ctx.db.query("rooms").withIndex("by_code", (q) => q.eq("code", code)).unique();
    if (!found) return null;
    const all = await seatsIn(ctx, found._id);
    const you = token ? all.find((s) => s.tokenHash === fingerprint(token))?._id ?? null : null;
    const base = { _id: found._id, name: found.name, isSample: found.isSample, you };
    if (!you && !found.isSample) return { ...base, seats: [], envelopes: [] };
    const seats = await Promise.all(all.map(async (s) => {
      const calls = await ctx.db.query("calls").withIndex("by_seat", (q) => q.eq("seatId", s._id)).take(200);
      const scored = calls.filter((c) => c.points !== undefined);
      return {
        _id: s._id, name: s.name, house: !!s.house, scored: scored.length,
        points: scored.reduce((n, c) => n + c.points!, 0), stamps: scored.filter((c) => c.toldYouSo).length,
      };
    }));
    const newest = await ctx.db.query("envelopes").withIndex("by_room", (q) => q.eq("roomId", found._id)).order("desc").take(50);
    const envelopes = await Promise.all(newest.map(async (e) => ({
      _id: e._id, question: e.question, stage: e.stage, sealBy: e.sealBy, opensAt: e.opensAt, settleAt: e.rule.settleAt,
      answer: e.answer, unit: e.unit,
      sealed: (await ctx.db.query("seals").withIndex("by_envelope_seat", (q) => q.eq("envelopeId", e._id)).take(MOST_SEATS)).length,
    })));
    return { ...base, seats, envelopes };
  },
});

/** Browsers count down by this clock, not their own. A mutation, because queries are cached. */
export const clock = mutation({ args: {}, returns: v.number(), handler: async () => Date.now() });

/** What the browser needs to start. A Sentry DSN is public by design: it can only send reports. */
export const start = query({
  args: {},
  returns: v.object({ sentryDsn: v.union(v.null(), v.string()), sample: v.union(v.null(), v.string()), readsPages: v.boolean() }),
  handler: async (ctx) => ({
    sentryDsn: keys.sentry ?? null,
    sample: (await ctx.db.query("rooms").withIndex("by_sample", (q) => q.eq("isSample", true)).order("desc").first())?.code ?? null,
    readsPages: !!keys.firecrawl,
  }),
});
