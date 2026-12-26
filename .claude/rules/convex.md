---
paths:
  - "convex/**/*.ts"
---

# Convex files

- Read `node_modules/convex/docs/what-to-use-when.md` before adding a table, loop or counter.
- Start every public function with `seatFor(ctx, token, roomId)`. The exceptions are making or joining a room, the sample room, and `looking.proof`, which works only after opening.
- Return only what the screen needs. `looking.view` must not return locked text while the stage is `sealing`.
- Stages only move forward: `sealing`, `locked`, `open`, then `settled` or `no_call`. After that only a majority vote can change the result. Check the stage before you write.
- Settling runs after the calls are read, after every reading and after every vote. Add readings with `settling.addReading`.
- Scheduled mutations run exactly once. Actions may fail, so a mutation must check back on them. `opening.start` shows how, and `crons.sweep` catches the rest.
- A model's output is a reading. It never reaches `answer`.
- Don't add a file here without merging two. The folder stays small enough to read in one go.
- No tests and no sample files in this folder.
