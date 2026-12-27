import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const kind = v.union(v.literal("yesno"), v.literal("number"), v.literal("choice"));

export const reader = v.union(
  v.literal("firecrawl"),                       // reads a page
  v.literal("daytona"), v.literal("instabox"),  // run the program, each on its own machine
  v.literal("convex"),                          // runs it here, when a machine is missing
);

/** How the answer will be found. Fixed before the first seal, and part of the root. */
export const rule = v.object({
  how: v.union(v.literal("web"), v.literal("run"), v.literal("friends")),
  source: v.optional(v.string()),    // page address, or a program listed in shared/runners.ts
  wording: v.string(),               // what counts as each answer, in plain words
  outcomes: v.optional(v.union(      // how a fact on a page becomes yes or no, with no model in between
    v.object({ by: v.literal("phrases"), list: v.array(v.object({ answer: v.string(), says: v.array(v.string()) })) }),
    v.object({ by: v.literal("atLeast"), number: v.number() }),
  )),
  settleAt: v.number(),
});

export const beacon = v.object({ round: v.number(), randomness: v.string(), signature: v.string() });

export default defineSchema({
  rooms: defineTable({
    name: v.string(),
    code: v.string(),                      // random, in the room's link
    isSample: v.boolean(),                 // anyone may look, nobody may join
  }).index("by_code", ["code"]).index("by_sample", ["isSample"]),

  seats: defineTable({
    roomId: v.id("rooms"),
    name: v.string(),
    tokenHash: v.string(),                 // the seat's secret itself is never stored
    house: v.optional(v.boolean()),        // seals random picks, and never votes
    account: v.optional(v.string()),       // the WorkOS user who kept this seat. No email, no name
  }).index("by_room", ["roomId"]).index("by_token", ["tokenHash"]).index("by_account", ["account"]),

  envelopes: defineTable({
    roomId: v.id("rooms"),
    askedBy: v.id("seats"),
    question: v.string(),
    kind,
    options: v.optional(v.array(v.string())),
    unit: v.optional(v.string()),
    rule,
    sealBy: v.number(),
    opensAt: v.number(),
    round: v.number(),                     // drand round that opens it
    stage: v.union(v.literal("sealing"), v.literal("locked"), v.literal("open"),
      v.literal("settled"), v.literal("no_call")),
    root: v.optional(v.string()),          // one hash over the terms, every seal and its owner
    sealedNames: v.optional(v.array(v.object({ seatId: v.id("seats"), name: v.string() }))), // fixed at closing
    beacon: v.optional(beacon),            // the public key, once it exists
    openedAt: v.optional(v.number()),
    callsRead: v.optional(v.boolean()),    // the server has opened its copy, so it can score
    answer: v.optional(v.string()),        // set only by convex/settling.ts
    why: v.optional(v.string()),           // who or what decided, in words
  }).index("by_room", ["roomId"]).index("by_stage", ["stage", "opensAt"]),

  seals: defineTable({
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    sealed: v.string(),                    // timelock ciphertext, always the same length
    commitment: v.string(),                // SHA-256 of the padded call
    changes: v.number(),                   // times replaced before the lock, shown to everyone
  }).index("by_envelope_seat", ["envelopeId", "seatId"]),

  calls: defineTable({                     // written once, after the key is out
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    ok: v.boolean(),                       // false: would not open or did not match its seal
    answer: v.optional(v.string()),
    confidence: v.optional(v.number()),
    because: v.optional(v.string()),
    points: v.optional(v.number()),
    toldYouSo: v.optional(v.boolean()),
  }).index("by_envelope", ["envelopeId"]).index("by_seat", ["seatId"]),

  readings: defineTable({                  // evidence, append only
    envelopeId: v.id("envelopes"),
    reader,
    value: v.optional(v.string()),
    fact: v.optional(v.string()),          // the exact words the answer rests on
    quote: v.optional(v.string()),
    output: v.optional(v.string()),        // exactly what the program printed
    pictureId: v.optional(v.id("_storage")),
    problem: v.optional(v.string()),       // why this reading does not count
  }).index("by_envelope", ["envelopeId"]),

  votes: defineTable({
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    answer: v.string(),                    // an answer, or "cant_tell"
  }).index("by_envelope_seat", ["envelopeId", "seatId"]),

  sightings: defineTable({                 // when each screen lifted its flaps
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    lateMs: v.number(),                    // after opensAt, by the server's clock as that screen knows it
  }).index("by_envelope_seat", ["envelopeId", "seatId"]),
});
