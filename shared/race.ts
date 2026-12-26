import { fingerprint } from "./hash";

/** The same race as runners/race.py, written again in TypeScript. tests/race.test.ts holds them equal. */
export const MARBLES = ["Amber", "Basalt", "Coral", "Dune", "Ember", "Fern"];
export const FINISH = 1000;
export type Race = { winner: string; ticks: number[][] };

export function runRace(signature: string): Race {
  const seed = signature.trim().toLowerCase();
  if (!/^([0-9a-f]{2})+$/.test(seed)) throw new Error("The seed must be hex.");
  let at = MARBLES.map(() => 0);
  const ticks: number[][] = [];
  const lead = () => Math.max(...at);
  for (let n = 0; lead() < FINISH || at.filter((p) => p === lead()).length > 1; n++) {
    const step = fingerprint(`${seed}:${n}`);
    at = at.map((p, i) => p + 8 + (parseInt(step.slice(i * 2, i * 2 + 2), 16) % 25));
    ticks.push(at);
  }
  return { winner: MARBLES[at.indexOf(lead())], ticks };
}
