import usePresence from "@convex-dev/presence/react";
import { useMutation, useQuery } from "convex/react";
import { Suspense, lazy, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { clockTime, keepMyName, keepSeat, left, myName, randomHex, say, takeSeatFromLink, useSeat, useNow, go } from "./lib";
import { A, CopyButton, Lone, useDoing, useOnce } from "./parts";

const Invite = lazy(() => import("./Share").then((m) => ({ default: m.Invite })));

export function Join({ code, name: roomName }: { code: string; name: string }) {
  const join = useMutation(api.people.join);
  const [name, setName] = useState(myName());
  const joining = useDoing();
  return <main className="page narrow">
    <h1>Take a seat at {roomName}</h1>
    <p>Your friends seal predictions here. Nobody can read them until they all open at once.</p>
    <form className="row" onSubmit={(e) => { e.preventDefault(); void joining.run(async () => {
      const token = randomHex(32);
      await join({ code, name, token });
      keepMyName(name.trim()); keepSeat({ code, token, roomName });
    }); }}>
      <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required autoFocus /></label>
      <button disabled={joining.busy}>{joining.busy ? "Sitting down" : "Take a seat"}</button>
    </form>
    {joining.note}
  </main>;
}

function Here({ roomId, token, names }: { roomId: Id<"rooms">; token: string; names: Map<string, string> }) {
  const here = usePresence(api.presence, roomId, token)?.filter((p) => p.online) ?? [];
  if (!here.length) return null;
  return <p className="quiet here">Here now: {here.map((p) => names.get(p.userId) ?? "someone").sort().join(", ")}</p>;
}

export function Room({ code }: { code: string }) {
  useState(() => takeSeatFromLink(code)); // once, before the first look at the seat
  const seat = useSeat(code);
  const room = useQuery(api.people.room, { code, token: seat?.token });
  const now = useNow(1000);
  const again = useMutation(api.practice.again);
  const racing = useDoing(), keeping = useDoing();
  const mine = useQuery(api.people.me), keep = useMutation(api.people.keep);
  useOnce(!!room && !!seat && seat.roomName !== room.name, () => keepSeat({ ...seat!, roomName: room!.name }));

  if (room === undefined) return <main className="page"><p className="quiet">Finding the room</p></main>;
  if (room === null) return <main className="page narrow"><h1>There is no room at this link</h1><p>Ask your friend to send it again, or <A to="/">start your own</A>.</p></main>;
  if (!room.you && !room.isSample) return <Join code={code} name={room.name} />;

  const alone = room.seats.filter((s) => !s.house).length < 2;
  const names = new Map(room.seats.map((s) => [s._id as string, s.name]));
  const table = [...room.seats].sort((a, b) => b.points / (b.scored || 1) - a.points / (a.scored || 1) || b.stamps - a.stamps);
  const status = (e: (typeof room.envelopes)[number]) =>
    e.stage === "sealing" ? `Seal within ${left(e.sealBy - now)}. ${e.sealed} sealed`
      : e.stage === "locked" ? `Locked. Opens ${e.opensAt - now > 86_400_000 ? clockTime(e.opensAt) : `in ${left(e.opensAt - now)}`}`
      : e.stage === "open" ? (now < e.settleAt ? `Opened. Settles ${clockTime(e.settleAt)}` : "Opened. Not settled yet")
      : e.stage === "settled" ? `Settled: ${say(e.answer!, e.unit)}` : "No answer. The room said it can't be told";

  return <main className="page">
    <div className="room-head">
      <div><h1>{room.name}</h1>
        {room.isSample ? <p>Made-up friends, real seals. These went through the same sealing, public key and scoring as any room.</p>
          : <Here roomId={room._id} token={seat!.token} names={names} />}</div>
      {!room.isSample && <p className="acts"><A className="button" to={`/r/${code}/ask`}>Ask something</A>
        {room.seats.some((s) => s.house) && <button className="plain" disabled={racing.busy} onClick={() => racing.run(async () => {
          go(`/r/${code}/e/${await again({ token: seat!.token, roomId: room._id })}`);
        })}>Race again</button>}</p>}
      {racing.note}
    </div>
    <div className="cols">
      <section>
        <h2 className="unseen">Envelopes</h2>
        {room.envelopes.length === 0 && <div className="empty"><Lone /><p>Nothing on the table yet. Ask the first question, something you all disagree about.</p></div>}
        <ul className="tickets">{room.envelopes.map((e) => <li key={e._id} className={e.stage}>
          <A to={`/r/${code}/e/${e._id}`}><strong>{e.question}</strong><span>{status(e)}</span></A>
        </li>)}</ul>
        {!room.isSample && <section className="block"><h2>{alone ? "Bring your friends" : "Invite more friends"}</h2><Suspense fallback={null}><Invite code={code} room={room.name} /></Suspense></section>}
      </section>
      <aside>
        <h2>The table</h2>
        <table className="scores"><thead><tr><th>Friend</th><th>Average</th><th>Calls</th><th>Told you so</th></tr></thead>
          <tbody>{table.map((s) => <tr key={s._id} className={s._id === room.you ? "you" : ""}>
            <td>{s.name}{s._id === room.you && " (you)"}</td>
            <td>{s.scored ? Math.round(s.points / s.scored) : "None yet"}</td><td>{s.scored}</td><td>{s.stamps}</td>
          </tr>)}</tbody></table>
        <p className="quiet">Points out of 100 for each settled call. Honest doubt beats a confident miss.</p>
        {!room.isSample && <><h2>Your seat</h2>
          <p><CopyButton text={`${location.origin}/r/${code}#seat=${seat!.token}`}>Copy my own seat link</CopyButton></p>
          <p className="quiet">Your seat link moves your seat to another device. Whoever has it can seal and vote as you, so keep it to yourself.</p>
          {mine && (mine.some((s) => s.seatId === room.you) ? <p>This seat is in <A to="/me">your record</A>.</p>
            : <p><button className="plain" disabled={keeping.busy} onClick={() => keeping.run(() => keep({ token: seat!.token, roomId: room._id }))}>Keep this seat in my record</button></p>)}
          {keeping.note}</>}
      </aside>
    </div>
  </main>;
}
