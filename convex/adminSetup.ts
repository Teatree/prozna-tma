import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { Scrypt } from "lucia";

/**
 * Create an admin user with email and hashed password.
 *
 * Run from Convex dashboard -> Functions -> adminSetup:createAdmin
 *
 * Example: { "email": "admin@example.com", "password": "securepassword123" }
 */
export const createAdmin = internalMutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { email, password }) => {
    // Check if user already exists
    const existingUser = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("email"), email))
      .first();

    if (existingUser) {
      // Check if authAccount exists
      const existingAccount = await ctx.db
        .query("authAccounts")
        .filter((q) =>
          q.and(
            q.eq(q.field("provider"), "password"),
            q.eq(q.field("providerAccountId"), email),
          ),
        )
        .first();

      if (existingAccount) {
        throw new Error(`Admin ${email} already exists`);
      }

      // User exists but no password - add password
      const scrypt = new Scrypt();
      const passwordHash = await scrypt.hash(password);

      await ctx.db.insert("authAccounts", {
        provider: "password",
        providerAccountId: email,
        userId: existingUser._id,
        secret: passwordHash,
      });

      return {
        success: true,
        message: "Password added to existing user",
        email,
      };
    }

    // Create new user with hashed password
    const scrypt = new Scrypt();
    const passwordHash = await scrypt.hash(password);

    const userId = await ctx.db.insert("users", {
      email,
      emailVerificationTime: Date.now(),
      role: "admin",
    });

    await ctx.db.insert("authAccounts", {
      provider: "password",
      providerAccountId: email,
      userId,
      secret: passwordHash,
    });

    return { success: true, message: "Admin created", email, userId };
  },
});

/**
 * Update an admin user's password.
 *
 * Run from Convex dashboard -> Functions -> adminSetup:updatePassword
 *
 * Example: { "email": "admin@example.com", "password": "newpassword123" }
 */
export const updatePassword = internalMutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { email, password }) => {
    const existingUser = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("email"), email))
      .first();

    if (!existingUser) {
      throw new Error("User not found");
    }

    const existingAccount = await ctx.db
      .query("authAccounts")
      .filter((q) =>
        q.and(
          q.eq(q.field("provider"), "password"),
          q.eq(q.field("providerAccountId"), email),
        ),
      )
      .first();

    if (!existingAccount) {
      throw new Error("Password account not found");
    }

    const scrypt = new Scrypt();
    const passwordHash = await scrypt.hash(password);

    await ctx.db.patch(existingAccount._id, {
      secret: passwordHash,
    });

    return { success: true, message: "Password updated", email };
  },
});

/**
 * Delete an admin user by ID.
 *
 * Run from Convex dashboard -> Functions -> adminSetup:deleteAdmin
 *
 * Example: { "userId": "jh7..." }
 */
export const deleteAdmin = internalMutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    if (!user) {
      throw new Error("User not found");
    }

    // Delete auth accounts
    const authAccounts = await ctx.db
      .query("authAccounts")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect();

    for (const account of authAccounts) {
      await ctx.db.delete(account._id);
    }

    // Delete sessions
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect();

    for (const session of sessions) {
      // Delete refresh tokens for this session
      const refreshTokens = await ctx.db
        .query("authRefreshTokens")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .collect();

      for (const token of refreshTokens) {
        await ctx.db.delete(token._id);
      }

      await ctx.db.delete(session._id);
    }

    // Delete user
    await ctx.db.delete(userId);

    return { success: true, message: "Admin deleted", email: user.email };
  },
});
