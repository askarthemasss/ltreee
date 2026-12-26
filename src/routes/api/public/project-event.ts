import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({
  username: z.string().min(1).max(50),
  kind: z.enum(["view", "demo_click", "repo_click"]),
  projectIds: z.array(z.string().uuid()).min(1).max(50),
});

export const Route = createFileRoute("/api/public/project-event")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { analyticsGuard, eventKey, readAnalyticsJson } =
          await import("@/lib/analytics-guard.server");
        let body: unknown;
        try {
          body = await readAnalyticsJson(request);
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        const parsed = bodySchema.safeParse(body);
        if (!parsed.success) return new Response("Bad request", { status: 400 });

        const { username, kind } = parsed.data;
        const projectIds = [...new Set(parsed.data.projectIds)];
        return analyticsGuard.run(
          eventKey(request, "project-event"),
          projectIds.length,
          async () => {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { recordProjectEvent } = await import("@/lib/public-analytics-data.server");
            return recordProjectEvent(supabaseAdmin, username, kind, projectIds);
          },
        );
      },
    },
  },
});
