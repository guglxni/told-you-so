import { expect, test } from "vitest";
import { verdict } from "../src/lines";

const right = { right: true, toldYouSo: false }, alone = { right: true, toldYouSo: true }, wrong = { right: false, toldYouSo: false };

test("the crier speaks only when the result is worth crying", () => {
  expect(verdict("yesno", [wrong, wrong])).toBe("nobody");
  expect(verdict("choice", [alone, wrong, wrong])).toBe("wrong");
  expect(verdict("yesno", [right, right, wrong])).toBeNull(); // the room got it right
  expect(verdict("number", [wrong, wrong])).toBeNull();
  expect(verdict("yesno", [])).toBeNull();
});
