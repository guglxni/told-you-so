import { expect, test } from "vitest";
import { answerFrom, canonical, checkReading, decide, lowestConfidence, parseNumber, quadratic, score } from "../shared/settle";
const r = (reader: string, value?: string, problem?: string) => ({ reader, value, quote: "x", problem });

test("numbers are read the way people write them", () => {
  expect(["1,204", "1,00,000", "-3.50", "\u22125", "12", "1,234,567.8"].map(parseNumber)).toEqual([1204, 100000, -3.5, -5, 12, 1234567.8]);
  expect(["lots", "12 runs", "1.2.3", "", "1,2", "NaN", "Infinity", "1e9"].map(parseNumber)).toEqual(Array(8).fill(null));
  expect(canonical("number", "1204.0")).toBe(canonical("number", "1,204"));
});
test("readers that write a number differently still agree", () => {
  const x = { kind: "number" as const, how: "web" as const, votes: [], voters: 4 };
  expect(decide({ ...x, readings: [r("firecrawl", "1,204"), r("anchor", "1204.0")] })).toMatchObject({ state: "settled", answer: "1204" });
});
test("a settled number with a comma does not give everybody 100", () => {
  const s = score("number", "1,204", [{ seatId: "a", ok: true, answer: "1204" }, { seatId: "b", ok: true, answer: "9" }, { seatId: "c", ok: true, answer: "lots" }]);
  expect([...s.values()]).toEqual([{ points: 100, toldYouSo: true }, { points: 67, toldYouSo: false }, { points: 0, toldYouSo: false }]);
  expect(() => score("number", "a lot", [])).toThrow(/not a number/);
});
test("a minus sign is part of the number, a score line is not", () => {
  expect(checkReading("Low of -5 degrees tonight", "5", "Low of -5 degrees")).toMatch(/not in the quote/);
  expect(checkReading("Low of -5 degrees tonight", "-5", "Low of -5 degrees")).toBeNull();
  expect(checkReading("India won the series 2-1 on Sunday", "1", "India won the series 2-1")).toBeNull();
});
test("a fact becomes yes or no only through the rule fixed before sealing", () => {
  const won = { by: "phrases" as const, list: [{ answer: "yes", says: ["India won"] }, { answer: "no", says: ["Australia won", "match drawn", "no result"] }] };
  expect(answerFrom(won, "India won by 14 runs")).toBe("yes");
  expect(answerFrom(won, "Match drawn")).toBe("no");
  expect(answerFrom(won, "Play starts at 9:30")).toBeNull();
  expect(answerFrom(won, "India won the toss, Australia won the match")).toBeNull();
  const views = { by: "atLeast" as const, number: 10_000_000 };
  expect([answerFrom(views, "1,00,00,000"), answerFrom(views, "9,999,999"), answerFrom(views, "many")]).toEqual(["yes", "no", null]);
});
test("a reader whose newest reading failed has no say", () => {
  const x = { kind: "yesno" as const, how: "web" as const, votes: [], voters: 4 };
  expect(decide({ ...x, readings: [r("firecrawl", "yes"), r("anchor", "yes"), r("anchor", undefined, "The quote is not on the page.")] }).state).toBe("waiting");
});
test("the k-way score is the old one for two answers, and one even guess is worth the same whichever pick", () => {
  for (const c of [50, 60, 90, 100]) {
    const p = c / 100;
    expect(quadratic(2, p, true)).toBeCloseTo(1 - (1 - p) ** 2, 12);
    expect(quadratic(2, p, false)).toBeCloseTo(1 - p ** 2, 12);
  }
  for (const k of [2, 3, 6, 8]) expect(quadratic(k, 1 / k, true)).toBeCloseTo(quadratic(k, 1 / k, false), 12);
  expect([2, 3, 6, 8].map(lowestConfidence)).toEqual([50, 34, 17, 13]);
  expect([quadratic(6, 1, true), quadratic(6, 1, false)]).toEqual([1, 0]);
});
test("honesty pays: your likeliest answer at your real confidence has the best expected score", () => {
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let t = 0; t < 400; t++) {
    const k = 2 + Math.floor(rnd() * 7);
    const w = Array.from({ length: k }, () => -Math.log(rnd())); const sum = w.reduce((a, b) => a + b);
    const q = w.map((x) => x / sum), top = Math.max(...q);
    let best = -1, pick = -1, at = 0;
    for (let i = 0; i < k; i++) for (let c = lowestConfidence(k); c <= 100; c++) {
      const e = q[i] * quadratic(k, c / 100, true) + (1 - q[i]) * quadratic(k, c / 100, false);
      if (e > best + 1e-12) { best = e; pick = i; at = c; }
    }
    expect(q[pick]).toBeCloseTo(top, 10);
    expect(Math.abs(at - Math.max(100 * top, lowestConfidence(k)))).toBeLessThanOrEqual(0.5 + 1e-6);
  }
});
