import { useEffect, useRef, useState } from "react";
import { Paper } from "./parts";
import { play } from "./sound";

const FRIENDS = [
  { name: "Asha", call: "No, 90%", because: "He has never once been early." },
  { name: "Ben", call: "Yes, 70%", because: "New alarm clock." },
  { name: "Chi", call: "Yes, 55%", because: "I believe in him." },
  { name: "Dev", call: "Yes, 80%", because: "I'm driving him." },
];
const STEPS = [
  ["Everyone seals a call.", "It locks in your browser, before it is sent."],
  ["Then nobody can open it.", "Not your friends, and not us. The key does not exist yet."],
  ["At 9:00 they all open.", "Every envelope, on every screen, at the same moment."],
];
const OPENS = .7;

/** An evening in one scroll. Scrolling back runs it backwards, and with reduced motion it is simply shown finished. */
export function Night() {
  const ref = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0); // 0 to 1, in hundredths, so it only redraws when something changes
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setAt(1); return; }
    let frame = 0;
    const look = () => { frame = 0; const r = ref.current!.getBoundingClientRect();
      setAt(Math.round(Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))) * 100) / 100); };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    look(); addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", soon); removeEventListener("resize", soon); };
  }, []);
  const sealed = Math.min(FRIENDS.length, Math.floor(at / .09)), open = at >= OPENS;
  const was = useRef(open);
  useEffect(() => { if (open && !was.current) play("bell"); was.current = open; }, [open]);
  const step = open ? 2 : sealed === FRIENDS.length ? 1 : 0;
  const before = Math.round((1 - Math.min(1, at / OPENS)) ** 1.6 * 19 * 60); // seconds left until nine
  const s = 21 * 3600 - before, clock = `${Math.floor(s / 3600) - 12}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return <section className="night evening" ref={ref} aria-labelledby="night">
    <div className={`night-in ${open ? "lamp" : ""}`}>
      <div className="night-say">
        <h2 id="night">Will Kabir be on time on Friday?</h2>
        <p className="night-clock" aria-hidden="true">{clock}</p>
        <ol className="night-steps">{STEPS.map(([a, b], i) => <li key={a} className={i === step ? "now" : ""}><b>{a}</b> {b}</li>)}</ol>
      </div>
      <ul className="papers night-papers" aria-hidden="true">{FRIENDS.map((f, i) => {
        const shut = i < sealed && !open;
        return <Paper key={f.name} name={f.name} state={shut ? "sealed" : "open"} stamp={at >= .82 && i === 0} blank={!open}>
          <strong>{f.call}</strong><span className="hand">{f.because}</span></Paper>;
      })}</ul>
    </div>
  </section>;
}
