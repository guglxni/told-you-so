/** What the town crier can say. scripts/crier.mjs makes one Hedra clip for each, named after its key. */
export const LINES = {
  time: "It's time!",
  wrong: "The room was wrong!",
  nobody: "Nobody saw that coming!",
} as const;
export type Line = keyof typeof LINES;

/** His word on a settled result, or nothing when the room simply got it right. Only friends count, never the house. */
export function verdict(kind: "yesno" | "choice" | "number", friends: { right: boolean; toldYouSo: boolean }[]): Line | null {
  if (kind === "number" || !friends.length) return null; // the closest number wins, so nobody is plainly wrong
  if (friends.every((f) => !f.right)) return "nobody";
  return friends.some((f) => f.toldYouSo) ? "wrong" : null;
}
