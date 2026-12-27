import { v } from "convex/values";
import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components, internal } from "./_generated/api";
import { action, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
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
  listen: { kind: "token bucket", rate: 5, period: MINUTE, capacity: 5 }, // AssemblyAI allows 5 new sessions a minute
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

async function score(ctx: QueryCtx, seatId: Id<"seats">) {
  const calls = await ctx.db.query("calls").withIndex("by_seat", (q) => q.eq("seatId", seatId)).take(200);
  const scored = calls.filter((c) => c.points !== undefined);
  return { scored: scored.length, points: scored.reduce((n, c) => n + c.points!, 0), stamps: scored.filter((c) => c.toldYouSo).length };
}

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
    const seats = await Promise.all(all.map(async (s) => ({ _id: s._id, name: s.name, house: !!s.house, ...await score(ctx, s._id) })));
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
  returns: v.object({ sentryDsn: v.union(v.null(), v.string()), workosId: v.union(v.null(), v.string()), hears: v.boolean(), sample: v.union(v.null(), v.string()), readsPages: v.boolean() }),
  handler: async (ctx) => ({
    sentryDsn: keys.sentry ?? null,
    workosId: keys.workos ?? null,
    hears: !!keys.assemblyai,
    sample: (await ctx.db.query("rooms").withIndex("by_sample", (q) => q.eq("isSample", true)).order("desc").first())?.code ?? null,
    readsPages: !!keys.firecrawl,
  }),
});

// ---- signing in, only to keep your record. Playing never needs it.

const account = async (ctx: QueryCtx | MutationCtx) => (await ctx.auth.getUserIdentity())?.subject ?? null;

/** The seats you kept, in every room. Null when you are not signed in. */
export const me = query({
  args: {},
  returns: v.union(v.null(), v.array(v.object({
    seatId: v.id("seats"), name: v.string(), room: v.string(), code: v.string(), points: v.number(), scored: v.number(), stamps: v.number(),
  }))),
  handler: async (ctx) => {
    const you = await account(ctx);
    if (!you) return null;
    const seats = await ctx.db.query("seats").withIndex("by_account", (q) => q.eq("account", you)).order("desc").take(50);
    return await Promise.all(seats.map(async (s) => {
      const room = (await ctx.db.get("rooms", s.roomId))!;
      return { seatId: s._id, name: s.name, room: room.name, code: room.code, ...await score(ctx, s._id) };
    }));
  },
});

/** Ties the seat you hold to your account. The first account to do it keeps it. */
export const keep = mutation({
  args: { token: v.string(), roomId: v.id("rooms") },
  returns: v.null(),
  handler: async (ctx, { token, roomId }) => {
    const you = await account(ctx), seat = await seatFor(ctx, token, roomId);
    if (!you) throw new Error("Sign in first, then keep this seat.");
    if (seat.account && seat.account !== you) throw new Error("Another account already keeps this seat.");
    await ctx.db.patch("seats", seat._id, { account: you });
    return null;
  },
});

/** Brings a kept seat to this device. The old device's secret stops working. */
export const moveSeat = mutation({
  args: { seatId: v.id("seats"), token: v.string() },
  returns: v.null(),
  handler: async (ctx, { seatId, token }) => {
    const you = await account(ctx), seat = await ctx.db.get("seats", seatId);
    if (!you || seat?.account !== you) throw new Error("This seat is not kept by your account.");
    if (token.length < 32) throw new Error("Bad link. Reload and try again.");
    await ctx.db.patch("seats", seatId, { tokenHash: fingerprint(token) });
    return null;
  },
});

// ---- speaking your call

export const mayListen = internalMutation({
  args: { token: v.string(), id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { token, id }) => {
    const env = await ctx.db.get("envelopes", id);
    if (!env) throw new Error("There is no envelope at this link.");
    await seatFor(ctx, token, env.roomId);
    if (env.stage !== "sealing" || Date.now() >= env.sealBy) throw new Error("Sealing has closed.");
    await limits.limit(ctx, "listen", { throws: true });
    return null;
  },
});

/** A one-minute pass, so the browser talks to AssemblyAI itself. The sound and the words never come here. */
export const listen = action({
  args: { token: v.string(), id: v.id("envelopes") },
  returns: v.string(),
  handler: async (ctx, a): Promise<string> => {
    if (!keys.assemblyai) throw new Error("Speaking is not set up here. Type your call.");
    await ctx.runMutation(internal.people.mayListen, a);
    const off = { enabled: false };
    const res = await fetch("https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: { Authorization: keys.assemblyai, "Content-Type": "application/json" },
      body: JSON.stringify({ product: "streaming", expires_in_seconds: 60, max_session_duration_seconds: 60,
        access: { tts: off, speech_to_speech: off, llm_gateway: off, sync: off, dictation: off } }),
    });
    if (!res.ok) { console.error("AssemblyAI refused a pass", res.status); throw new Error("The listener is not answering. Type your call."); }
    return ((await res.json()) as { token: string }).token;
  },
});
