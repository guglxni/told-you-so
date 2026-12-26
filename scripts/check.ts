// Checks an opened envelope without the app:
//   npm run check -- https://<deployment>.convex.site/api/proof?id=<envelope>
//   npm run check -- proof.json
import { readFileSync } from "node:fs";
import { inspect, type Proof } from "../shared/check";

const from = process.argv[2];
if (!from) { console.error("Give a proof file or its address."); process.exit(2); }
const proof = (from.startsWith("http") ? await (await fetch(from)).json() : JSON.parse(readFileSync(from, "utf8"))) as Proof & { error?: string };
if (proof.error) { console.error(proof.error); process.exit(2); }
const say = console.log;
console.log = () => {}; // the drand library prints every key it reads
const results = await inspect(proof);
console.log = say;
console.log(`"${proof.terms[1]}"`);
for (const r of results) console.log(r.ok ? "holds " : "BROKEN", r.what);
process.exit(results.every((r) => r.ok) ? 0 : 1);
