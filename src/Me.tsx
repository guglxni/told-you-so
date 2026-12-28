import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { go, keepSeat, mySeats, randomHex, seatIn } from "./lib";
import { KeepSeat } from "./Seat";
import { A, Lone, useDoing } from "./parts";

/** Every seat you kept, on any device, and how you have done across all of them. */
export function Me() {
  const me = useQuery(api.people.me);
  const move = useMutation(api.people.moveSeat);
  const moving = useDoing();
  if (me === undefined) return <main className="page"><p className="quiet">Finding your record</p></main>;
  if (me === null) return <main className="page narrow"><h1>Your record</h1><p>Sign in at the top of the page to see it. You don't need an account to play.</p><Lone sealed /></main>;
  const calls = me.reduce((n, s) => n + s.scored, 0), points = me.reduce((n, s) => n + s.points, 0), stamps = me.reduce((n, s) => n + s.stamps, 0);
  return <main className="page narrow">
    <h1>Your record</h1>
    {calls > 0 ? <p>{calls} settled {calls === 1 ? "call" : "calls"}, {Math.round(points / calls)} points on average, and {stamps} told you so.</p>
      : <p>Nothing settled yet.</p>}
    {me.length === 0 && <p>Choose "Keep this seat" for a room you play in. It shows up here on every device.</p>}
    <ul className="lines">{me.map((s) => <li key={s.seatId}>
      {seatIn(s.code) ? <A to={`/r/${s.code}`}>{s.room}, as {s.name}</A>
        : <>{s.room}, as {s.name} <button className="plain" disabled={moving.busy} onClick={() => moving.run(async () => {
            const token = randomHex(32);
            await move({ seatId: s.seatId as Id<"seats">, token });
            keepSeat({ code: s.code, token, roomName: s.room });
            go(`/r/${s.code}`);
          })}>Use it on this device</button></>}
    </li>)}</ul>
    {me.length > 0 && <p className="quiet">Using a seat here takes it away from the device that had it.</p>}
    {moving.note}
    {mySeats().slice(0, 10).map((s) => <KeepSeat key={s.code} code={s.code} named />)}
  </main>;
}
