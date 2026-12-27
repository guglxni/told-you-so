import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Call } from "../shared/seal";
import { cleanAnswer, fits, lowestConfidence, quadratic, tidy } from "../shared/settle";
import { clockTime, keepMyCall, left, myCall, noteRoot, randomHex, say, serverNow, takeSeatFromLink, useNow, useSeat, type MyCall } from "./lib";
import { Crier } from "./Crier";
import { verdict } from "./lines";
import { A, Count, Paper, useDoing, useOnce } from "./parts";
import { Race } from "./Race";
import { Join } from "./Room";
import * as sealer from "./sealer";
import { play } from "./sound";
import { reportOpening } from "./sentry";
import { Settling } from "./Settling";
import { Speak } from "./Speak";

const Invite = lazy(() => import("./Share").then((m) => ({ default: m.Invite })));

export type View = NonNullable<FunctionReturnType<typeof api.looking.view>>;
export type Opened = { ok: true; call: Call } | { ok: false };
const LIVE_MS = 15_000; // anyone who arrives later sees it already open

export function Envelope({ code, id }: { code: string; id: string }) {
  useState(() => takeSeatFromLink(code)); // once, before the first look at the seat
  const seat = useSeat(code);
  const room = useQuery(api.people.room, { code, token: seat?.token });
  const allowed = !!room && (!!room.you || room.isSample);
  const v = useQuery(api.looking.view, allowed ? { id, token: seat?.token } : "skip");
  if (room === undefined || (allowed && v === undefined)) return <main className="page"><p className="quiet">Fetching the envelope</p></main>;
  if (room === null || v === null) return <main className="page narrow"><h1>There is no envelope at this link</h1><p><A to="/">Go to the start</A></p></main>;
  if (!allowed) return <Join code={code} name={room.name} />;
  return <Table v={v!} code={code} roomName={room.name} token={seat?.token} />;
}

function Table({ v, code, roomName, token }: { v: View; code: string; roomName: string; token?: string }) {
  const e = v.envelope, now = useNow();
  const beacon = e.beacon;
  const [opened, setOpened] = useState<Record<string, Opened>>({});
  const [lifted, setLifted] = useState(!!beacon && serverNow() - (e.openedAt ?? 0) > LIVE_MS);
  const live = useRef(!lifted).current;
  const [raced, setRaced] = useState(e.rule.how !== "run");
  const saw = useMutation(api.opening.saw);
  const [cleared, setCleared] = useState(lifted); // the race waits until the cards are out, so only one thing moves at a time
  useEffect(() => { if (!lifted || cleared) return; const t = setTimeout(() => setCleared(true), 1600); return () => clearTimeout(t); }, [lifted, cleared]);

  useEffect(() => { if (e.stage === "locked") sealer.warm(); }, [e.stage]);

  useEffect(() => { if (e.stage === "locked" && e.root) noteRoot(e._id, e.root); }, [e._id, e.stage, e.root]);

  // The moment itself: the key lands in one database update, and every screen lifts its flaps.
  useOnce(!!beacon && !lifted, () => {
    requestAnimationFrame(() => {
      setLifted(true); play("bell");
      const lateMs = Math.round(serverNow() - e.opensAt);
      reportOpening(e.opensAt, lateMs);
      if (token) void saw({ token, id: e._id, lateMs }).catch(() => {});
    });
  });
  // This browser opens every seal itself, one at a time, behind the flaps.
  useOnce(!!beacon, () => { void (async () => {
    for (const s of v.seals) {
      let result: Opened = { ok: false };
      try {
        const call = await sealer.open(s.sealed!, s.commitment, beacon!);
        if (fits(call, { id: e._id, kind: e.kind, options: e.options }, s.seatId)) result = { ok: true, call };
      } catch { /* shown on the card */ }
      setOpened((o) => ({ ...o, [s.seatId]: result }));
    }
  })(); });

  const sealOf = new Map(v.seals.map((s) => [s.seatId as string, s]));
  const scoreOf = new Map(v.calls.map((c) => [c.seatId as string, c]));
  const settled = e.stage === "settled" && raced;
  const friends = v.seats.filter((s) => !s.house && scoreOf.get(s._id)?.ok).map((s) => ({ s, o: opened[s._id] }));
  const word = settled && friends.every((f) => f.o) ? verdict(e.kind, friends.map(({ s, o }) => ({
    right: !!o?.ok && tidy(o.call.answer) === tidy(e.answer!), toldYouSo: !!scoreOf.get(s._id)?.toldYouSo }))) : null;
  const youMayCall = !!v.you && !!token && e.stage === "sealing" && now < e.sealBy;

  const waiting = e.stage === "locked" || (e.stage === "sealing" && now >= e.sealBy); // the lights are down

  return <main className={`page envelope ${waiting ? "locked" : e.stage}`}>
    <div className="question">
      <p className="crumb"><A to={`/r/${code}`}>{roomName}</A></p>
      <h1>{e.question}</h1>
      <p className="rule"><b>What decides it.</b> {e.rule.wording}
        {e.rule.how === "web" && <> Read from <a href={e.rule.source} target="_blank" rel="noreferrer noopener">{new URL(e.rule.source!).hostname}</a>.</>}</p>
      {e.stage === "sealing" && now < e.sealBy && <Count label="Sealing closes in" text={left(e.sealBy - now)} />}
      {waiting && (now < e.opensAt
        ? <Count label="Locked. It opens in" text={left(e.opensAt - now)} last={e.opensAt - now < 10_000} />
        : <div className="count" role="status"><p className="count-label">It is time</p><p className="count-wait">Waiting for the public key</p></div>)}
      {settled && <div className="answer" role="status"><p className="count-label">The answer</p><p className="count-time">{say(e.answer!, e.unit)}</p><p className="quiet">{e.why}</p></div>}
      {e.stage === "no_call" && <div className="answer"><p className="count-label">No answer</p><p>{e.why} Nobody scores.</p></div>}
      {e.root && <p className="root"><span>Fingerprint</span><code>{e.root}</code></p>}
      {beacon && <p><A to={`/check/${e._id}`}>Check it yourself</A></p>}
      {v.sightings.length > 1 && <p className="quiet">{v.sightings.length} screens opened within {(Math.max(...v.sightings) - Math.min(...v.sightings)) / 1000 < 0.1 ? "a tenth of a second" : ((Math.max(...v.sightings) - Math.min(...v.sightings)) / 1000).toFixed(1) + " seconds"} of each other.</p>}
    </div>

    <div className="play">
      {youMayCall && <SealForm v={v} token={token!} />}
      {(e.stage !== "sealing" || now >= e.sealBy) && <Crier line={word ?? (lifted ? "time" : null)} live={live} />}
      <ul className="papers">{[...v.seats].sort((a, b) => Number(a.house) - Number(b.house)).map((s, i) => {
        const seal = sealOf.get(s._id), o = opened[s._id], got = scoreOf.get(s._id);
        const mine = s._id === v.you;
        const changed = seal?.changes ? `Changed ${seal.changes === 1 ? "once" : `${seal.changes} times`} before closing` : null;
        if (!seal) return <Paper key={s._id} order={i} name={s.name} state="missing" note={e.stage === "sealing" ? "Not sealed yet" : "Did not seal"} />;
        const up = lifted && !!o;
        return <Paper key={s._id} order={i} name={mine ? `${s.name} (you)` : s.name} state={up ? "open" : "sealed"}
          stamp={settled && got?.toldYouSo}
          note={s.house ? "Picks at random" : up ? changed : [mine ? "Sealed by you" : "Sealed", changed].filter(Boolean).join(". ")}>
          {!o ? null : o.ok ? <>
            <strong>{say(o.call.answer, e.unit)}{e.kind !== "number" && `, ${o.call.confidence}%`}</strong>
            {o.call.because && <span className="hand">{o.call.because}</span>}
            {settled && got?.points !== undefined && <em className={tidy(o.call.answer) === tidy(e.answer!) ? "right" : "wrong"}>
              {e.kind !== "number" && (tidy(o.call.answer) === tidy(e.answer!) ? "Right. " : "Wrong. ")}{got.points} points</em>}
          </> : <span className="bad">We could not open {s.name}'s seal, so it does not count.</span>}
        </Paper>;
      })}</ul>

      {beacon && e.rule.how === "run" && lifted && <Race signature={beacon.signature} live={live} held={!cleared} onEnd={() => { if (!raced) setRaced(true); }} />}
      {beacon && raced && <Settling v={v} token={token} code={code} opened={opened} />}
      {e.stage === "sealing" && !waiting && v.you && <section><h2>Get your friends in before it closes</h2><Suspense fallback={null}><Invite code={code} room={roomName} ask={{ id: e._id, question: e.question, by: clockTime(e.sealBy) }} /></Suspense></section>}
    </div>
  </main>;
}

function SealForm({ v, token }: { v: View; token: string }) {
  const e = v.envelope, you = v.you!;
  const mine = v.seals.find((s) => s.seatId === you);
  const saved = myCall(e._id);
  const [last, setLast] = useState<MyCall | null>(mine && saved?.commitment === mine.commitment ? saved : null);
  const [changing, setChanging] = useState(false);
  const [answer, setAnswer] = useState(last?.answer ?? "");
  const [confidence, setConfidence] = useState(last?.confidence ?? (e.kind === "choice" && e.options!.length > 2 ? 40 : 70));
  const [because, setBecause] = useState(last?.because ?? "");
  const send = useMutation(api.envelopes.seal);
  const sealing = useDoing();

  if (mine && !changing) return <section className="sealed-note">
    <h2>Your call is sealed</h2>
    {last ? <p>You called <b>{say(last.answer, e.unit)}{e.kind !== "number" && `, ${last.confidence}%`}</b>. Only this browser can show you that.</p>
      : <p>It was sealed on another device, so it can't be shown here until it opens.</p>}
    {last && <details><summary>What we received</summary>
      <p>This is all that left your browser. We can't read it, and the key that can does not exist until {clockTime(e.opensAt)}.</p>
      <pre>{last.sealed.slice(0, 600)}…</pre><p className="root"><span>Fingerprint of your call</span><code>{last.commitment}</code></p></details>}
    <button className="plain" onClick={() => { sealer.warm(); setChanging(true); }}>Change it</button>
  </section>;

  const k = e.options?.length ?? 2, least = lowestConfidence(k);
  const points = (hit: boolean) => Math.round(100 * quadratic(k, Math.max(1 / k, confidence / 100), hit));
  const submit = () => sealing.run(async () => {
    const clean = cleanAnswer(e, answer);
    if (clean === null) throw new Error("Write a plain number.");
    const call: Call = { v: 1, envelopeId: e._id, seatId: you, answer: clean, confidence: e.kind === "number" ? 0 : confidence, because: because.trim(), nonce: randomHex(32) };
    const s = await sealer.seal(call, e.round); // everything readable stays on this side of this line
    await send({ token, id: e._id, ...s });
    const kept = { answer: call.answer, confidence: call.confidence, because: call.because, ...s };
    keepMyCall(e._id, kept); setLast(kept); setChanging(false);
  });
  const choices = e.kind === "yesno" ? ["yes", "no"] : e.options ?? [];
  return <form className="call" onFocus={sealer.warm} onSubmit={(ev) => { ev.preventDefault(); void submit(); }}>
    <h2>{changing ? "Change your call" : "What's your call?"}</h2>
    <Speak id={e._id} token={token} kind={e.kind} options={e.options} onHeard={(h) => {
      if (h.answer) setAnswer(h.answer);
      if (h.confidence !== undefined) setConfidence(Math.max(least, h.confidence));
      if (h.because) setBecause(h.because);
      sealer.warm();
    }} />
    {e.kind === "number"
      ? <label>Your number{e.unit && `, in ${e.unit}`}<input inputMode="decimal" value={answer} onChange={(ev) => setAnswer(ev.target.value)} required maxLength={20} /></label>
      : <fieldset><legend className="unseen">Your answer</legend><div className={`picks ${e.kind === "yesno" ? "two" : ""}`}>{choices.map((c) =>
          <label key={c} className="pick big"><input type="radio" name="answer" checked={answer === c} onChange={() => { setAnswer(c); sealer.warm(); }} required /><span>{say(c)}</span></label>)}</div></fieldset>}
    {e.kind !== "number" && <div className="sure">
      <label htmlFor="sure">How sure are you? <output>{confidence}%</output></label>
      <input id="sure" type="range" min={least} max={100} step={1} value={confidence} onChange={(ev) => setConfidence(Number(ev.target.value))} />
      <p className="quiet">{confidence === least ? `${least}% is a plain guess. ` : ""}Right gets you {points(true)} points. Wrong gets you {points(false)}.</p>
    </div>}
    <label>Why, for the record<input value={because} onChange={(ev) => setBecause(ev.target.value)} maxLength={200} placeholder="Optional. Your friends read it when it opens" /></label>
    <div className="acts"><button disabled={sealing.busy || !answer}>{sealing.busy ? "Sealing" : "Seal it"}</button>
      {changing && <button type="button" className="plain" onClick={() => setChanging(false)}>Keep the old one</button>}</div>
    {sealing.note}
  </form>;
}
