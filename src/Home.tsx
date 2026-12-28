import { useMutation } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import { quadratic } from "../shared/settle";
import { Demo } from "./Demo";
import { go, keepMyName, keepSeat, mySeats, myName, newCode, randomHex } from "./lib";
import { Light } from "./Light";
import { Night } from "./Night";
import { A, Paper, useDoing } from "./parts";
import { Race } from "./Race";
import { useSealTime } from "./Seat";

export function Home({ sample }: { sample: string | null }) {
  const [name, setName] = useState(myName());
  const [roomName, setRoomName] = useState("");
  const begin = useMutation(api.practice.begin);
  const createRoom = useMutation(api.people.createRoom);
  const practice = useDoing(), making = useDoing();
  const time = useSealTime();
  const rooms = mySeats().slice(0, 6);

  const tryIt = () => practice.run(async () => {
    const seat = { code: newCode(), token: randomHex(32), roomName: "Practice table" };
    const who = name.trim() || "You";
    const id = await begin({ code: seat.code, token: seat.token, name: who, seconds: time.seconds });
    keepMyName(name.trim()); keepSeat(seat);
    go(`/r/${seat.code}/e/${id}`);
  });
  const make = () => making.run(async () => {
    const seat = { code: newCode(), token: randomHex(32), roomName: roomName.trim() };
    await createRoom({ code: seat.code, token: seat.token, name, roomName });
    keepMyName(name.trim()); keepSeat(seat);
    go(`/r/${seat.code}`);
  });

  const lines = rooms.length > 0 && <section className="yours"><h2>Your rooms</h2>
    <ul>{rooms.map((r) => <li key={r.code}><A to={`/r/${r.code}`}>{r.roomName || `Room ${r.code}`}</A></li>)}</ul></section>;
  const you = name.trim();

  return <main className="home">
    <section className="hero" onPointerMove={lean}>
      <Light />
      <div className="lead">
        <h1><span>Everyone calls it. </span><span>Nobody can peek. </span><span>Not even us.</span></h1>
        <p>Seal a prediction with your friends. Every envelope opens at the same second, and the record shows who was right.</p>
        <form className="try" onSubmit={(e) => { e.preventDefault(); void tryIt(); }}>
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" placeholder="It goes on your envelope" /></label>
          {time.pick}
          <button disabled={practice.busy}>{practice.busy ? "Laying the table" : "Start a race"}</button>
        </form>
        {practice.note}
        <p className="quiet">You call a marble race. No account needed.{sample && <> Or <A to={`/r/${sample}`}>open the sample room</A>.</>}</p>
      </div>
      <div className="pile" aria-hidden="true">
        <ul className="papers"><Paper name="Asha" state="open" stamp><strong>No, 90%</strong><span className="hand">He has never once been early.</span></Paper>
          <Paper name={you || "You"} state="sealed" /></ul>
        <span className="hand address">{you || "Your call"}</span>
      </div>
    </section>
    {lines}

    <Night />

    <section className="band prove">
      <h2>Don't take our word for it</h2>
      <p>Seal a line here. This uses the app's own sealing code, and nothing you write is sent to us. The key comes from <a href="https://drand.love" target="_blank" rel="noreferrer">drand</a>, a public clock run by many organisations.</p>
      <Demo />
    </section>

    <Marbles />
    <Doubt />

    <section className="band decide">
      <h2>One opinion never settles it</h2>
      <ul className="prints">{["Daytona", "Convex"].map((who) => <li key={who}>
        <p>{who} printed</p><pre>{RACE}…</pre><b>Ember</b></li>)}</ul>
      <div className="routes">
        <p><b>Two readers must match.</b> These are real printouts of one race on 28 December 2026, the same to the last character. <a href="https://bright-aardvark-779.convex.site/check/j978fxbr6t8f6cmhf78er68dwx8mwc8z">Check that race yourself</a>.</p>
        <p><b>Or most of you decide.</b> When more than half of those who sealed agree, that settles it, even over a reader.</p>
      </div>
    </section>

    <section className="band honest">
      <h2>What we can't promise</h2>
      <ul>
        <li>It shows whose seat made a call, not who was typing.</li>
        <li>If enough drand operators worked together, they could open calls early.</li>
        <li>We serve this page, so you are trusting its code. <a href="https://github.com/guglxni/told-you-so" target="_blank" rel="noreferrer">Read it on GitHub</a>.</li>
      </ul>
    </section>

    <section className="start" id="start">
      <div className="invitation">
        <h2>Start a room for your friends</h2>
        <form onSubmit={(e) => { e.preventDefault(); void make(); }}>
          <label>Room name<input value={roomName} onChange={(e) => setRoomName(e.target.value)} maxLength={40} placeholder="Flat 4" required /></label>
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required /></label>
          <button disabled={making.busy}>{making.busy ? "Making it" : "Start a room"}</button>
        </form>
        {making.note}
        <p className="quiet">Up to 20 friends join by link. You get a picture to post, too. Your seat is a secret kept in this browser.</p>
      </div>
    </section>
    <footer className="foot"><p>Told You So</p><p>Sounds made with <a href="https://elevenlabs.io" target="_blank" rel="noreferrer">elevenlabs.io</a></p><p><a href="https://github.com/guglxni/told-you-so" target="_blank" rel="noreferrer">Source code</a></p></footer>
  </main>;
}

/** The envelopes shift a little towards the pointer, the near one more than the far one. */
function lean(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget, x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
  el.style.setProperty("--lean-x", x.toFixed(3)); el.style.setProperty("--lean-y", y.toFixed(3));
}

/** The start of what both machines printed for a race on the live app. */
const RACE = '{"winner":"Ember","ticks":[[12,26,13,8,13,15],[28,46,45,26,42,34],[52,76,56,55,71,51],[84,106,79,87,99,59],[113,137,102,99,131,89]';

/** The practice race, run here for show. It uses the same code as a real one, with a made-up key. */
function Marbles() {
  const [key, setKey] = useState(() => randomHex(48)), [on, setOn] = useState(false), [done, setDone] = useState(false), [asked, setAsked] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); look.disconnect(); } }, { threshold: .5 });
    look.observe(ref.current!); return () => look.disconnect();
  }, []);
  return <section className="band marbles" ref={ref}>
    <div><h2>Nothing to argue about yet? Race marbles.</h2>
      <p>The key that opens the envelopes also runs the race, so nobody can know the winner while you are calling it.</p>
      <button className="second" disabled={on && !done} onClick={() => { setOn(true); setAsked(true); setDone(false); setKey(randomHex(48)); }}>{done ? "Race them again" : on ? "Racing" : "Race them"}</button></div>
    {on ? <Race key={key} signature={key} live quiet={!asked} onEnd={() => { if (!done) setDone(true); }} /> : <Race key="wait" signature={key} live held onEnd={() => {}} />}
  </section>;
}

/** The scoring, to play with. */
function Doubt() {
  const [sure, setSure] = useState(90);
  const points = (hit: boolean) => Math.round(100 * quadratic(2, sure / 100, hit));
  return <section className="band doubt">
    <h2>Honest doubt beats a confident miss</h2>
    <div className="doubt-in">
      <div><label htmlFor="doubt">On a yes or no, you say you're <output>{sure}%</output> sure</label>
        <input id="doubt" type="range" min={50} max={100} value={sure} onChange={(e) => setSure(Number(e.target.value))} /></div>
      <p className="tally"><span><b>{points(true)}</b> points if you're right</span><span className="miss"><b>{points(false)}</b> if you're wrong</span></p>
    </div>
  </section>;
}
