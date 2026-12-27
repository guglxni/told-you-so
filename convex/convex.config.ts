import { defineApp } from "convex/server";
import { v } from "convex/values";
import daytona from "@daytona/convex/convex.config.js";
import firecrawl from "@firecrawl/firecrawl-convex/convex.config";
import instabox from "@instabox-sh/convex/convex.config.js";
import presence from "@convex-dev/presence/convex.config";
import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import staticHosting from "@convex-dev/static-hosting/convex.config";

const maybe = v.optional(v.string());

const app = defineApp({
  httpPrefix: "/api", // our own endpoints live under /api, the site owns /
  env: {
    // Convex refuses to deploy unless these three have a value, so "off" stands for "no key yet".
    // `npm run keys` fills in "off" for you. Each key turns one feature on, and none is needed to play.
    FIRECRAWL_API_KEY: v.string(), // reads the page that settles a question
    INSTABOX_API_KEY: v.string(),  // second machine for the practice race
    WORKOS_CLIENT_ID: v.string(),  // sign in to keep your record. Public, not a secret
    DAYTONA_API_KEY: maybe,        // first machine for the practice race
    SENTRY_DSN: maybe,             // late openings, browser errors, how far apart the screens were
    ASSEMBLYAI_API_KEY: maybe,     // say your call instead of typing it
    // Addresses. Leave these unset: tests use them to point at stand-in servers.
    DRAND_RELAYS: maybe, FIRECRAWL_API_URL: maybe, INSTABOX_API_URL: maybe, DAYTONA_API_URL: maybe,
  },
});

app.use(staticHosting, { httpPrefix: "/" }); // the site itself
app.use(rateLimiter);                        // protects the free allowances
app.use(presence);                           // who is at the table
app.use(firecrawl, { env: { FIRECRAWL_API_KEY: app.env.FIRECRAWL_API_KEY, FIRECRAWL_API_URL: app.env.FIRECRAWL_API_URL } });
app.use(daytona, { env: { DAYTONA_API_KEY: app.env.DAYTONA_API_KEY } });
app.use(instabox, { env: { INSTABOX_API_KEY: app.env.INSTABOX_API_KEY, INSTABOX_API_URL: app.env.INSTABOX_API_URL } });

export default app;
