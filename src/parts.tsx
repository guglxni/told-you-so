import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { go, sentence } from "./lib";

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
  return { busy, run, problem, note: problem ? <p className="problem" role="alert">{problem}</p> : null };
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

/** One friend's envelope. `state` says what the paper looks like, `children` is the card inside. */
export function Paper({ name, state, note, stamp, children, order = 0 }: {
  name: string; state: "missing" | "sealed" | "open"; note?: ReactNode; stamp?: boolean; children?: ReactNode; order?: number;
}) {
  return <li className={`paper ${state}`} style={{ "--order": order } as React.CSSProperties}>
    <div className="slip"><div className="slip-in"><div className="card">{children}</div></div>{stamp && <span className="stamp">Told you so</span>}</div>
    <div className="env" aria-hidden={state === "open"}>
      <span className="flap" /><span className="front" /><span className="wax">{initials(name)}</span>
    </div>
    <p className="paper-name">{name}</p>
    {note && <p className="paper-note">{note}</p>}
  </li>;
}

/** Counts out loud once a minute, not once a second. */
export function Count({ label, text }: { label: string; text: string }) {
  const minute = text.split(":").slice(0, -1).join(":");
  return <div className="count">
    <p className="count-label">{label}</p>
    <p className="count-time" aria-hidden="true">{text}</p>
    <p className="unseen" role="timer" aria-live="polite">{label} {minute && minute !== "0" ? `about ${minute} minutes` : "under a minute"}</p>
  </div>;
}

export function useOnce(when: boolean, work: () => void) {
  const done = useRef(false);
  useEffect(() => { if (when && !done.current) { done.current = true; work(); } });
}
