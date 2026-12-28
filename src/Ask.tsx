import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { clockTime, go, serverNow, useSeat } from "./lib";
import { A, useDoing } from "./parts";

const MIN = 60_000;
const local = (ms: number) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * MIN); return d.toISOString().slice(0, 16); };
const at = (days: number, hour: number) => { const d = new Date(serverNow()); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.getTime(); };
const next = (hour: number) => (at(0, hour) > serverNow() + 10 * MIN ? at(0, hour) : at(1, hour));

const WHEN = [
  { key: "now", label: "In a few minutes", times: () => [serverNow() + 3 * MIN, serverNow() + 3 * MIN + 10_000] },
  { key: "hour", label: "In an hour", times: () => [serverNow() + 55 * MIN, serverNow() + 60 * MIN] },
  { key: "nine", label: "At 9 PM", times: () => [next(21) - 5 * MIN, next(21)] },
  { key: "midnight", label: "At midnight", times: () => [at(1, 0) - 5 * MIN, at(1, 0)] },
  { key: "own", label: "Pick times", times: () => [serverNow() + 60 * MIN, serverNow() + 65 * MIN] },
] as const;

export function Ask({ code, readsPages }: { code: string; readsPages: boolean }) {
  const seat = useSeat(code);
  const room = useQuery(api.people.room, { code, token: seat?.token });
  const create = useMutation(api.envelopes.create);
  const asking = useDoing();
  const [kind, setKind] = useState<"yesno" | "choice" | "number">("yesno");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const [unit, setUnit] = useState("");
  const [wording, setWording] = useState("");
  const [how, setHow] = useState<"friends" | "web">("friends");
  const [source, setSource] = useState("");
  const [yes, setYes] = useState("");
  const [no, setNo] = useState("");
  const [when, setWhen] = useState<(typeof WHEN)[number]["key"]>("now");
  const [minutes, setMinutes] = useState("3");
  const [own, setOwn] = useState(() => { const [s, o] = WHEN[4].times(); return { sealBy: local(s), opensAt: local(o) }; });
  const [settle, setSettle] = useState("");

  if (room === undefined) return <main className="page"><p className="quiet">Finding the room</p></main>;
  if (!room?.you || !seat) return <main className="page narrow"><h1>You need a seat to ask</h1><p><A to={`/r/${code}`}>Go to the room</A></p></main>;

  const submit = () => asking.run(async () => {
    const [sealBy, opensAt] = when === "own" ? [new Date(own.sealBy).getTime(), new Date(own.opensAt).getTime()] : when === "now" ? [serverNow() + Number(minutes) * MIN, serverNow() + Number(minutes) * MIN + 10_000] : WHEN.find((w) => w.key === when)!.times();
    const settleAt = settle ? new Date(settle).getTime() : opensAt;
    const words = (t: string) => t.split(",").map((x) => x.trim()).filter(Boolean);
    const outcomes = how === "web" && kind === "yesno" && words(yes).length && words(no).length
      ? { by: "phrases" as const, list: [{ answer: "yes", says: words(yes) }, { answer: "no", says: words(no) }] } : undefined;
    const id = await create({
      token: seat.token, roomId: room._id, question, kind, sealBy, opensAt,
      options: kind === "choice" ? options.split("\n").map((o) => o.trim()).filter(Boolean) : undefined,
      unit: kind === "number" ? unit : undefined,
      rule: { how, source: how === "web" ? source.trim() : undefined, wording, outcomes, settleAt },
    });
    go(`/r/${code}/e/${id}`);
  });

  return <main className="page narrow">
    <p><A to={`/r/${code}`}>{room.name}</A></p>
    <h1>What do you all disagree about?</h1>
    <form className="ask" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label>Question<textarea value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} rows={2} required placeholder="Will Kabir be on time on Friday?" /></label>
      <fieldset><legend>Kind of answer</legend><div className="picks">
        {([["yesno", "Yes or no"], ["choice", "One of a few"], ["number", "A number"]] as const).map(([k, label]) =>
          <label key={k} className="pick"><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} /><span>{label}</span></label>)}
      </div></fieldset>
      {kind === "choice" && <label>Options, one on each line<textarea value={options} onChange={(e) => setOptions(e.target.value)} rows={4} required placeholder={"Thai\nPizza\nWhatever is open"} /></label>}
      {kind === "number" && <label>Unit, if it has one<input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} placeholder="minutes" /></label>}
      <label>What decides it<textarea value={wording} onChange={(e) => setWording(e.target.value)} maxLength={400} rows={2} required
        placeholder="Yes if Kabir is at the table by 8:00 PM on Friday." /></label>
      <p className="quiet">Be exact. This is part of the fingerprint, and nobody can change it once you ask.</p>
      <fieldset><legend>Who finds the answer</legend><div className="picks">
        <label className="pick"><input type="radio" name="how" checked={how === "friends"} onChange={() => setHow("friends")} /><span>We do, by vote</span></label>
        <label className="pick"><input type="radio" name="how" checked={how === "web"} onChange={() => setHow("web")} /><span>A web page</span></label>
      </div></fieldset>
      {how === "web" && <><label>Address of the page<input type="url" value={source} onChange={(e) => setSource(e.target.value)} required pattern="https://.+" placeholder="https://" /></label>
        <p className="quiet">{readsPages ? "It is read when it settles, with the exact line and a picture. One reader never settles it alone, so more than half of you confirm."
          : "The page reader is not set up on this copy of the app, so you will read the page yourselves and vote."}</p>
        {kind === "yesno" && <div className="row">
          <label>Words that mean yes<input value={yes} onChange={(e) => setYes(e.target.value)} maxLength={300} placeholder="India won" /></label>
          <label>Words that mean no<input value={no} onChange={(e) => setNo(e.target.value)} maxLength={300} placeholder="Australia won, match drawn" /></label>
        </div>}</>}
      <fieldset><legend>When it opens</legend><div className="picks">
        {WHEN.map((w) => <label key={w.key} className="pick"><input type="radio" name="when" checked={when === w.key} onChange={() => setWhen(w.key)} /><span>{w.label}</span></label>)}
      </div>
        {when === "own" ? <div className="row">
          <label>Sealing closes<input type="datetime-local" value={own.sealBy} onChange={(e) => setOwn({ ...own, sealBy: e.target.value })} required /></label>
          <label>Opens<input type="datetime-local" value={own.opensAt} onChange={(e) => setOwn({ ...own, opensAt: e.target.value })} required /></label>
        </div> : when === "now" ? <><label className="after">Minutes to seal<input type="number" inputMode="numeric" min={1} max={720} step={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} required /></label>
          <p className="quiet">It opens ten seconds after sealing closes.</p></> : <p className="quiet">Sealing closes {clockTime(WHEN.find((w) => w.key === when)!.times()[0])}.</p>}
      </fieldset>
      <label>Settle it later than that<input type="datetime-local" value={settle} onChange={(e) => setSettle(e.target.value)} /></label>
      <p className="quiet">Leave this empty if you will know the answer as soon as it opens.</p>
      <button disabled={asking.busy}>{asking.busy ? "Putting it on the table" : "Put it on the table"}</button>
      {asking.note}
    </form>
  </main>;
}
