import { useEffect, useMemo, useState } from "react";
import { FINISH, MARBLES, runRace } from "../shared/race";
import { play } from "./sound";

const RUN_MS = 5_500;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The race, drawn from the public key itself. The machines' printouts below must show the same thing. */
export function Race({ signature, live, held, quiet, onEnd }: { signature: string; live: boolean; held?: boolean; quiet?: boolean; onEnd: () => void }) {
  const race = useMemo(() => runRace(signature), [signature]);
  const [tick, setTick] = useState(live && !still() ? 0 : race.ticks.length);
  const done = tick >= race.ticks.length;
  useEffect(() => {
    if (held) return;
    if (done) { onEnd(); return; }
    const t = setTimeout(() => setTick((n) => n + 1), RUN_MS / race.ticks.length);
    return () => clearTimeout(t);
  });
  const rolling = !held && !done;
  useEffect(() => { if (rolling && !quiet) return play("roll", 0, true); }, [rolling]);
  const at = race.ticks[Math.max(0, tick - 1)] ?? MARBLES.map(() => 0);
  const far = Math.max(FINISH, ...race.ticks.at(-1)!);
  const order = [...race.ticks.at(-1)!].sort((a, b) => b - a);
  return <figure className="race" aria-label={done ? `${race.winner} won the race` : "The marbles are racing"}>
    {MARBLES.map((name, i) => <div key={name} className={`lane ${done && name === race.winner ? "won" : ""}`}>
      <span className="lane-name">{name}</span>
      <span className="track"><i className={`marble m${i}`} style={{ "--at": at[i] / far } as React.CSSProperties} /></span>
      <span className="lane-place">{done ? order.indexOf(at[i]) + 1 : ""}</span>
    </div>)}
  </figure>;
}
