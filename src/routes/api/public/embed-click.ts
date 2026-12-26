import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const LAYOUTS = ["vertical", "horizontal", "grid", "icons"] as const;
const THEMES = ["dark", "light", "transparent"] as const;

const bodySchema = z.object({
  token: z.string().min(1).max(300),
  linkId: z.string().uuid(),
  layout: z.enum(LAYOUTS),
  theme: z.enum(THEMES),
});

export const Route = createFileRoute("/api/public/embed-click")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { analyticsGuard, readAnalyticsJson } = await import("@/lib/analytics-guard.server");
        let body: unknown;
        try {
          body = await readAnalyticsJson(request);
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        const parsed = bodySchema.safeParse(body);
        if (!parsed.success) return new Response("Bad request", { status: 400 });

        const { verifyEmbedToken } = await import("@/lib/embed-token.server");
        // Only clicks from a freshly rendered embed (server-signed token) count.
        const verified = verifyEmbedToken(parsed.data.token);
        if (!verified) return new Response("Forbidden", { status: 403 });

        const { linkId, layout, theme } = parsed.data;
        return analyticsGuard.run(undefined, 1, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { recordEmbedClick } = await import("@/lib/public-analytics-data.server");
          return recordEmbedClick(supabaseAdmin, verified, linkId, layout, theme);
        });
      },
    },
  },
});
