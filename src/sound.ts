import { useSyncExternalStore } from "react";

// One track holds every sound: where each part starts, how long it lasts, how loud it is. scripts/sounds.sh makes it.
// It is not in the repo (see .gitignore), so a fresh copy of the app is simply silent.
const PARTS = { wax: [0, .9, .8], open: [1, 1, .6], stamp: [2.2, .6, .7], bell: [3, 1.9, .5], roll: [5.2, 4, .45] } as const;
export type Sound = keyof typeof PARTS;
const track = Object.values(import.meta.glob<string>("./sounds/sheet.mp3", { query: "?inline", import: "default" }))[0];

const KEY = "tys:sound";
let on = (() => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } })();
let ctx: AudioContext | undefined, sheet: AudioBuffer | undefined, loading = false;
const watchers = new Set<() => void>(), playing = new Set<() => void>(), last: Partial<Record<Sound, number>> = {};

/** Browsers allow sound only after a tap or a key, so nothing loads before one, and someone who only scrolls hears nothing. */
function wake() {
  if (!on || !track) return;
  ctx ??= new AudioContext();
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  if (sheet || loading) return;
  loading = true;
  void track().then((u) => fetch(u)).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then((b) => { sheet = b; }, () => {}).finally(() => { loading = false; });
}
if (typeof addEventListener === "function") for (const e of ["pointerup", "keydown"]) addEventListener(e, wake, { passive: true });

/** Plays one sound, `after` seconds from now, and returns a way to stop it. Two of the same at once are heard as one. */
export function play(name: Sound, after = 0, loop = false): () => void {
  if (!on || !ctx || !sheet || ctx.state !== "running") return () => {};
  const [from, long, loud] = PARTS[name], at = ctx.currentTime + after;
  if (Math.abs(at - (last[name] ?? -1)) < .09) return () => {};
  last[name] = at;
  const c = ctx, source = c.createBufferSource(), gain = c.createGain();
  source.buffer = sheet; source.connect(gain).connect(c.destination);
  gain.gain.value = loud;
  if (loop) { source.loop = true; source.loopStart = from; source.loopEnd = from + long; source.start(at, from); } else source.start(at, from, long);
  const stop = () => { playing.delete(stop); gain.gain.setTargetAtTime(0, c.currentTime, .06); try { source.stop(c.currentTime + .4); } catch { /* already over */ } };
  playing.add(stop); source.onended = () => playing.delete(stop);
  return stop;
}

function flip() {
  on = !on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* it lasts for this visit */ }
  if (on) wake(); else for (const stop of [...playing]) stop();
  for (const w of watchers) w();
}
export const useSound = () => ({ has: !!track, flip,
  on: useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => on) });
