import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { usernameError } from "./validation";

export const checkUsernameAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => z.object({ username: z.string().max(64) }).parse(data))
  .handler(async ({ data, context }) => {
    const username = data.username.toLowerCase().trim();
    if (usernameError(username)) {
      return { available: false };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: own, error: ownError }, { data: published, error: publishedError }] =
      await Promise.all([
        context.supabase
          .from("profiles")
          .select("id")
          .eq("username", username)
          .eq("user_id", context.userId)
          .maybeSingle(),
        supabaseAdmin
          .from("public_profiles" as never)
          .select("username")
          .eq("username", username)
          .maybeSingle(),
      ]);
    if (ownError || publishedError) throw new Error("Could not check that username right now.");
    // Only published profiles and the caller's own profile affect availability.
    return { available: Boolean(own) || !published };
  });
