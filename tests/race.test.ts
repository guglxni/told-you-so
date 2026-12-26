import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { runRace } from "../shared/race";
import { RUNNERS } from "../shared/runners";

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

test("the browser's copy of the race prints what the Python prints", () => {
  for (const seed of ["00", "8af3af3727902baaf9fc2b36", "deadbeef", "0123456789abcdef".repeat(6)])
    expect(JSON.parse(run(seed))).toEqual(runRace(seed));
});

test("the machines get runners/race.py as it is in the repo", () => {
  expect(RUNNERS["runners/race.py"]).toBe(readFileSync("runners/race.py", "utf8"));
});
