import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const reader = v.union(
  v.literal("firecrawl"), v.literal("anchor"), v.literal("treg"),   // read a page or a number
  v.literal("daytona"), v.literal("instabox"),                      // run a command
);

/** How the answer will be found. Fixed before the first seal, and part of the root. */
export const rule = v.object({
  how: v.union(v.literal("web"), v.literal("run"), v.literal("friends")),
  source: v.optional(v.string()),    // page address, or the command to run
  wording: v.string(),               // what counts as each answer, in plain words
  settleAt: v.number(),
});

export default defineSchema({
  rooms: defineTable({ name: v.string(), isSample: v.boolean() }),

  seats: defineTable({
    roomId: v.id("rooms"),
    name: v.string(),
    tokenHash: v.string(),                 // the link secret itself is never stored
    userId: v.optional(v.string()),        // WorkOS subject, once somebody claims the seat
    chatSpaceId: v.optional(v.string()),   // Photon space, once they text the join code
  }).index("by_room", ["roomId"]).index("by_token", ["tokenHash"]).index("by_user", ["userId"]),

  envelopes: defineTable({
    roomId: v.id("rooms"),
    askedBy: v.id("seats"),
    question: v.string(),
    kind: v.union(v.literal("yesno"), v.literal("number"), v.literal("choice")),
    options: v.optional(v.array(v.string())),
    unit: v.optional(v.string()),
    rule,
    sealBy: v.number(),
    opensAt: v.number(),
    round: v.number(),                     // drand round that opens it
    stage: v.union(v.literal("sealing"), v.literal("locked"), v.literal("open"),
      v.literal("settled"), v.literal("no_call")),
    root: v.optional(v.string()),
    witness: v.optional(v.string()),       // address of the outside copy of the root
    beacon: v.optional(v.object({ round: v.number(), randomness: v.string(), signature: v.string() })),
    openedAt: v.optional(v.number()),
    answer: v.optional(v.string()),        // set only by convex/settling.ts
  }).index("by_room", ["roomId"]).index("by_stage", ["stage"]),

  seals: defineTable({
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    sealed: v.string(),                    // timelock ciphertext, always the same length
    commitment: v.string(),                // SHA-256 of the padded call
    voiceId: v.optional(v.id("_storage")), // AES-GCM ciphertext; its key is inside the seal
    changes: v.number(),                   // times replaced before the lock, shown to everyone
  }).index("by_envelope_seat", ["envelopeId", "seatId"]),

  calls: defineTable({                     // written once, after the beacon is out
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
    quote: v.optional(v.string()),
    pictureId: v.optional(v.id("_storage")),
    problem: v.optional(v.string()),
  }).index("by_envelope", ["envelopeId"]),

  votes: defineTable({
    envelopeId: v.id("envelopes"),
    seatId: v.id("seats"),
    answer: v.string(),                    // an answer, or "cant_tell"
  }).index("by_envelope_seat", ["envelopeId", "seatId"]),
});
