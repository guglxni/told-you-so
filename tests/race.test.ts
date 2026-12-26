import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

const run = (beacon: string) =>
  execFileSync("python3", ["runners/race.py"], { env: { ...process.env, BEACON: beacon }, encoding: "utf8" });

test("the practice race gives one answer per beacon, on every run", () => {
  const a = run("8af3af3727902baaf9fc2b36");
  expect(run("8af3af3727902baaf9fc2b36")).toBe(a);
  expect(run("8af3af3727902baaf9fc2b37")).not.toBe(a);
  const { winner, ticks } = JSON.parse(a);
  const last: number[] = ticks.at(-1);
  expect(["Amber", "Basalt", "Coral", "Dune", "Ember", "Fern"][last.indexOf(Math.max(...last))]).toBe(winner);
});
