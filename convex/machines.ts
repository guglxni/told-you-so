import { v } from "convex/values";
import { Daytona } from "@daytona/convex";
import { Instabox } from "@instabox-sh/convex";
import { components, internal } from "./_generated/api";
import { internalAction, type ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { runRace } from "../shared/race";
import { RUNNERS } from "../shared/runners";
import { cleanAnswer } from "../shared/settle";
import { keys, short } from "./keys";

const daytona = new Daytona(components.daytona);
const instabox = new Instabox(components.instabox);
const BOX = { ownerId: "told-you-so", key: "race" }; // the free plan has one machine, so races share it

/** A throwaway machine: it stops after five idle minutes, and stopping deletes it. */
const freshSandbox = (ctx: ActionCtx, id: Id<"envelopes">) =>
  daytona.createSandbox(ctx, { userKey: `race-${id}`, autoStopInterval: 5, autoDeleteInterval: 0 });

async function readyBox(ctx: ActionCtx) {
  let box = await instabox.create(ctx, { ...BOX, options: { autoSuspendAfterSeconds: 600 } });
  for (let n = 0; n < 45 && box.state !== "ready"; n++) {
    if (box.state === "paused" || box.state === "stopped") box = await instabox.resume(ctx, BOX);
    else { await new Promise((r) => setTimeout(r, 1000)); box = await instabox.refresh(ctx, BOX); }
  }
  if (box.state !== "ready") throw new Error(`The machine is ${box.state}.`);
}

/** At closing: start both machines, while nobody can know the winner yet. */
export const warmUp = internalAction({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await Promise.allSettled([keys.daytona && freshSandbox(ctx, id), keys.instabox && readyBox(ctx)]);
    return null;
  },
});

/** At opening: run the listed program on each machine with the public key as its seed. */
export const race = internalAction({
  args: { id: v.id("envelopes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const env = await ctx.runQuery(internal.looking.envelope, { id });
    const program = RUNNERS[env?.rule.source ?? ""];
    if (!env?.beacon || !program) return null;
    const BEACON = env.beacon.signature; // hex, already checked against the pinned public key
    const save = async (reader: "daytona" | "instabox" | "convex", run: () => Promise<string>) => {
      try {
        const output = (await run()).trim().slice(0, 20_000);
        const value = cleanAnswer(env, String(JSON.parse(output).winner));
        if (!value) throw new Error("It printed no winner.");
        await ctx.runMutation(internal.settling.addReading, { id, reader, value, output });
      } catch (e) { await ctx.runMutation(internal.settling.addReading, { id, reader, problem: short(e) }); }
    };
    const jobs: Promise<void>[] = [];
    if (keys.daytona) jobs.push(save("daytona", async () => {
      const [warm] = await daytona.listSandboxes(ctx, { userKey: `race-${id}`, state: "started", limit: 1 }); // made at closing
      const { sandboxId } = warm ?? await freshSandbox(ctx, id);
      await daytona.writeFile(ctx, { sandboxId, path: "/home/daytona/race.py", content: program });
      const r = await daytona.run(ctx, { sandboxId, command: "python3 /home/daytona/race.py", envs: { BEACON }, timeoutSeconds: 30 });
      await daytona.deleteSandbox(ctx, { sandboxId }).catch(() => {}); // it deletes itself soon anyway
      if (r.exitCode !== 0) throw new Error(r.result || `It stopped with code ${r.exitCode}.`);
      return r.result;
    }));
    if (keys.instabox) jobs.push(save("instabox", async () => {
      await readyBox(ctx);
      await instabox.writeFile(ctx, { ...BOX, path: "race.py", content: program });
      const r = await instabox.exec(ctx, { ...BOX, command: "python3 race.py", env: { BEACON }, timeoutSeconds: 30 });
      if (r.exitCode !== 0) throw new Error(r.stderr || `It stopped with code ${r.exitCode}.`);
      return r.stdout;
    }));
    // With fewer than two machines, Convex runs the TypeScript copy of the same race as a stand-in reader.
    if (jobs.length < 2) jobs.push(save("convex", async () => JSON.stringify(runRace(BEACON))));
    await Promise.all(jobs);
    return null;
  },
});
