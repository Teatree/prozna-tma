import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { DataModel } from "./_generated/dataModel";

// Password provider for admin-only access
const AdminPassword = Password<DataModel>({
  profile(params) {
    return {
      email: params.email as string,
    };
  },
});

export const { auth, signIn, signOut, store } = convexAuth({
  providers: [AdminPassword],
  callbacks: {
    async createOrUpdateUser(ctx, args) {
      // Only allow existing users (created via adminSetup:createAdmin)
      if (args.existingUserId) {
        return args.existingUserId;
      }

      // Block new sign-ups - admins must be created via createAdmin
      throw new Error(
        "Access denied. Admin accounts must be created by an administrator."
      );
    },
  },
});
