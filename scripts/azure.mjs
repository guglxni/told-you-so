// Puts the site on Azure Static Web Apps. Convex stays the backend, so run `npm run deploy` first when convex/ changed.
//   az login, once, then: npm run deploy:azure
import { execFileSync } from "node:child_process";

const NAME = process.env.AZURE_SITE ?? "told-you-so", GROUP = process.env.AZURE_GROUP ?? "rg-told-you-so";
const BACKEND = process.env.VITE_CONVEX_URL ?? "https://bright-aardvark-779.convex.cloud";
const env = { ...process.env, VITE_CONVEX_URL: BACKEND };
const run = (cmd, args, more = {}) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env, ...more });

run("npx", ["vite", "build"], { stdio: "inherit" });
const token = run("az", ["staticwebapp", "secrets", "list", "-n", NAME, "-g", GROUP, "--query", "properties.apiKey", "-o", "tsv"]).trim();
// The token goes through the environment, so it is never on a command line or on screen.
run("npx", ["-y", "@azure/static-web-apps-cli@2", "deploy", "./dist", "--env", "production"], { stdio: "inherit", env: { ...env, SWA_CLI_DEPLOYMENT_TOKEN: token } });
