import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Define only the auth tables we need (no verification codes or OAuth verifiers)
export default defineSchema({
  users: defineTable({
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    image: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.optional(v.string()),
    isAnonymous: v.optional(v.boolean()),
  }).index("email", ["email"]),

  authAccounts: defineTable({
    provider: v.string(),
    providerAccountId: v.string(),
    userId: v.id("users"),
    secret: v.optional(v.string()),
    emailVerified: v.optional(v.string()),
  })
    .index("providerAndAccountId", ["provider", "providerAccountId"])
    .index("userId", ["userId"]),

  authSessions: defineTable({
    userId: v.id("users"),
    expirationTime: v.number(),
  }).index("userId", ["userId"]),

  authRefreshTokens: defineTable({
    sessionId: v.id("authSessions"),
    expirationTime: v.number(),
    firstUsedTime: v.optional(v.number()),
    parentRefreshTokenId: v.optional(v.id("authRefreshTokens")),
  })
    .index("sessionId", ["sessionId"])
    .index("sessionIdAndParentRefreshTokenId", [
      "sessionId",
      "parentRefreshTokenId",
    ]),

  authRateLimits: defineTable({
    identifier: v.string(),
    count: v.number(),
    lastRequest: v.number(),
  }).index("identifier", ["identifier"]),
});
