import { useAction, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { heard } from "../shared/heard";
import { useDoing } from "./parts";
import { listen, type Listening } from "./voice";

const LONGEST_MS = 25_000;

/** Say your call out loud and it fills in the form. Shown only when the speech key is set. */
export function Speak({ id, token, kind, options, onHeard }: {
  id: Id<"envelopes">; token: string; kind: "yesno" | "number" | "choice"; options?: string[]; onHeard: (call: ReturnType<typeof heard>) => void;
}) {
  const on = useQuery(api.people.start)?.hears;
  const pass = useAction(api.people.listen);
  const [text, setText] = useState<string | null>(null); // null: not listening
  const session = useRef<Listening | null>(null), gone = useRef(false);
  const doing = useDoing();
  useEffect(() => () => { gone.current = true; void session.current?.stop(); }, []);
  useEffect(() => { if (text === null) return; const t = setTimeout(() => void stop(), LONGEST_MS); return () => clearTimeout(t); }, [text === null]);
  if (!on) return null;

  const start = () => doing.run(async () => {
    const live = await listen(() => pass({ id, token }), options ?? [], setText, (problem) => {
      if (problem) void doing.run(async () => { session.current = null; setText(null); throw new Error(problem); });
    });
    if (gone.current) { void live.stop(); return; }
    session.current = live; setText("");
  });
  const stop = () => doing.run(async () => {
    const said = await session.current?.stop();
    session.current = null; setText(null);
    if (said) onHeard(heard(said, { kind, options }));
    else if (said === "") throw new Error("Nothing was heard. Try again, or type your call.");
  });
  return <div className="speak">
    {text === null ? <button type="button" className="plain" disabled={doing.busy} onClick={start}>{doing.busy ? "Getting ready" : "Say it instead"}</button>
      : <><p role="status">{text || "Listening. Say your answer, how sure you are, and why."}</p>
        <button type="button" disabled={doing.busy} onClick={stop}>{doing.busy ? "Writing it down" : "Done"}</button></>}
    <p className="quiet">Your voice goes to AssemblyAI to become text, not to us. Type if you would rather keep it on this device.</p>
    {doing.note}
  </div>;
}
