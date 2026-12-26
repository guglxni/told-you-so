import type { Beacon, Call } from "../shared/seal";
import type { Job } from "./sealing.worker";

// The timelock code is only downloaded when somebody starts a call or an envelope is about to open.
let worker: Worker | undefined, count = 0;
const waiting = new Map<number, { ok: (r: never) => void; no: (e: Error) => void }>();

function send<T>(job: Job): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL("./sealing.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.n);
      waiting.delete(data.n);
      if (data.error) w?.no(new Error(data.error)); else w?.ok(data.result as never);
    };
    worker.onerror = () => { for (const w of waiting.values()) w.no(new Error("The sealing code did not load. Reload the page.")); waiting.clear(); worker = undefined; };
  }
  return new Promise((ok, no) => { const n = ++count; waiting.set(n, { ok, no }); worker!.postMessage({ n, job }); });
}

export const warm = () => { send({ do: "warm" }).catch(() => {}); };
export const seal = (call: Call, round: number) => send<{ sealed: string; commitment: string }>({ do: "seal", call, round });
export const open = (sealed: string, commitment: string, beacon: Beacon) => send<Call>({ do: "open", sealed, commitment, beacon });
