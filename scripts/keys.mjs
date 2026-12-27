// Convex will not deploy until FIRECRAWL_API_KEY, INSTABOX_API_KEY and WORKOS_CLIENT_ID have some value.
// This fills in "off" where nothing is set yet, and never touches or prints a key that is there.
//   npm run keys            your dev deployment
//   npm run keys -- --prod  the live one
import { spawnSync } from "node:child_process";

const where = process.argv.includes("--prod") ? ["--prod"] : [];
const convex = (...args) => spawnSync("npx", ["convex", "env", ...args, ...where], { encoding: "utf8", shell: process.platform === "win32" });

// Agents get names without values by default, so ask for both: a key that is set must never look unset.
const listed = convex("list", "--include-values");
if (listed.status !== 0) { console.error(listed.stderr); process.exit(1); }
const values = new Map(listed.stdout.split("\n").map((l) => l.match(/^([A-Z][A-Z0-9_]*)(?:=(.*))?$/)).filter(Boolean).map((m) => [m[1], m[2] ?? "?"]));

for (const name of ["FIRECRAWL_API_KEY", "INSTABOX_API_KEY", "DAYTONA_API_KEY", "SENTRY_DSN", "ASSEMBLYAI_API_KEY", "WORKOS_CLIENT_ID"]) {
  if (!values.has(name) && /FIRECRAWL|INSTABOX|WORKOS/.test(name)) {
    const done = convex("set", name, "off");
    if (done.status !== 0) { console.error(done.stderr); process.exit(1); }
  }
  const value = values.get(name)?.replace(/^["']|["']$/g, "");
  console.log(name.padEnd(18), value && value !== "off" ? "on" : "off"); // never the key itself
}
