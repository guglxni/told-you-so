// Convex can only upload TypeScript, so the Python the machines run is copied into a string.
// Run `npm run embed` after changing runners/race.py. tests/race.test.ts fails if you forget.
import { readFileSync, writeFileSync } from "node:fs";
const py = readFileSync(new URL("../runners/race.py", import.meta.url), "utf8");
writeFileSync(
  new URL("../shared/runners.ts", import.meta.url),
  `// Made by scripts/embed-runners.mjs from runners/. Do not edit.\n` +
    `/** The only programs that ever go to Daytona and Instabox. Player text never does. */\n` +
    `export const RUNNERS: Record<string, string> = {\n  "runners/race.py": ${JSON.stringify(py)},\n};\n`,
);
