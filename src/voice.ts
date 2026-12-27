/** Sends the microphone straight from this browser to AssemblyAI. The sound and the words never pass through our server. */
const WORKLET = `registerProcessor("pcm", class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Int16Array(Math.round(sampleRate / 20)); this.n = 0; }
  process([[sound]]) {
    for (const s of sound ?? []) {
      this.buf[this.n++] = Math.max(-1, Math.min(1, s)) * 32767;
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice().buffer); this.n = 0; }
    }
    return true;
  }
});`;

export type Listening = { stop: () => Promise<string> };

/** `getToken` runs after the microphone is allowed, because the pass is only good for a minute. */
export async function listen(getToken: () => Promise<string>, words: string[], onText: (text: string) => void, onEnd: (problem?: string) => void): Promise<Listening> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
    .catch(() => { throw new Error("The microphone is off for this site. Allow it, or type your call."); });
  const audio = new AudioContext();
  const quiet = () => { mic.getTracks().forEach((t) => t.stop()); void audio.close().catch(() => {}); };
  try {
    const code = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    await audio.audioWorklet.addModule(code).finally(() => URL.revokeObjectURL(code));
    const ask = new URLSearchParams({ token: await getToken(), speech_model: "assemblyai-stt-3-7-realtime-agent", sample_rate: String(audio.sampleRate), encoding: "pcm_s16le" });
    if (words.length) ask.set("keyterms_prompt", JSON.stringify(words));
    const socket = new WebSocket(`wss://streaming.assemblyai.com/v3/ws?${ask}`);
    const turns = new Map<number, string>();
    const text = () => [...turns.entries()].sort(([a], [b]) => a - b).map(([, t]) => t).join(" ").trim();
    let over = false, finish = () => {};
    const ended = new Promise<void>((done) => { finish = done; });
    const end = (problem?: string) => { if (over) return; over = true; quiet(); finish(); onEnd(problem); };
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data as string) as { type?: string; turn_order?: number; transcript?: string };
      if (m.type === "Turn" && m.transcript !== undefined) { turns.set(m.turn_order ?? 0, m.transcript); onText(text()); }
      if (m.type === "Termination") end();
      if (m.type === "Error") end("The listener stopped. Try again, or type your call.");
    };
    socket.onerror = () => end("The listener could not be reached. Type your call instead.");
    socket.onclose = () => end();
    const pcm = new AudioWorkletNode(audio, "pcm", { numberOfOutputs: 0 });
    pcm.port.onmessage = ({ data }) => { if (socket.readyState === WebSocket.OPEN) socket.send(data as ArrayBuffer); };
    audio.createMediaStreamSource(mic).connect(pcm);
    await audio.resume();
    return { stop: async () => {
      quiet();
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "Terminate" })); // without this the session keeps running
      await Promise.race([ended, new Promise((r) => setTimeout(r, 4000))]);
      socket.close();
      return text();
    } };
  } catch (e) { quiet(); throw e; }
}
