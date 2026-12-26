---
name: add-partner
description: Adds one Build Break partner (Firecrawl, Daytona, Instabox, Sentry, AssemblyAI, Mastra, Photon, Anchor Browser, WorkOS, Supermemory, Composio, Revyl, Git Cafe, Treg, Hedra) to Told You So, with a path that works without it. Use when asked to add, wire in or fix a partner.
argument-hint: "<partner>"
---

# Add one partner: $ARGUMENTS

1. Read that partner's section in `docs/PARTNERS.md` and its row in `docs/REPOS.md`. If it says "Left out" for what you were about to build, stop and say so.
2. Install the pinned version. Read `node_modules/<package>/README.md`. If the README and `docs/PARTNERS.md` differ, the README wins. Say what changed.
3. Write the smallest call that does the job, in the file `docs/PARTNERS.md` names. If that means a new file in `convex/`, do the merge in `docs/ARCHITECTURE.md` ("Before more files") first, as its own commit.
4. Add the key name to `convex/convex.config.ts` as optional, with a comment that says what it switches on, and a getter in the file that holds `keys`.
5. Handle three cases: no key, an error, and a slow answer. In each one the person can still seal, open and settle.
6. Add a rate limit if the call costs money or uses a free allowance.
7. Test with the partner faked. Then unset the key and run the whole flow again.
8. If the key is set, run it once against the live service and note the exact command and result. If it isn't, say "not run against the live service".
9. Update `hackathon.md` with the file path, only if step 8 ran.

Finish with four lines: what works, what was run, what was not, and what the person must do.
