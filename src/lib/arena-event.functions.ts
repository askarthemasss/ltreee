import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Issues a signed tracking token for a published profile's Arena render. */
export const getArenaEventToken = createServerFn({ method: "GET" })
  .validator((data: unknown) => z.object({ username: z.string().min(1).max(50) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { issueArenaEventToken } = await import("./arena-event-token.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("username", data.username.trim().toLowerCase())
      .eq("is_published", true)
      .maybeSingle();
    if (!profile) return null;
    try {
      return issueArenaEventToken(profile.id);
    } catch {
      return null;
    }
  });
