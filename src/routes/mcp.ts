import { createFileRoute } from "@tanstack/react-router";

/**
 * Independent MCP endpoint: POST JSON-RPC 2.0 messages (Streamable HTTP,
 * stateless). Implemented in src/lib/mcp/ — no third-party MCP framework.
 * OAuth discovery: /.well-known/oauth-protected-resource
 */
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      ANY: async ({ request }) => {
        const { handleMcpRoute } = await import("../lib/mcp/index");
        return handleMcpRoute(request);
      },
    },
  },
});
