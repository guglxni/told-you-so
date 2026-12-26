@AGENTS.md

## For Claude Code

- `AGENTS.md` holds the rules for every agent. Add shared rules there, and only Claude's own here.
- Rules for `convex/` and `shared/` load by themselves from `.claude/rules/` when you open those files.
- Skills in this repo: `/add-partner <name>`, `/change-sealing`.
- Work in plan mode for anything that touches `shared/seal.ts`, `shared/settle.ts` or `convex/schema.ts`.
