import { expect, test } from "vitest";
import { heard } from "../shared/heard";

test("a spoken yes or no fills in the call", () => {
  const q = { kind: "yesno" as const };
  expect(heard("No way, ninety percent sure, he said that last year too.", q)).toEqual({ answer: "no", confidence: 90, because: "He said that last year too." });
  expect(heard("Yes. I'm 75% sure because it always rains.", q)).toEqual({ answer: "yes", confidence: 75, because: "It always rains." });
  expect(heard("No doubt, a hundred percent.", q)).toEqual({ answer: "yes", confidence: 100, because: "" });
  expect(heard("Definitely not", q).answer).toBe("no");
  expect(heard("I really can't tell", q)).toEqual({ answer: undefined, confidence: undefined, because: "I really can't tell" });
  expect(heard("Nobody knows, 140 percent", q)).toMatchObject({ answer: undefined, confidence: undefined });
});
test("a spoken choice needs exactly one option", () => {
  const q = { kind: "choice" as const, options: ["Fern", "Coral", "Whatever is open"] };
  expect(heard("Fern, twenty five percent, always green", q)).toEqual({ answer: "Fern", confidence: 25, because: "Always green" });
  expect(heard("Known, 90% sure, it has never let me down.", q)).toEqual({ answer: undefined, confidence: 90, because: "Known, it has never let me down." }); // misheard: you pick
  expect(heard("Fern: 90% sure. It has never let me down.", q)).toEqual({ answer: "Fern", confidence: 90, because: "It has never let me down." });
  expect(heard("Not Fern, Coral", q).answer).toBeUndefined();
  expect(heard("Fernando picked it", q).answer).toBeUndefined();
  expect(heard("whatever is open", q).answer).toBe("Whatever is open");
});
test("a spoken number needs exactly one number", () => {
  expect(heard("Thirty one, I counted the group chat", { kind: "number" })).toEqual({ answer: "31", confidence: undefined, because: "I counted the group chat" });
  expect(heard("1,204 people", { kind: "number" }).answer).toBe("1204");
  expect(heard("between 10 and 20", { kind: "number" }).answer).toBeUndefined();
});
