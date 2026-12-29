import { createFileRoute } from "@tanstack/react-router";

/** RFC 9728 OAuth protected-resource metadata for MCP client discovery. */
export const Route = createFileRoute("/.well-known/oauth-protected-resource")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleProtectedResourceMetadata } = await import("../../lib/mcp/index");
        return handleProtectedResourceMetadata(request);
      },
    },
  },
});
