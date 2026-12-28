import { useMutation } from "convex/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api } from "../convex/_generated/api";

// ---- addresses: /, /r/<room>, /r/<room>/ask, /r/<room>/e/<envelope>, /check/<envelope>
const listeners = new Set<() => void>();
window.addEventListener("popstate", () => listeners.forEach((f) => f()));
export function go(path: string, replace = false) {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  window.scrollTo(0, 0);
  listeners.forEach((f) => f());
}
export const usePath = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => location.pathname);

// ---- secrets, kept in this browser only
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? "") as T; } catch { return fallback; }
};
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } };

export const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
export const newCode = () => randomHex(6);

export type Seat = { code: string; token: string; roomName?: string };
const memory = new Map<string, Seat>(); // for browsers that refuse to store
export const seatIn = (code: string): Seat | undefined => memory.get(code) ?? read<Record<string, Seat>>("tys:seats", {})[code];
export function keepSeat(seat: Seat) {
  memory.set(seat.code, seat);
  write("tys:seats", { ...read<Record<string, Seat>>("tys:seats", {}), [seat.code]: seat });
  listeners.forEach((f) => f());
}
/** Your seat in a room, and a redraw the moment you take one. */
export function useSeat(code: string) {
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => seatIn(code)?.token);
  return seatIn(code);
}
export const mySeats = () => Object.values(read<Record<string, Seat>>("tys:seats", {})).reverse();

/** A seat link carries its secret after the #, which browsers never send to a server. */
export function takeSeatFromLink(code: string) {
  const token = /^#seat=([0-9a-f]{64})$/.exec(location.hash)?.[1];
  if (!token) return;
  keepSeat({ code, token });
  history.replaceState(null, "", location.pathname);
}

export type MyCall = { answer: string; confidence: number; because: string; sealed: string; commitment: string };
export const myCall = (id: string) => read<MyCall | null>(`tys:call:${id}`, null);
export const keepMyCall = (id: string, call: MyCall) => write(`tys:call:${id}`, call);
/** The fingerprint as this browser saw it while the envelope was still locked. The check page compares it. */
export const notedRoot = (id: string) => read<string | null>(`tys:root:${id}`, null);
export const noteRoot = (id: string, root: string) => { if (!notedRoot(id)) write(`tys:root:${id}`, root); };
export const myName = () => read("tys:name", "");
export const keepMyName = (name: string) => write("tys:name", name);

export const mySealTime = () => read("tys:sealtime", 60);
export const keepSealTime = (seconds: number) => write("tys:sealtime", seconds);

// ---- the server's clock
let skew = 0; // server minus this browser
export const serverNow = () => Date.now() + skew;
export function useServerClock() {
  const ask = useMutation(api.people.clock);
  useEffect(() => {
    let live = true;
    (async () => {
      let best = Infinity;
      for (let i = 0; i < 4 && live; i++) { // keep the answer from the quickest round trip
        const sent = Date.now();
        const theirs = await ask({}).catch(() => null);
        const trip = Date.now() - sent;
        if (theirs !== null && trip < best) { best = trip; skew = theirs + trip / 2 - Date.now(); }
      }
    })();
    return () => { live = false; };
  }, [ask]);
}
export function useNow(every = 250) {
  const [now, set] = useState(serverNow());
  useEffect(() => { const t = setInterval(() => set(serverNow()), every); return () => clearInterval(t); }, [every]);
  return now;
}

// ---- words
export const clockTime = (ms: number) => {
  const d = new Date(ms), today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return today ? time : `${d.toLocaleDateString([], { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) })}, ${time}`;
};
export function left(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (d) return `${d}d ${h}h`;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
}
export const say = (answer: string, unit?: string) =>
  answer === "yes" ? "Yes" : answer === "no" ? "No" : answer === "cant_tell" ? "Can't be told"
    : unit ? `${Number(answer).toLocaleString("en")} ${unit}` : answer;
export const sentence = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e);
  if (/RateLimited/.test(text)) return "That is a lot in a short time. Wait a few minutes and try again.";
  const own = /Uncaught Error: ([^\n]*)/.exec(text)?.[1] ?? (text.length < 160 && !/Server Error/.test(text) ? text : null);
  return own ?? "That did not work. Check your connection and try again.";
};
