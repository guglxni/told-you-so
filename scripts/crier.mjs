// Makes the town crier's clips with Hedra: a voice says each line in src/lines.ts, then Hedra Avatar animates the drawing to it.
//   npm run crier                          what it would cost. Makes nothing and spends nothing
//   npm run crier -- --make --max 2        makes the clips that are missing. Stops before a job that would pass $2 in all
// Sign in first with `hedra-cli auth login`. Jobs are paid from the prepaid API wallet, so this never runs by itself.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { LINES } from "../src/lines.ts";

const VOICE = "elevenlabs-v3", FACE = "hedra-avatar", SECONDS = 3, PER_SECOND = 0.05; // a guess, used only before there is a voice to measure
const PROMPT = "A cheerful cartoon town crier calls out to a crowd, facing us. He nods and lifts his bell. Flat drawn style, still background, fixed camera.";
const dir = new URL("../src/crier/", import.meta.url).pathname;
const flag = (name) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1] ?? ""; };
const make = process.argv.includes("--make"), max = Number(flag("--max"));
if (make && !(max > 0)) { console.error("Say the most it may spend, in dollars: --make --max 2"); process.exit(1); }

function hedra(...args) {
  try { return JSON.parse(execFileSync("hedra-cli", [...args, "--format", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })); }
  catch (e) { console.error(`hedra-cli ${args[0]} ${args[1]} failed.\n${e.stdout || ""}${e.stderr || e.message}`); process.exit(1); }
}
const price = (model, input) => hedra("models", "estimate", "--model", model, "--input", JSON.stringify(input)).cost;
let spent = 0;
async function run(model, input, once) {
  const cost = price(model, input);
  if (spent + cost > max) { console.error(`Stopped. ${model} costs $${cost.toFixed(2)}, and $${spent.toFixed(2)} of $${max} is used.`); process.exit(1); }
  spent += cost;
  // the same key for the same clip, so trying again never pays twice
  const { job_id } = hedra("jobs", "submit", "--model", model, "--input", JSON.stringify(input), "--idempotency-key", once);
  console.log(`  ${model} $${cost.toFixed(3)} ${job_id}`);
  for (const end = Date.now() + 15 * 60_000; Date.now() < end; await new Promise((r) => setTimeout(r, 5000))) {
    const { status } = hedra("jobs", "get-status", "--job-id", job_id);
    if (status !== "COMPLETED" && status !== "FAILED") continue;
    const job = hedra("jobs", "get", "--job-id", job_id), out = job.outputs?.[0];
    if (status === "FAILED" || !out?.url) { console.error("It failed:", JSON.stringify(job.error ?? out)); process.exit(1); }
    return out;
  }
  console.error(`Still running after 15 minutes: ${job_id}. Look with hedra-cli jobs get. Don't send it again.`); process.exit(1);
}

const todo = Object.entries(LINES).filter(([name]) => !existsSync(join(dir, `${name}.mp4`)));
if (!todo.length) { console.log("Every clip is there already."); process.exit(0); }
// "Daniel", a British newsreader from the shared library. Others: hedra-cli models list-voices --model elevenlabs-v3
const voice = flag("--voice") ?? "voice_92bed08e-9273-466a-a418-4df13ad6e7a7";
const say = (text) => ({ text, voice_id: voice });

if (!make) {
  const talk = todo.reduce((sum, [, text]) => sum + price(VOICE, say(text)), 0);
  console.log(`${todo.length} clips: ${todo.map(([n]) => n).join(", ")}`);
  console.log(`Voices $${talk.toFixed(3)}, plus about $${(todo.length * SECONDS * PER_SECOND).toFixed(2)} for the pictures at ${SECONDS} seconds each.`);
  process.exit(0);
}

const svg = readFileSync(join(dir, "crier.svg"), "utf8"), png = join(mkdtempSync(join(tmpdir(), "crier-")), "crier.png");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
await page.screenshot({ path: png });
await browser.close();

for (const [name, text] of todo) {
  console.log(`${name}: ${text}`);
  const once = `told-you-so-${name}-${createHash("sha256").update(svg + text + voice + PROMPT).digest("hex").slice(0, 16)}`;
  const sound = await run(VOICE, say(text), `${once}-voice`);
  const { url } = hedra("files", "upload", "--file", png); // free, and good for an hour
  const film = await run(FACE, { prompt: PROMPT, aspect_ratio: "16:9", resolution: "720p",
    start_image: { source: "url", url }, audio: { source: "asset", asset_id: sound.asset_id } }, `${once}-face`);
  const got = await fetch(film.url);
  if (!got.ok) { console.error(`Could not download ${name}: ${got.status}`); process.exit(1); }
  writeFileSync(join(dir, `${name}.mp4`), Buffer.from(await got.arrayBuffer()));
}
console.log(`Done. About $${spent.toFixed(2)} spent.`);
