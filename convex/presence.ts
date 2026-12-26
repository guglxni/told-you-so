import { v } from "convex/values";
import { Presence } from "@convex-dev/presence";
import { components } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { seatFor } from "./people";

// The component's hook calls "presence:disconnect" by this file's name.
const presence = new Presence(components.presence);

/** `userId` is the seat's secret on the way in. Only the seat id is kept or shown. */
export const heartbeat = mutation({
  args: { roomId: v.string(), userId: v.string(), sessionId: v.string(), interval: v.number() },
  returns: v.object({ roomToken: v.string(), sessionToken: v.string() }),
  handler: async (ctx, a) => {
    const roomId = ctx.db.normalizeId("rooms", a.roomId);
    if (!roomId) throw new Error("There is no room at this link.");
    const seat = await seatFor(ctx, a.userId, roomId);
    // the hook's session id ends with that secret, so keep only its random start
    return await presence.heartbeat(ctx, roomId, seat._id, seat._id + a.sessionId.slice(0, 40), a.interval);
  },
});

export const list = query({
  args: { roomToken: v.string() },
  handler: async (ctx, { roomToken }) => await presence.list(ctx, roomToken),
});

export const disconnect = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, { sessionToken }) => await presence.disconnect(ctx, sessionToken),
});
