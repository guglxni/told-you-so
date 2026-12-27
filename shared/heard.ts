import { tidy } from "./settle";

const ONES = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TEENS = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const digits = (text: string) => text
  .replace(new RegExp(`\\b(${TENS.join("|")})(?:[ -](${ONES.join("|")}))?\\b`, "gi"), (_, ten: string, one?: string) =>
    String((TENS.indexOf(ten.toLowerCase()) + 2) * 10 + (one ? ONES.indexOf(one.toLowerCase()) + 1 : 0)))
  .replace(new RegExp(`\\b(${TEENS.join("|")})\\b`, "gi"), (w) => String(TEENS.indexOf(w.toLowerCase()) + 10))
  .replace(/\b(?:a|one) hundred(?= ?%| per ?cent)/gi, "100");

const SURE = /[,.;]?\s*(?:(?:i'm|i am|about|like|and)\s+)*(\d{1,3})\s*(?:%|per ?cent)(?:\s+(?:sure|certain|confident))?[,.;]?/i;
const NO = /^(?:definitely not|no way|no chance|nope|nah|never|no)$/i;
const YES_OR_NO = /\b(?:no doubt|definitely not|definitely|no way|no chance|nope|nah|never|no|yes|yeah|yep)\b/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Reads a spoken call, like "No way, ninety percent sure, he said that last year too". Plain rules, no model.
 * It only fills in the form. What it can't tell stays empty, and you check it before you seal.
 */
export function heard(spoken: string, q: { kind: "yesno" | "number" | "choice"; options?: string[] }) {
  let rest = digits(spoken.replace(/[’]/g, "'").replace(/\s+/g, " ").trim());
  let confidence: number | undefined, answer: string | undefined, said: string | undefined;
  const sure = SURE.exec(rest);
  if (sure && Number(sure[1]) <= 100) { confidence = Number(sure[1]); rest = rest.replace(sure[0], ", "); }
  if (q.kind === "yesno") {
    said = YES_OR_NO.exec(rest)?.[0];
    if (said) answer = NO.test(said) ? "no" : "yes";
  } else if (q.kind === "number") {
    const all = rest.match(/-?\d[\d,]*(?:\.\d+)?/g) ?? [];
    if (all.length === 1) { said = all[0]; answer = all[0].replace(/,/g, ""); }
  } else {
    const named = (q.options ?? []).filter((o) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(tidy(o))}(?![\\p{L}\\p{N}])`, "u").test(tidy(rest)));
    if (named.length === 1) { answer = named[0]; said = named[0]; } // two names could mean "not that one"
  }
  const lead = said && new RegExp(`^${escape(said)}(?![\\p{L}\\p{N}])`, "iu");
  if (lead) rest = rest.replace(lead, "");
  rest = rest.replace(/^[\s,.;:!?]*(?:(?:because|cause|and)\b)?[\s,.;:!?]*/i, "").replace(/\s*,(?:\s*,)+/g, ",").replace(/\s+/g, " ").replace(/[\s,;]+$/, "");
  return { answer, confidence, because: (rest.charAt(0).toUpperCase() + rest.slice(1)).slice(0, 200) };
}
