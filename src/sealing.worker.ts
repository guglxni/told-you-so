import { openCall, openingTime, sealCall, type Beacon, type Call } from "../shared/seal";

// Sealing and opening take tens of milliseconds each, so they run here and the screen stays smooth.
console.log = () => {}; // tlock-js prints the public key each time it opens something

export type Job =
  | { do: "warm" }
  | { do: "seal"; call: Call; round: number }
  | { do: "open"; sealed: string; commitment: string; beacon: Beacon };

self.onmessage = async ({ data: { n, job } }: MessageEvent<{ n: number; job: Job }>) => {
  try {
    const result = job.do === "seal" ? await sealCall(job.call, job.round)
      : job.do === "open" ? await openCall(job.sealed, job.commitment, job.beacon)
      : openingTime(1);
    self.postMessage({ n, result });
  } catch (e) { self.postMessage({ n, error: e instanceof Error ? e.message : String(e) }); }
};
