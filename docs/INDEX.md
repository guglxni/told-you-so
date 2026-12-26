# Start here

A map of these files. Each one has one job, and they point to each other instead of repeating.

**If you are a coding agent:** `AGENTS.md` at the root is already loaded. Open only the file your task needs from the table below.

**If you are new here:** read the [README](../README.md), then [ARCHITECTURE.md](ARCHITECTURE.md).

## Which file for which question

| Question | File |
|---|---|
| What are the rules for working in this repo? | [AGENTS.md](../AGENTS.md). [CLAUDE.md](../CLAUDE.md) loads it for Claude Code |
| Why does this app exist, and how do I describe it? | [PROPOSAL.md](PROPOSAL.md) |
| What does each screen do, in every state? | [PRD.md](PRD.md) |
| What exactly must work, and which test proves it? | [REQUIREMENTS.md](REQUIREMENTS.md) |
| How does it look, move and speak? | [DESIGN.md](DESIGN.md) |
| How is it built? Tables, functions, files, config, failures | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Why is the maths code the way it is? Eleven faults that were fixed | [FIXES.md](FIXES.md) |
| Which repo do I clone, and what do I take from it? | [REPOS.md](REPOS.md) |
| What does a partner do here? Limits, traps, keys | [PARTNERS.md](PARTNERS.md) |
| How do I test it, and what has been run? | [TESTING.md](TESTING.md) |
| Which paper is this from, and is there code? | [PAPERS.md](PAPERS.md) |
| Where did a fact come from? What is still unknown? | [SOURCES.md](SOURCES.md) |

## The maths

| File | Explains | Code |
|---|---|---|
| [01-SEALING](math/01-SEALING.md) | Why nobody can open early and everybody can open on time. A second opener built from the paper | `shared/seal.ts` |
| [02-FINGERPRINTS](math/02-FINGERPRINTS.md) | How anyone can tell nothing was changed, and the check page | `shared/seal.ts`, `convex/envelopes.ts` |
| [03-SCORING](math/03-SCORING.md) | Points, why honesty wins, the stamp, the table | `shared/settle.ts` |
| [04-SETTLING](math/04-SETTLING.md) | Quotes, two readers, votes, pages that give orders | `shared/settle.ts`, `convex/settling.ts` |
| [05-RACE-AND-TIME](math/05-RACE-AND-TIME.md) | The fair race, rounds, and measuring "at the same moment" | `runners/race.py`, `convex/opening.ts` |

## For Claude Code

| File | Loads |
|---|---|
| `CLAUDE.md` | At the start of every session, with `AGENTS.md` inside it |
| `.claude/rules/convex.md` | When a file in `convex/` is opened |
| `.claude/rules/shared.md` | When a file in `shared/` or `runners/` is opened |
| `.claude/skills/add-partner/SKILL.md` | For adding a partner, or with `/add-partner NAME` |
| `.claude/skills/change-sealing/SKILL.md` | Before changing the sealing or the scoring |

The `SKILL.md` files sit there because that is the only place Claude Code looks for them. Other agents: give them `AGENTS.md`. The skills are plain Markdown, so you can also paste one in as a prompt.

## How current they are

These files describe the app as its code stood on 26 December 2026, and say "later" where something isn't built yet.

**When the code and a file disagree,** the code is right about what the app does and these files are right about what it should do. Fix whichever is wrong in the same commit.
