import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { passwordChangeSchema, performPasswordChange } from "./account-validation";

export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => passwordChangeSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: identity, error } = await context.supabase.auth.getUser();
    if (error || !identity.user?.email) throw new Error("Sign in with your email account before changing your password");
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Password changes are temporarily unavailable");
    const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    await performPasswordChange(data, async (password) => {
      const result = await auth.auth.signInWithPassword({ email: identity.user.email ?? "", password });
      if (result.error) {
        if (result.error.status === 429) throw new Error("Too many attempts. Please wait before trying again");
        throw new Error("Current password is incorrect. No changes were made");
      }
      if (result.data.user.id !== context.userId) throw new Error("Account verification failed");
    }, async (password, currentPassword) => {
      try {
        const result = await auth.auth.updateUser({ password, current_password: currentPassword });
        if (result.error) throw new Error(result.error.message);
      } finally {
        await auth.auth.signOut({ scope: "local" });
      }
    });
    return { changed: true };
  });