import { useMutation } from "convex/react";
import { Suspense, lazy, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Opened, View } from "./Envelope";
import { clockTime, go, say, serverNow } from "./lib";
import { useDoing } from "./parts";
import { KeepSeat, useSealTime } from "./Seat";

const Share = lazy(() => import("./Share").then((m) => ({ default: m.Share })));

const READERS: Record<string, string> = { daytona: "Daytona", instabox: "Instabox", convex: "Convex", firecrawl: "Firecrawl" };
const DID: Record<string, string> = {
  daytona: "ran the race on its own machine", instabox: "ran it again on a second machine",
  convex: "ran it here, standing in for a machine that isn't connected", firecrawl: "read the page",
};

export function Settling({ v, token, code, opened }: { v: View; token?: string; code: string; opened: Record<string, Opened> }) {
  const e = v.envelope;
  const early = serverNow() < e.rule.settleAt;
  const runs = v.readings.filter((r) => r.output);
  const missing = e.rule.how === "run" ? v.machines.filter((m) => !v.readings.some((r) => r.reader === m)) : [];
  const same = runs.length > 1 && runs.every((r) => r.output === runs[0].output);
  const readAgain = useMutation(api.pages.readAgain);
  const reading = useDoing();

  if (early) return <section className="settle"><h2>It settles later</h2><p>The answer is looked for on {clockTime(e.rule.settleAt)}. The calls above are fixed until then and after.</p></section>;
  return <>
    {(v.readings.length > 0 || missing.length > 0) && <section className="settle">
      <h2>{e.rule.how === "run" ? "What the machines printed" : "What the reader found"}</h2>
      <ul className="readings">
        {v.readings.map((r) => <li key={r._id} className={r.problem ? "reading bad" : "reading"}>
          <p><b>{READERS[r.reader]}</b> {DID[r.reader]}</p>
          {r.value !== undefined && <p className="value">{say(r.value, e.unit)}</p>}
          {r.quote && r.value === undefined && !r.problem && <p>These are the words. You say what they mean.</p>}
          {r.quote && <blockquote>{r.quote}</blockquote>}
          {r.picture && <a href={r.picture} target="_blank" rel="noreferrer"><img src={r.picture} alt="The page as it looked when it was read" loading="lazy" /></a>}
          {r.output && <pre>{r.output.slice(0, 220)}…</pre>}
          {r.problem && <p className="problem">Not counted. {r.problem}</p>}
        </li>)}
        {missing.map((m) => <li key={m} className="reading waiting"><p><b>{READERS[m]}</b> is still running it</p></li>)}
      </ul>
      {runs.length > 1 && <p>{same ? "Both printouts are the same, byte for byte." : "The printouts differ."}</p>}
      {e.rule.how === "web" && e.stage === "open" && token && v.readings.length > 0 && <p><button className="plain" disabled={reading.busy} onClick={() => reading.run(() => readAgain({ token, id: e._id }))}>Read the page again</button></p>}
      {reading.note}
    </section>}
    <Vote v={v} token={token} />
    {e.stage === "settled" && <Result v={v} opened={opened} />}
    {token && e.stage === "settled" && <KeepSeat code={code} />}
    {token && e.rule.how === "run" && e.stage === "settled" && <Again v={v} token={token} code={code} />}
  </>;
}

function Vote({ v, token }: { v: View; token?: string }) {
  const e = v.envelope, vote = useMutation(api.settling.vote), voting = useDoing();
  const [number, setNumber] = useState("");
  if (!token || !v.you || !e.callsRead) return null;
  const choices = [...(e.kind === "yesno" ? ["yes", "no"] : e.options ?? []), "cant_tell"];
  const mine = v.votes.find((x) => x.seatId === v.you)?.answer;
  const cast = (answer: string) => voting.run(() => vote({ token, id: e._id, answer }));
  const friends = v.seats.filter((s) => !s.house), sealers = friends.filter((s) => v.seals.some((x) => x.seatId === s._id));
  const deciders = sealers.length ? sealers : friends, room = deciders.length;
  if (!deciders.some((s) => s._id === v.you)) return e.stage === "open" ? <section className="settle"><h2>Your friends decide</h2><p>Only those who sealed a call can settle this one.</p></section> : null;
  const count = (a: string) => v.votes.filter((x) => x.answer === a).length;
  const found = v.readings.find((r) => r.value !== undefined && !r.problem)?.value;
  const body = <>
    {e.kind === "number" ? <form className="row" onSubmit={(ev) => { ev.preventDefault(); void cast(number); }}>
      <label>The number{e.unit && `, in ${e.unit}`}<input inputMode="decimal" value={number} onChange={(ev) => setNumber(ev.target.value)} required placeholder={found} /></label>
      <button disabled={voting.busy}>Vote</button><button type="button" className="plain" onClick={() => cast("cant_tell")}>It can't be told</button></form>
      : <div className="picks">{choices.map((c) => <button key={c} type="button" className={`vote ${mine === c ? "on" : ""}`} aria-pressed={mine === c} disabled={voting.busy} onClick={() => cast(c)}>
        {say(c)}{count(c) > 0 && <span>{count(c)}</span>}</button>)}</div>}
    {mine && <p className="quiet">You voted {say(mine, e.unit)}. {v.votes.length} of {room} have voted.</p>}
    {voting.note}
  </>;
  if (e.stage !== "open") return <details className="settle"><summary>Not right? You can overrule it</summary><p>If more than half of you agree on another answer, it changes and every score follows.</p>{body}</details>;
  return <section className="settle"><h2>{room === 1 ? "Do you agree?" : "You decide"}</h2>
    <p>{e.why && e.rule.how !== "friends" ? `${e.why} ` : ""}{room === 1 ? "You are the only friend at this table, so your word settles it." : `More than half of the ${room} of you who can vote must pick the same answer.`}</p>{body}</section>;
}

function Result({ v, opened }: { v: View; opened: Record<string, Opened> }) {
  const e = v.envelope;
  const rows = v.seats.flatMap((s) => {
    const c = v.calls.find((x) => x.seatId === s._id), o = opened[s._id];
    if (c?.points === undefined || !o?.ok) return [];
    return [{ id: s._id, name: s.name, call: say(o.call.answer, e.unit) + (e.kind === "number" ? "" : `, ${o.call.confidence}%`), points: c.points, stamp: !!c.toldYouSo }];
  }).sort((a, b) => b.points - a.points);
  if (!rows.length) return null;
  const answer = say(e.answer!, e.unit), mine = rows.find((r) => r.id === v.you);
  return <section className="settle">
    <div className="result">
      <p className="result-q">{e.question}</p><p className="result-a">{answer}</p>
      <ol>{rows.map((r) => <li key={r.id}><b>{r.name}</b><span>{r.call}</span>{r.stamp && <i>told you so</i>}<span className="pts">{r.points}</span></li>)}</ol>
      <p className="quiet">Sealed before {clockTime(e.sealBy)}, opened {clockTime(e.opensAt)}. Told You So</p>
    </div>
    <h2 className="share-head">Show everyone</h2>
    <Suspense fallback={null}><Share link={location.origin} text={`${e.question} It was ${answer}. ${mine?.stamp ? "Told you so." : "We all sealed our calls before anyone knew."}`}
      scene={{ kind: "result", question: e.question, answer, rows: rows.map(({ id, ...r }) => r) }}>
      <p>The picture has everyone's names and calls on it. The link goes to the front page, not to your room.</p></Share></Suspense>
  </section>;
}

function Again({ v, token, code }: { v: View; token: string; code: string }) {
  const again = useMutation(api.practice.again), racing = useDoing(), time = useSealTime();
  if (!v.seats.some((s) => s.house)) return null;
  return <div className="acts">{time.pick}<button disabled={racing.busy} onClick={() => racing.run(async () => { go(`/r/${code}/e/${await again({ token, roomId: v.envelope.roomId, seconds: time.seconds })}`); })}>Race again</button>{racing.note}</div>;
}
