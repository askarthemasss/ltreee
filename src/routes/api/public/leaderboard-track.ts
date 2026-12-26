import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/leaderboard-track")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { analyticsGuard, eventKey } = await import("@/lib/analytics-guard.server");
        return analyticsGuard.run(eventKey(request, "leaderboard-track"), 1, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { recordLeaderboardView } = await import("@/lib/public-analytics-data.server");
          return recordLeaderboardView(supabaseAdmin);
        });
      },
    },
  },
});
