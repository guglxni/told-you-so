export type Reading = { reader: string; value?: string; quote?: string; problem?: string };
export type Decision =
  | { state: "settled"; answer: string; why: string }
  | { state: "waiting"; why: string }
  | { state: "no_call"; why: string };

const tidy = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

/** A reading counts only if its quote is on the page it read and the value is inside the quote. */
export function checkReading(pageText: string, value: string, quote: string): string | null {
  const page = tidy(pageText), q = tidy(quote), val = tidy(value);
  if (q.length < 8) return "The quote is too short to prove anything.";
  if (!page.includes(q)) return "The quote is not on the page.";
  const edge = new RegExp(`(^|[^\\p{L}\\p{N}.,])${val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}]|[.,]\\p{N})`, "u");
  if (!val || !edge.test(q)) return "The value is not in the quote.";
  return null;
}

/**
 * 1. Friends can always overrule: more than half of all seats on one answer settles it.
 * 2. Otherwise two different readers must agree. One reader alone never settles.
 * 3. Readers that disagree hand it to the friends.
 */
export function decide(x: { how: "web" | "run" | "friends"; readings: Reading[]; votes: string[]; seats: number }): Decision {
  const tally = new Map<string, number>();
  for (const a of x.votes) tally.set(tidy(a), (tally.get(tidy(a)) ?? 0) + 1);
  for (const [answer, n] of tally) {
    if (n * 2 > x.seats) {
      return answer === "cant_tell"
        ? { state: "no_call", why: "Most of the room says it can't be told." }
        : { state: "settled", answer, why: `${n} of ${x.seats} friends agreed.` };
    }
  }
  if (x.how === "friends") return { state: "waiting", why: "Waiting for more than half the room." };
  const good = new Map<string, string>(); // reader -> value, newest wins
  for (const r of x.readings) if (r.value !== undefined && !r.problem) good.set(r.reader, tidy(r.value));
  const values = new Set(good.values());
  if (values.size > 1) return { state: "waiting", why: "The readers disagree. The room decides." };
  if (good.size >= 2) return { state: "settled", answer: [...values][0], why: `${[...good.keys()].join(" and ")} read the same answer.` };
  return { state: "waiting", why: "Needs a second reading, or the room." };
}

type Call = { seatId: string; ok: boolean; answer?: string; confidence?: number };

/** Yes/no and choices: 0 to 100 from the Brier score. Numbers: 100 for closest, by rank. */
export function score(kind: "yesno" | "choice" | "number", answer: string, calls: Call[]) {
  const out = new Map<string, { points: number; toldYouSo: boolean }>();
  const live = calls.filter((c) => c.ok && c.answer !== undefined);
  if (kind === "number") {
    const truth = Number(answer);
    const off = (c: Call) => { const n = Number(c.answer); return Number.isFinite(n) ? Math.abs(n - truth) : Infinity; };
    for (const c of live) {
      const better = live.filter((o) => off(o) < off(c)).length;
      const points = off(c) === Infinity ? 0 : Math.round(100 * (1 - better / live.length));
      out.set(c.seatId, { points, toldYouSo: live.length > 1 && better === 0 && live.filter((o) => off(o) === off(c)).length === 1 });
    }
    return out;
  }
  const right = live.filter((c) => tidy(c.answer!) === tidy(answer)).length;
  for (const c of live) {
    const hit = tidy(c.answer!) === tidy(answer);
    const p = (c.confidence ?? 50) / 100;
    const miss = hit ? 1 - p : p;
    out.set(c.seatId, { points: Math.round(100 * (1 - miss * miss)), toldYouSo: hit && right * 2 < live.length });
  }
  return out;
}
