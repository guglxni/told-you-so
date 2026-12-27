import { useEffect, useState } from "react";
import { randomHex, serverNow } from "./lib";
import { useDoing } from "./parts";
import * as sealer from "./sealer";
import { play } from "./sound";

// drand quicknet, the same clock the rooms use. The full settings are in shared/seal.ts, which is too heavy to load here.
const CHAIN = "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971", BEGAN = 1692803367, EVERY = 3;
const WAIT_MS = 15_000;
type Shut = { sealed: string; commitment: string; round: number; opensAt: number };

async function publicKey(round: number) {
  for (let tries = 0; tries < 12; tries++) {
    const r = await fetch(`https://api.drand.sh/${CHAIN}/public/${round}`).catch(() => null);
    if (r?.ok) return r.json() as Promise<{ round: number; randomness: string; signature: string }>;
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  throw new Error("The public key did not reach this browser. Check your connection and seal another line.");
}

/** Seals a line for real, with the code the rooms use, and opens it when drand publishes the key. Nothing goes to us. */
export function Demo() {
  const [line, setLine] = useState("Kabir will be twenty minutes late.");
  const [shut, setShut] = useState<Shut | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const sealing = useDoing(), opening = useDoing();

  const seal = () => sealing.run(async () => {
    setOpened(null);
    const round = Math.ceil(((serverNow() + WAIT_MS) / 1000 - BEGAN) / EVERY) + 1;
    const s = await sealer.seal({ v: 1, envelopeId: "demo", seatId: "you", answer: "", confidence: 0, because: line.trim(), nonce: randomHex(32) }, round);
    play("wax"); setLine(""); setShut({ ...s, round, opensAt: (BEGAN + (round - 1) * EVERY) * 1000 });
  });
  useEffect(() => {
    if (!shut) return;
    let live = true;
    const tick = () => setLeft(Math.max(0, Math.ceil((shut.opensAt - serverNow()) / 1000)));
    tick(); const every = setInterval(tick, 250);
    const due = setTimeout(() => void opening.run(async () => {
      const key = await publicKey(shut.round);
      if (!live) return;
      const call = await sealer.open(shut.sealed, shut.commitment, key);
      if (live) { play("open"); setOpened(call.because); }
    }), Math.max(0, shut.opensAt - serverNow()));
    return () => { live = false; clearInterval(every); clearTimeout(due); };
  }, [shut]);

  const waiting = shut && opened === null && !opening.problem;
  return <div className="demo">
    <form className="note" onFocus={sealer.warm} onSubmit={(e) => { e.preventDefault(); void seal(); }}>
      <label htmlFor="demo">{opened !== null ? "It opened. You wrote:" : waiting ? "Sealed. Even you can't read it now." : "Write something only you know"}</label>
      {opened !== null ? <p className="hand note-text written">{opened}</p>
        : <textarea id="demo" className="hand note-text" rows={3} maxLength={120} required value={line} readOnly={!!waiting}
            placeholder={waiting ? "" : "Anything you like"} onChange={(e) => setLine(e.target.value)} />}
      {opened !== null || opening.problem
        ? <button type="button" onClick={() => { setShut(null); setOpened(null); opening.clear(); setLine(""); }}>Write another</button>
        : <button disabled={sealing.busy || !!waiting || !line.trim()}>{sealing.busy ? "Sealing" : waiting ? "Sealed" : "Seal it for 15 seconds"}</button>}
      {sealing.note}{opening.note}
    </form>
    <div className="slab">
      <p className="slab-head" role="status">{!shut ? "What we would receive" : opened !== null ? "The public key came out, and this opened" : left > 0 ? "What we would receive" : "Fetching the public key"}
        {waiting && left > 0 && <b aria-hidden="true">Opens in {left}</b>}</p>
      <pre key={shut?.commitment} className={shut ? "typed" : ""}>{shut ? `${shut.sealed.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "").slice(0, 620)}…` : "Nothing yet. Seal your line and the locked text appears here."}</pre>
    </div>
  </div>;
}
