import { cronJobs } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation } from "./_generated/server";
import { keys } from "./keys";

const LATE_MS = 60_000;

/** Finds anything that should have closed, opened or been read by now, and pushes it on. */
export const sweep = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const due = (stage: "sealing" | "locked" | "open") =>
      ctx.db.query("envelopes").withIndex("by_stage", (q) => q.eq("stage", stage).lt("opensAt", now - LATE_MS)).order("desc").take(50);
    let late = 0;
    for (const e of await due("sealing")) { late++; await ctx.scheduler.runAfter(0, internal.envelopes.lock, { id: e._id }); }
    for (const e of await due("locked")) { late++; await ctx.scheduler.runAfter(0, internal.opening.getBeacon, { id: e._id, round: e.round }); }
    for (const e of await due("open")) if (!e.callsRead) { late++; await ctx.scheduler.runAfter(0, internal.opening.readCalls, { id: e._id }); }
    if (keys.sentry) await ctx.scheduler.runAfter(0, internal.crons.checkIn, { ok: late === 0 });
    return late;
  },
});

/** Tells Sentry's cron monitor whether every envelope opened on time. No names, no questions, only yes or no. */
export const checkIn = internalAction({
  args: { ok: v.boolean() },
  returns: v.null(),
  handler: async (_ctx, { ok }) => {
    const dsn = new URL(keys.sentry!); // https://<public key>@<host>/<project>
    const res = await fetch(`${dsn.protocol}//${dsn.host}/api${dsn.pathname}/cron/late-envelopes/${dsn.username}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: ok ? "ok" : "error",
        monitor_config: { schedule: { type: "interval", value: 5, unit: "minute" }, checkin_margin: 3, failure_issue_threshold: 1 } }),
    });
    if (!res.ok) console.error("Sentry check-in refused", res.status);
    return null;
  },
});

const crons = cronJobs();
crons.interval("push on late envelopes", { minutes: 5 }, internal.crons.sweep, {});
export default crons;
