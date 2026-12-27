import { useEffect, useRef, useState } from "react";
import still from "./crier/crier.svg";
import { LINES, type Line } from "./lines";

// Made ahead of time by Hedra. A clip that isn't there leaves the drawing and the words, and nothing else changes.
const files = import.meta.glob<string>("./crier/*.mp4", { eager: true, query: "?url", import: "default" });
const clip = (line: Line) => files[`./crier/${line}.mp4`];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The town crier. Silent until there is something to say; `live` is false for anyone who came after the opening. */
export function Crier({ line, live }: { line: Line | null; live: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const src = line ? clip(line) : undefined;
  const play = () => { const v = video.current; if (v) { v.currentTime = 0; v.play().catch(() => setPlaying(false)); } }; // refused: the button stays
  useEffect(() => { setPlaying(false); if (src && live && !calm()) play(); }, [src, live]);

  return <figure className="crier">
    <div className="stage">
      <img src={still} alt="" />
      {src && <video key={src} ref={video} src={src} className={playing ? "on" : ""} playsInline preload="auto" aria-hidden="true"
        onPlaying={() => setPlaying(true)} onEnded={() => setPlaying(false)} onError={() => setPlaying(false)} />}
    </div>
    <figcaption><span role="status">{line ? LINES[line] : "He'll ring when it opens."}</span>
      {src && !playing && <button type="button" className="plain" onClick={play}>Hear it</button>}</figcaption>
    {!line && (Object.keys(LINES) as Line[]).map((l) => clip(l) && <link key={l} rel="prefetch" as="video" href={clip(l)} />)}
  </figure>;
}
