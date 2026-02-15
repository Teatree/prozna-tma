import { query } from "./_generated/server";
import { auth } from "./auth";

// Check if the current user is an admin (has a valid session)
export const isAdmin = query({
  args: {},
  handler: async (ctx) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      return { isAdmin: false, email: null };
    }

    const user = await ctx.db.get(userId);
    const email = user?.email;

    if (!email) {
      return { isAdmin: false, email: null };
    }

    // If they have a valid session, they're an admin
    // Only admins can sign in (accounts created via createAdmin)
    return {
      isAdmin: true,
      email,
    };
  },
});
