import { useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../convex/_generated/api";
import { inspect, type Proof } from "../shared/check";
import { QUICKNET, openingTime } from "../shared/seal";
import { notedRoot } from "./lib";
import { Lone, CopyButton } from "./parts";

const TRUTHS: [string, string, string][] = [
  ["We can't read a call early", "Yes", "Our server never holds the call or the key."],
  ["Nobody can change a call after closing", "Yes, once you have seen the fingerprint", "The call would stop matching. Your browser notes the fingerprint while the envelope is locked, and this page compares it."],
  ["Nobody can change the question or the rule", "Yes, once you have seen the fingerprint", "Both are part of it."],
  ["We can't quietly drop a call after closing", "Yes, once you have seen the fingerprint", "Every seal is part of it, so a missing one shows."],
  ["It proves who typed the call", "No", "It proves which seat's link was used."],
  ["It can't fail", "No", "If enough drand operators worked together they could open early, and if drand shut down first it would never open."],
  ["It protects you from a tampered page", "No", "We serve this page. The code is public, and scripts/check.ts in it repeats these checks without us."],
];

export default function Check({ id }: { id: string }) {
  const found = useQuery(api.looking.proof, { id }) as Proof | null | undefined;
  const [bent, setBent] = useState<"" | "question" | "seal">("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof inspect>> | null>(null);
  const proof = useMemo(() => {
    if (!found || !bent) return found;
    const p = structuredClone(found);
    if (bent === "question") p.terms[1] = swap(String(p.terms[1]));
    else if (p.seals[0]) p.seals[0].commitment = p.seals[0].commitment.replace(/^./, (c) => (c === "0" ? "1" : "0"));
    return p;
  }, [found, bent]);
  const noted = notedRoot(id);
  useEffect(() => { let live = true; setResult(null); if (proof) void inspect(proof).then((r) => { if (live) setResult(r); }); return () => { live = false; }; }, [proof]);

  if (found === undefined) return <main className="page"><p className="quiet">Fetching the proof</p></main>;
  if (!found || !proof) return <main className="page narrow"><h1>Nothing to check yet</h1><p>An envelope can be checked once it has opened.</p><Lone sealed /></main>;
  return <main className="page narrow check">
    <h1>Check it yourself</h1>
    <p>Your browser just repeated every step for <b>{String(proof.terms[1])}</b> Nothing here takes our word for it.</p>
    <ul className="checks" aria-live="polite">{result ? result.map((r) => <li key={r.what} className={r.ok ? "pass" : "fail"}><b>{r.ok ? "Holds" : "Broken"}</b><span>{r.what}</span></li>) : <li>Checking</li>}
      {result && <li className={noted && noted !== proof.root ? "fail" : "pass"}><b>{!noted ? "Unknown" : noted === proof.root ? "Holds" : "Broken"}</b><span>{noted ? "The fingerprint is the one this browser noted while the envelope was locked." : "This browser did not see the envelope while it was locked, so it can't compare. Ask a friend who did."}</span></li>}</ul>
    <div className="acts">
      {bent ? <button onClick={() => setBent("")}>Put it back</button> : <>
        <button onClick={() => setBent("question")}>Change one letter of the question</button>
        <button className="plain" onClick={() => setBent("seal")} disabled={!found.seals.length}>Change one character of a seal</button></>}
    </div>
    <h2>What this proves, and what it doesn't</h2>
    <table className="truths"><tbody>{TRUTHS.map(([claim, yes, why]) => <tr key={claim}><th scope="row">{claim}</th><td><b>{yes}.</b> {why}</td></tr>)}</tbody></table>
    <h2>The parts</h2>
    <dl className="facts">
      <dt>Fingerprint fixed at closing</dt><dd><code>{proof.root}</code></dd>
      <dt>Public key that opened it</dt><dd><code>{proof.beacon.signature}</code></dd>
      <dt>From</dt><dd>drand quicknet, round {proof.beacon.round.toLocaleString("en")}, published {new Date(openingTime(proof.beacon.round)).toLocaleString()}. <a href={`https://api.drand.sh/${QUICKNET.hash}/public/${proof.beacon.round}`} target="_blank" rel="noreferrer">Read it from drand</a></dd>
    </dl>
    <p><CopyButton text={JSON.stringify(found, null, 2)}>Copy the whole proof</CopyButton> <CopyButton text={location.href}>Copy this page's link</CopyButton></p>
    <p className="quiet">Anyone with this link can read these opened calls, with the names on them.</p>
  </main>;
}

/** Turns one letter into another, somewhere in the middle. */
function swap(text: string) {
  const at = Math.max(0, [...text].findIndex((c, i) => i >= text.length / 2 && /[a-z]/i.test(c)));
  return text.slice(0, at) + (text[at] === "o" ? "a" : "o") + text.slice(at + 1);
}
