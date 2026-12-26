# Sources and open checks

Where the facts come from, and what nobody has confirmed. Pages were read on 25 and 26 December 2026.

## Could not confirm

Check each one before you rely on it.

| About | Unknown | How to find out |
|---|---|---|
| Firecrawl | Whether the free plan includes monitors. Its pricing page gives two prices for them | Make one in the dashboard |
| AssemblyAI | Whether the free tier includes the LLM Gateway. Another entry, First Day, logs using it | One request |
| Composio | Which exact Node 24 or 22 release Convex runs. The package needs 22.22.3 | Print `process.version` in a Node action |
| Git Cafe | The web address for making an issue, free test minutes, which plans include GitHub sync | Its docs or dashboard, after signing up |
| Hedra | Any free credit | The wallet page after signing up |
| Treg | How much starting credit. Its community component says $1 | The balance after signing up |
| Instabox | Whether Python is on the default machine | `python3 --version` in one |
| Photon | Its [pricing page](https://photon.codes/pricing) lists WhatsApp only on paid plans, while its [Beta page](https://photon.codes/docs/beta/plans-and-billing) includes 25 people free | Your dashboard |
| Skills | Whether every coding agent finds skills in `.claude/skills` | Claude Code does. Others may need them copied to the folder they read |

## Links

**Event:** [buildbreak.sh](https://buildbreak.sh), [Luma](https://luma.com/convex-h7da), [site source](https://github.com/waynesutton/buildbreak), the [log format](https://github.com/waynesutton/buildbreak/blob/main/skills/buildbreak/references/log-format.md)

**Partners**

| Partner | Read |
|---|---|
| Convex | [limits](https://docs.convex.dev/production/state/limits), [scheduled functions](https://docs.convex.dev/scheduling/scheduled-functions), [WorkOS setup](https://docs.convex.dev/auth/authkit/), and the docs inside the `convex` 1.52.0 package |
| WorkOS | [pricing](https://workos.com/pricing), [Radar](https://workos.com/docs/authkit/radar) |
| Firecrawl | [pricing](https://www.firecrawl.dev/pricing), [page monitoring](https://docs.firecrawl.dev/features/monitoring-page), [component](https://www.npmjs.com/package/@firecrawl/firecrawl-convex) |
| Daytona | [pricing](https://www.daytona.io/pricing), [component](https://www.npmjs.com/package/@daytona/convex) |
| Instabox | [pricing](https://www.instabox.sh/pricing), [component](https://www.npmjs.com/package/@instabox-sh/convex) |
| Sentry | [pricing](https://sentry.io/pricing/), [check-ins over HTTP](https://docs.sentry.io/product/crons/getting-started/http/) |
| Entire | [command line tool](https://github.com/entireio/cli), [privacy](https://docs.entire.com/guides/configuration/privacy-and-redaction) |
| AssemblyAI | [pricing](https://www.assemblyai.com/pricing), [languages](https://www.assemblyai.com/docs/streaming/multilingual-transcription), [LLM Gateway](https://www.assemblyai.com/docs/llm-gateway), [structured output](https://www.assemblyai.com/docs/llm-gateway/structured-outputs) |
| Mastra | [guardrails](https://mastra.ai/docs/agents/guardrails), [scorers](https://mastra.ai/docs/evals/overview), and the docs inside `@mastra/core` 1.91.0 |
| Photon | [Beta plans](https://photon.codes/docs/beta/plans-and-billing), [component](https://www.npmjs.com/package/@photon-ai/convex) |
| Anchor Browser | [pricing](https://docs.anchorbrowser.io/pricing), [web task](https://docs.anchorbrowser.io/api-reference/ai-tools/perform-web-task.md), [recording](https://docs.anchorbrowser.io/essentials/recording.md), [live view](https://docs.anchorbrowser.io/advanced/browser-live-view.md) |
| Supermemory | [pricing](https://supermemory.ai/pricing), [component](https://www.npmjs.com/package/@waynesutton/convex-supermemory) |
| Composio | [pricing](https://composio.dev/pricing), [Google Calendar](https://docs.composio.dev/toolkits/googlecalendar) |
| Revyl | [pricing](https://www.revyl.com/pricing), [Verify](https://docs.revyl.com/verify) |
| Git Cafe | [pricing](https://git.cafe/pricing), [GitHub sync](https://git.cafe/docs/integrations/github-sync), [running Actions](https://git.cafe/docs/ci/actions) |
| Treg | [home](https://treg.to/), [docs](https://treg.to/docs), [video data](https://treg.to/use-cases/video-details-views-and-stats) |
| Hedra | [model price](https://www.hedra.com/models/video/bytedance/omnihuman-15), [billing](https://www.hedra.com/docs/pages/developer/v3/billing) |

**Coding agents:** how Claude Code reads [CLAUDE.md, AGENTS.md and rules](https://code.claude.com/docs/en/memory.md) and [skills](https://code.claude.com/docs/en/skills.md)

**Papers and drand:** [PAPERS.md](PAPERS.md). **Repos and packages:** [REPOS.md](REPOS.md). **Similar apps:** [PROPOSAL.md](PROPOSAL.md#what-already-exists). **What was run:** [TESTING.md](TESTING.md#what-was-really-run).
