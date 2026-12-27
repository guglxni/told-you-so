import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { go, sentence } from "./lib";
import { play, useSound } from "./sound";

export const A = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) =>
  <a href={to} className={className} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(to); }}>{children}</a>;

/** Runs something, shows that it is running, and says what went wrong. */
export function useDoing() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true); setProblem("");
    try { await work(); } catch (e) { setProblem(sentence(e)); } finally { setBusy(false); }
  };
  return { busy, run, problem, clear: () => setProblem(""), note: problem ? <p className="problem" role="alert">{problem}</p> : null };
}

export function CopyButton({ text, children }: { text: string; children: ReactNode }) {
  const [done, set] = useState(false);
  return <button type="button" className="plain" onClick={async () => {
    try { await navigator.clipboard.writeText(text); } catch { window.prompt("Copy this link", text); }
    set(true); setTimeout(() => set(false), 2000);
  }}>{done ? "Copied" : children}</button>;
}

export function Invite({ code, big }: { code: string; big?: boolean }) {
  const link = `${location.origin}/r/${code}`;
  return <div className="invite">
    <QRCodeSVG value={link} size={big ? 132 : 104} fgColor="#1a2036" bgColor="transparent" title="Link to this room" />
    <div>
      <p>Point a phone at this, or send the link. Anyone who has it can take a seat.</p>
      <CopyButton text={link}>Copy the room's link</CopyButton>
    </div>
  </div>;
}

const initials = (name: string) => name.replace(/^the | \(you\)$/gi, "").split(/\s+/).map((w) => [...w][0]).join("").slice(0, 2).toUpperCase();

/** Turns the sounds on or off. It is missing when this copy of the app has no sound track. */
export function SoundSwitch() {
  const { has, on, flip } = useSound();
  if (!has) return null;
  return <button type="button" className="plain sound" aria-pressed={on} aria-label="Sound" title={on ? "Sound is on" : "Sound is off"} onClick={flip}>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.2L12 5.500v13L7.200 14.500H4z" fill="currentColor" />{on ? <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.200a8.200 8.200 0 0 1 0 11.600" /> : <path d="M16 9.500l5 5M21 9.500l-5 5" />}
    </svg></button>;
}

/** One friend's envelope. `state` says what the paper looks like, `children` is the card inside, `blank` hides its words. */
export function Paper({ name, state, note, stamp, blank, children, order = 0 }: {
  name: string; state: "missing" | "sealed" | "open"; note?: ReactNode; stamp?: boolean; blank?: boolean; children?: ReactNode; order?: number;
}) {
  // What changed while you watched: a seal pressed, a flap lifted, a stamp brought down. A page that loads finished stays quiet.
  const [was, setWas] = useState(state), [fresh, setFresh] = useState(false);
  if (was !== state) { setWas(state); setFresh(was === "missing" && state === "sealed"); }
  const seen = useRef({ state, stamp });
  useEffect(() => {
    const old = seen.current; seen.current = { state, stamp };
    if (state === "sealed" && old.state !== "sealed") play("wax", old.state === "open" ? .45 : .3);
    if (state === "open" && old.state === "sealed" && order < 6) play("open", order * .22);
    if (stamp && !old.stamp) play("stamp", .1);
  }, [state, stamp]);
  return <li className={`paper ${state} ${fresh ? "fresh" : ""}`} style={{ "--order": order } as React.CSSProperties}>
    <div className="slip"><div className="slip-in"><div className={`card ${blank ? "blank" : ""}`}>{children}</div></div>{stamp && <span className="stamp">Told you so</span>}</div>
    <div className="env" aria-hidden={state === "open"}>
      <span className="flap" /><span className="front" /><span className="wax">{initials(name)}</span>
    </div>
    <p className="paper-name">{name}</p>
    {note && <p className="paper-note">{note}</p>}
  </li>;
}

/** An empty screen still has an envelope on the table. */
export const Lone = ({ sealed }: { sealed?: boolean }) =>
  <ul className="papers lone" aria-hidden="true"><Paper name="" state={sealed ? "sealed" : "missing"} /></ul>;

/** Counts out loud once a minute, not once a second. */
export function Count({ label, text, last }: { label: string; text: string; last?: boolean }) {
  const minute = text.split(":").slice(0, -1).join(":");
  return <div className="count">
    <p className="count-label">{label}</p>
    <p className="count-time" aria-hidden="true"><span key={last ? text : "calm"} className={last ? "beat" : ""}>{text}</span></p>
    <p className="unseen" role="timer" aria-live="polite">{label} {minute && minute !== "0" ? `about ${minute} minutes` : "under a minute"}</p>
  </div>;
}

export function useOnce(when: boolean, work: () => void) {
  const done = useRef(false);
  useEffect(() => { if (when && !done.current) { done.current = true; work(); } });
}
