export type Kind = "yesno" | "choice" | "number";
export type Reading = { reader: string; value?: string; quote?: string; problem?: string };
/** How a fact read off a page becomes an answer. Fixed with the terms, so it is part of the root. */
export type Outcomes =
  | { by: "phrases"; list: { answer: string; says: string[] }[] }
  | { by: "atLeast"; number: number }; // "yes" when the fact is this or more, otherwise "no"
export type Decision =
  | { state: "settled"; answer: string; why: string }
  | { state: "waiting"; why: string }
  | { state: "no_call"; why: string };

export const tidy = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

/** "1,204", "1,00,000" and "-3.50" are numbers. "lots", "12 runs" and "1.2.3" are not. */
export function parseNumber(s: string): number | null {
  const t = tidy(s).replace(/^\u2212/, "-");
  if (!/^-?(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d+)?$/.test(t)) return null;
  const n = Number(t.replaceAll(",", ""));
  return Number.isFinite(n) ? n : null;
}

/** One spelling per answer, so "1,204" and "1204.0" agree. Null means it is not an answer. */
export function canonical(kind: Kind, s: string): string | null {
  if (kind !== "number") return tidy(s) || null;
  const n = parseNumber(s);
  return n === null ? null : String(n);
}

/** A reading counts only if its quote is on the page it read and the value is inside the quote. */
export function checkReading(pageText: string, value: string, quote: string): string | null {
  const page = tidy(pageText), q = tidy(quote), val = tidy(value);
  if (q.length < 8) return "The quote is too short to prove anything.";
  if (!page.includes(q)) return "The quote is not on the page.";
  if (!val) return "The value is not in the quote.";
  const body = val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const minus = /^\d/.test(val) ? "|(?:^|[^\\p{L}\\p{N}])[-\\u2212]" : ""; // "5" is not in "-5", but "1" is in "2-1"
  const found = new RegExp(`(?<![\\p{L}\\p{N}.,]${minus})${body}(?![\\p{L}\\p{N}]|[.,]\\p{N})`, "u").test(q);
  return found ? null : "The value is not in the quote.";
}

/** A model sometimes joins two sentences into one quote. Then only the one that passes the same check by itself is kept. */
export function oneQuote(page: string, fact: string, quote: string): string {
  if (tidy(page).includes(tidy(quote))) return quote;
  return quote.split(/(?<=[.!?])\s+/).find((part) => checkReading(page, fact, part) === null) ?? quote;
}

/** Turns the fact a reader found into an answer, or null when the fact settles nothing. */
export function answerFrom(outcomes: Outcomes, fact: string): string | null {
  if (outcomes.by === "atLeast") {
    const n = parseNumber(fact);
    return n === null ? null : n >= outcomes.number ? "yes" : "no";
  }
  const f = tidy(fact);
  const hits = outcomes.list.filter((o) => o.says.some((s) => tidy(s) !== "" && f.includes(tidy(s))));
  return hits.length === 1 ? tidy(hits[0].answer) : null; // two matches is a bad rule, not an answer
}

/**
 * 1. The voters can always overrule: more than half of them on one answer settles it.
 * 2. Otherwise two different readers must agree. One reader alone never settles.
 * 3. Readers that disagree hand it to the voters.
 * `voters` is the number of people fixed at closing, not whoever is in the room now.
 */
export function decide(x: { kind: Kind; how: "web" | "run" | "friends"; readings: Reading[]; votes: string[]; voters: number }): Decision {
  const tally = new Map<string, number>();
  for (const a of x.votes) {
    const key = tidy(a) === "cant_tell" ? "cant_tell" : canonical(x.kind, a);
    if (key !== null) tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  for (const [answer, n] of tally) {
    if (n * 2 > x.voters) {
      return answer === "cant_tell"
        ? { state: "no_call", why: "Most of the room says it can't be told." }
        : { state: "settled", answer, why: `${n} of ${x.voters} friends agreed.` };
    }
  }
  if (x.how === "friends") return { state: "waiting", why: "Waiting for more than half the room." };
  const good = new Map<string, string>(); // reader -> value, newest wins
  for (const r of x.readings) {
    if (r.problem) { good.delete(r.reader); continue; } // a reader whose newest reading failed has no say
    const value = r.value === undefined ? null : canonical(x.kind, r.value);
    if (value !== null) good.set(r.reader, value);
  }
  const values = new Set(good.values());
  if (values.size > 1) return { state: "waiting", why: "The readers disagree. The room decides." };
  if (good.size >= 2) return { state: "settled", answer: [...values][0], why: `${[...good.keys()].map((r) => r[0].toUpperCase() + r.slice(1)).join(" and ")} read the same answer.` };
  return { state: "waiting", why: "Needs a second reading, or the room." };
}

/** The least sure anyone can be of their own pick: an even guess among k answers. */
export const lowestConfidence = (k: number) => Math.ceil(100 / k);

/**
 * Quadratic (Brier) score from 0 to 1 for k possible answers. You put p on your pick and the
 * rest is shared equally. With k = 2 this is 1 - (1 - p)^2 when right and 1 - p^2 when wrong.
 */
export function quadratic(k: number, p: number, hit: boolean): number {
  const rest = (1 - p) / (k - 1);
  const loss = hit ? (1 - p) ** 2 + (k - 1) * rest ** 2 : p ** 2 + (1 - rest) ** 2 + (k - 2) * rest ** 2;
  return 1 - loss / 2;
}

type Call = { seatId: string; ok: boolean; answer?: string; confidence?: number };

/** Yes/no and choices: 0 to 100 from the quadratic score. Numbers: 100 for closest, by rank. */
export function score(kind: Kind, answer: string, calls: Call[], k = 2) {
  const out = new Map<string, { points: number; toldYouSo: boolean }>();
  const live = calls.filter((c) => c.ok && c.answer !== undefined);
  if (kind === "number") {
    const truth = parseNumber(answer);
    if (truth === null) throw new Error("The settled answer is not a number.");
    const off = (c: Call) => { const n = parseNumber(c.answer!); return n === null ? Infinity : Math.abs(n - truth); };
    for (const c of live) {
      const better = live.filter((o) => off(o) < off(c)).length;
      const points = off(c) === Infinity ? 0 : Math.round(100 * (1 - better / live.length));
      const alone = live.filter((o) => off(o) === off(c)).length === 1;
      out.set(c.seatId, { points, toldYouSo: live.length > 1 && off(c) !== Infinity && better === 0 && alone });
    }
    return out;
  }
  const right = live.filter((c) => tidy(c.answer!) === tidy(answer)).length;
  for (const c of live) {
    const hit = tidy(c.answer!) === tidy(answer);
    const p = Math.max(1 / k, Math.min(1, (c.confidence ?? 100 / k) / 100));
    out.set(c.seatId, { points: Math.round(100 * quadratic(k, p, hit)), toldYouSo: hit && right * 2 < live.length });
  }
  return out;
}

/** The answer as this question spells it, or null if it is not an answer to it. */
export function cleanAnswer(q: { kind: Kind; options?: string[] }, raw: string): string | null {
  const text = raw.normalize("NFKC").trim();
  if (q.kind === "yesno") return ["yes", "no"].includes(tidy(text)) ? tidy(text) : null;
  if (q.kind === "choice") return q.options?.find((o) => tidy(o) === tidy(text)) ?? null;
  const n = parseNumber(text);
  return n === null || Math.abs(n) > 1e15 ? null : String(n);
}

/**
 * The answer in words copied from a page. A page says "1,000 credits per month", not "1000", so a number may be
 * followed by the question's own unit. Anything less plain settles nothing: a second number, another word before
 * the unit ("3 million credits"), or a limit ("5 credits or more").
 */
export function numberFrom(fact: string, unit?: string): string | null {
  const f = tidy(fact).replace(/[.,;:!?]+$/, ""), bare = cleanAnswer({ kind: "number" }, f), u = tidy(unit ?? "");
  if (bare !== null || !u) return bare;
  const [, n, rest] = /^([-\u2212]?\d[\d.,]*)\s*(.*)$/.exec(f) ?? [];
  if (!n || !rest.startsWith(u)) return null;
  const after = rest.slice(u.length);
  return /^[\p{L}\p{N}]|\d|\b(or|and|to|more|less|fewer|over|under)\b/u.test(after) ? null : cleanAnswer({ kind: "number" }, n);
}

/** The opened call, if it belongs to this seat and answers this question. */
export function fits(
  call: { envelopeId: string; seatId: string; answer: string; confidence: number; because: string },
  q: { id: string; kind: Kind; options?: string[] }, seatId: string,
): boolean {
  const least = q.kind === "number" ? 0 : lowestConfidence(q.options?.length ?? 2);
  return call.envelopeId === q.id && call.seatId === seatId && call.because.length <= 400 &&
    call.confidence >= least && call.confidence <= 100 && cleanAnswer(q, call.answer) === call.answer;
}

/** Page text without its formatting marks, so a quote matches what a person sees. */
export const plainText = (markdown: string) => markdown
  .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
  .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/<[^>\n]{1,200}>/g, " ")
  .replace(/\\([^\w\s])/g, "$1")
  .replace(/[*_`#|>~]+/g, " ")
  .replace(/\s+/g, " ").trim();
