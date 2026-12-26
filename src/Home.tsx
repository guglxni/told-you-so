import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { go, keepMyName, keepSeat, mySeats, myName, newCode, randomHex } from "./lib";
import { A, Paper, useDoing } from "./parts";

export function Home({ sample }: { sample: string | null }) {
  const [name, setName] = useState(myName());
  const [roomName, setRoomName] = useState("");
  const begin = useMutation(api.practice.begin);
  const createRoom = useMutation(api.people.createRoom);
  const practice = useDoing(), making = useDoing();
  const rooms = mySeats().slice(0, 6);

  const tryIt = () => practice.run(async () => {
    const seat = { code: newCode(), token: randomHex(32), roomName: "Practice table" };
    const who = name.trim() || "You";
    const id = await begin({ code: seat.code, token: seat.token, name: who });
    keepMyName(name.trim()); keepSeat(seat);
    go(`/r/${seat.code}/e/${id}`);
  });
  const make = () => making.run(async () => {
    const seat = { code: newCode(), token: randomHex(32), roomName: roomName.trim() };
    await createRoom({ code: seat.code, token: seat.token, name, roomName });
    keepMyName(name.trim()); keepSeat(seat);
    go(`/r/${seat.code}`);
  });

  return <main className="page home">
    <section className="lead">
      <h1><span>Everyone calls it. </span><span>Nobody can peek. </span><span>Not even us.</span></h1>
      <p>Your group chat is full of people who knew it all along. Here each of you seals a call first. At the second you chose, every envelope opens on every screen, and the record shows who was right.</p>
      <form className="try" onSubmit={(e) => { e.preventDefault(); void tryIt(); }}>
        <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" placeholder="So your friends know the envelope" /></label>
        <button disabled={practice.busy}>{practice.busy ? "Laying the table" : "Try it in a minute"}</button>
      </form>
      <p className="quiet">You get 30 seconds to seal a call on a marble race. Then it opens.</p>
      {practice.note}
      {sample && <p><A to={`/r/${sample}`}>Open the sample room</A>, already sealed, opened and settled.</p>}
    </section>
    <ul className="papers lead-papers" aria-hidden="true">
      <Paper name="Asha" state="open" stamp order={0}><strong>Yes, 90%</strong><span>He said that last year too.</span></Paper>
      <Paper name="Ben" state="sealed" order={1} />
      <Paper name="Chi" state="sealed" order={2} />
    </ul>
    <section className="block">
      <h2>Start a room for your friends</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); void make(); }}>
        <label>Room name<input value={roomName} onChange={(e) => setRoomName(e.target.value)} maxLength={40} placeholder="Flat 4" required /></label>
        <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required /></label>
        <button disabled={making.busy}>{making.busy ? "Making it" : "Start a room"}</button>
      </form>
      {making.note}
      <p className="quiet">No account and nothing to install. Your seat is a secret kept in this browser.</p>
    </section>
    {rooms.length > 0 && <section className="block">
      <h2>Your rooms</h2>
      <ul className="lines">{rooms.map((r) => <li key={r.code}><A to={`/r/${r.code}`}>{r.roomName || `Room ${r.code}`}</A></li>)}</ul>
    </section>}
    <section className="block">
      <h2>How it stays shut</h2>
      <ol className="steps">
        <li>Your browser locks your call before it leaves your phone. The server gets text it cannot read.</li>
        <li>The key is a number that <a href="https://drand.love" target="_blank" rel="noreferrer">drand</a>, a public clock run by many organisations, publishes at the opening second. Until then it does not exist.</li>
        <li>When sealing closes, one fingerprint is fixed over the question, the rule and every seal. Change a letter and it no longer matches.</li>
        <li>Two separate readers must find the same answer, or more than half of you who sealed must agree on it.</li>
      </ol>
    </section>
  </main>;
}
