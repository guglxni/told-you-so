import { expect, test } from "vitest";
import { checkReading, decide, score } from "../shared/settle";
const r = (reader: string, value: string) => ({ reader, value, quote: "x" });
test("one reader never settles, two that agree do, two that differ go to friends", () => {
  expect(decide({ kind: "yesno", how: "web", readings: [r("firecrawl", "Yes")], votes: [], voters: 4 }).state).toBe("waiting");
  expect(decide({ kind: "yesno", how: "web", readings: [r("firecrawl", "Yes"), r("firecrawl", "yes")], votes: [], voters: 4 }).state).toBe("waiting");
  expect(decide({ kind: "yesno", how: "web", readings: [r("firecrawl", "Yes"), r("anchor", "yes ")], votes: [], voters: 4 })).toMatchObject({ state: "settled", answer: "yes" });
  expect(decide({ kind: "yesno", how: "web", readings: [r("firecrawl", "yes"), r("anchor", "no")], votes: [], voters: 4 }).state).toBe("waiting");
});
test("friends can overrule, a tie can't, and can't-tell voids it", () => {
  const readings = [r("firecrawl", "yes"), r("anchor", "yes")];
  expect(decide({ kind: "yesno", how: "web", readings, votes: ["no", "no", "no"], voters: 4 })).toMatchObject({ answer: "no" });
  expect(decide({ kind: "yesno", how: "friends", readings: [], votes: ["no", "no"], voters: 4 }).state).toBe("waiting");
  expect(decide({ kind: "yesno", how: "friends", readings: [], votes: ["cant_tell", "cant_tell", "yes"], voters: 3 }).state).toBe("no_call");
});
test("quotes are checked in code", () => {
  const page = "Final score:  India 312\nAustralia 298. Stars 11,204";
  expect(checkReading(page, "312", "India 312")).toBeNull();
  expect(checkReading(page, "31", "India 312")).toMatch(/not in the quote/);
  expect(checkReading(page, "312", "India won with 312")).toMatch(/not on the page/);
  expect(checkReading(page, "11", "Stars 11,204")).toMatch(/not in the quote/);
  expect(checkReading(page, "298", "Australia 298")).toBeNull();
});
test("scores", () => {
  const s = score("yesno", "yes", [
    { seatId: "a", ok: true, answer: "yes", confidence: 90 }, { seatId: "b", ok: true, answer: "no", confidence: 80 },
    { seatId: "c", ok: true, answer: "no", confidence: 60 }, { seatId: "d", ok: false }]);
  expect(s.get("a")).toEqual({ points: 99, toldYouSo: true });
  expect(s.get("b")).toEqual({ points: 36, toldYouSo: false });
  expect(s.has("d")).toBe(false);
  const n = score("number", "100", [{ seatId: "a", ok: true, answer: "90" }, { seatId: "b", ok: true, answer: "105" }, { seatId: "c", ok: true, answer: "lots" }]);
  expect(n.get("b")).toEqual({ points: 100, toldYouSo: true }); expect(n.get("c")!.points).toBe(0);
});

import { cleanAnswer, numberFrom, oneQuote, plainText } from "../shared/settle";
test("answers get one spelling, and nothing else passes", () => {
  expect(cleanAnswer({ kind: "yesno" }, " YES ")).toBe("yes");
  expect(cleanAnswer({ kind: "yesno" }, "yeah")).toBeNull();
  expect(cleanAnswer({ kind: "choice", options: ["Fern", "Dune"] }, "fern")).toBe("Fern");
  expect(cleanAnswer({ kind: "number" }, "1,234,567")).toBe("1234567");
  expect(cleanAnswer({ kind: "number" }, "42.0")).toBe("42");
  expect(cleanAnswer({ kind: "number" }, "1,2")).toBeNull();
  expect(cleanAnswer({ kind: "number" }, "NaN")).toBeNull();
});
test("a quote is compared with what a person sees, not with markdown", () => {
  const page = plainText("## Result\n\n| **India** | [1,234](https://x.y/z) runs |\n![pic](https://x.y/p.png)");
  expect(checkReading(page, "1,234", plainText("India | 1,234 runs"))).toBeNull();
  expect(checkReading(page, "1,235", "India 1,234 runs")).toMatch(/not in the quote/);
});

test("a number copied off a page may carry the question's own unit, and nothing less plain", () => {
  const read = (fact: string, unit?: string) => numberFrom(fact, unit);
  expect(read("1,000 credits per month.", "credits")).toBe("1000"); // what Firecrawl really returned
  expect(["1,000", "1000.", "-5"].map((f) => read(f, "credits"))).toEqual(["1000", "1000", "-5"]);
  expect([read("45% of votes", "%"), read("12 Runs", "runs")]).toEqual(["45", "12"]);
  const refused = ["3 million credits", "14-20 credits", "5 credits or more", "about 5 credits", "5 creditsx", "5 credits, 6 left", "credits", ""];
  expect(refused.map((f) => read(f, "credits"))).toEqual(refused.map(() => null));
  expect(read("12 runs")).toBeNull();
});

test("a quote joined from two places is cut to the one sentence that holds up", () => {
  const page = "You can buy credits. Then: 1,000 credits per month. The rest resets. Unused free credits do not roll over. Bye.";
  const fact = "do not roll over";
  expect(oneQuote(page, fact, "You can buy credits. Unused free credits do not roll over.")).toBe("Unused free credits do not roll over.");
  expect(oneQuote(page, fact, "The rest resets. Unused free credits do not roll over.")).toBe("The rest resets. Unused free credits do not roll over."); // it is there as written
  const made = "You can buy credits. Paid credits do not roll over.";
  expect(checkReading(page, fact, oneQuote(page, fact, made))).toBe("The quote is not on the page."); // invented words still fail
});
