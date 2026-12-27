import { env } from "./_generated/server";

const on = (value: string | undefined) => (value && value !== "off" ? value : undefined);

/** Partner keys that are really set. A missing one turns its feature off and the app plays on. */
export const keys = {
  get firecrawl() { return on(env.FIRECRAWL_API_KEY); },
  get daytona() { return on(env.DAYTONA_API_KEY); },
  get instabox() { return on(env.INSTABOX_API_KEY); },
  get sentry() { return on(env.SENTRY_DSN); },
  get assemblyai() { return on(env.ASSEMBLYAI_API_KEY); },
  get workos() { return on(env.WORKOS_CLIENT_ID); },
  get relays() { return on(env.DRAND_RELAYS)?.split(",").map((r) => r.trim()).filter(Boolean); },
};

/** An error in a few words, for the reading that failed. */
export const short = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 160);
