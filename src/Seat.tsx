import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { mySealTime, keepSealTime, useSeat } from "./lib";
import { A, useDoing } from "./parts";

/** Ties the seat this browser holds to your account. Shows nothing until you are signed in. */
export function KeepSeat({ code, named }: { code: string; named?: boolean }) {
  const seat = useSeat(code), keeping = useDoing();
  const mine = useQuery(api.people.me), keep = useMutation(api.people.keep);
  const room = useQuery(api.people.room, mine && seat ? { code, token: seat.token } : "skip");
  if (!mine || !seat || !room?.you) return null;
  if (mine.some((s) => s.seatId === room.you)) return named ? null : <p>This seat is in <A to="/me">your record</A>.</p>;
  return <div className="keep"><p>{named && <><b>{room.name}</b>, as {room.seats.find((s) => s._id === room.you)?.name} </>}
    <button className="plain" disabled={keeping.busy} onClick={() => keeping.run(() => keep({ token: seat.token, roomId: room._id }))}>Keep this seat in my record</button></p>{keeping.note}</div>;
}

const TIMES = [[30, "30 seconds"], [60, "1 minute"], [120, "2 minutes"], [180, "3 minutes"], [300, "5 minutes"], [600, "10 minutes"], [1800, "30 minutes"]] as const;

/** How long everyone gets to seal. Whoever starts the race picks, and this browser remembers it. */
export function useSealTime() {
  const [seconds, set] = useState(() => { const s = mySealTime(); return TIMES.some(([t]) => t === s) ? s : 60; });
  const pick = <label className="seal-time">Time to seal<select value={seconds} onChange={(e) => { const s = Number(e.target.value); set(s); keepSealTime(s); }}>
    {TIMES.map(([s, words]) => <option key={s} value={s}>{words}</option>)}</select></label>;
  return { seconds, pick };
}
