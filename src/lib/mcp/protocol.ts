/**
 * LTReee's own MCP server: stateless Streamable HTTP transport speaking
 * JSON-RPC 2.0 (MCP protocol revisions 2024-11-05 through 2025-06-18).
 *
 * One POST per message, JSON responses, no sessions and no SSE stream —
 * every tool is a short request/response call. Authentication is OAuth 2.1
 * bearer tokens verified by ./auth.ts; unauthenticated requests get a 401
 * pointing at the protected-resource metadata so MCP clients can discover
 * the authorization server and start the sign-in flow.
 */
import type { McpTool, ToolContext } from "./types.ts";
import type { VerifiedToken } from "./auth.ts";

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;
export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

export interface McpServerOptions {
  name: string;
  title: string;
  version: string;
  instructions: string;
  tools: McpTool[];
  /** Absolute URL of /.well-known/oauth-protected-resource for this origin. */
  resourceMetadataUrl: string;
  /** Verify the bearer token; return null to reject with 401. */
  verifyToken: (token: string) => Promise<VerifiedToken | null>;
}

interface JsonRpcRequest {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: Record<string, unknown>;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

function rpcError(id: string | number | null, code: number, message: string, status = 200) {
  return jsonResponse({ jsonrpc: "2.0", id, error: { code, message } }, status);
}

function unauthorized(options: McpServerOptions): Response {
  return jsonResponse({ error: "unauthorized" }, 401, {
    "www-authenticate":
      `Bearer realm="mcp", resource_metadata="${options.resourceMetadataUrl}", ` +
      `error="invalid_token", error_description="Sign in to LTReee to use this MCP server"`,
  });
}

function toolContext(verified: VerifiedToken): ToolContext {
  return {
    getUserId: () => verified.userId,
    getToken: () => verified.token,
    isAuthenticated: () => true,
  };
}

/** Handle one MCP Streamable HTTP request (POST /mcp). */
export async function handleMcpRequest(
  request: Request,
  options: McpServerOptions,
): Promise<Response> {
  if (request.method !== "POST") {
    // Stateless server: no SSE stream to open (GET) and no session to end.
    return rpcError(null, -32000, "Method not allowed: POST JSON-RPC messages to /mcp", 405);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return unauthorized(options);
  const verified = await options.verifyToken(token);
  if (!verified) return unauthorized(options);

  let message: JsonRpcRequest;
  try {
    message = (await request.json()) as JsonRpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error: body must be a JSON-RPC message", 400);
  }
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return rpcError(null, -32600, "Invalid Request: expected a single JSON-RPC message", 400);
  }
  const id = message.id ?? null;
  const method = typeof message.method === "string" ? message.method : "";
  const params = message.params ?? {};

  // Notifications (no id) need no response body.
  if (message.id === undefined) {
    return new Response(null, { status: 202, headers: { "cache-control": "no-store" } });
  }

  switch (method) {
    case "initialize": {
      const requested =
        typeof params["protocolVersion"] === "string" ? params["protocolVersion"] : "";
      const protocolVersion = (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
        ? requested
        : LATEST_PROTOCOL_VERSION;
      return jsonResponse({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: options.name, title: options.title, version: options.version },
          instructions: options.instructions,
        },
      });
    }
    case "ping":
      return jsonResponse({ jsonrpc: "2.0", id, result: {} });
    case "tools/list":
      return jsonResponse({
        jsonrpc: "2.0",
        id,
        result: {
          tools: options.tools.map((tool) => ({
            name: tool.name,
            title: tool.title,
            description: tool.description,
            inputSchema: tool.inputSchema,
            annotations: tool.annotations,
          })),
        },
      });
    case "tools/call": {
      const name = typeof params["name"] === "string" ? params["name"] : "";
      const tool = options.tools.find((candidate) => candidate.name === name);
      if (!tool) {
        return rpcError(
          id,
          -32602,
          `Unknown tool "${name}". Call tools/list to see available tools.`,
        );
      }
      try {
        const result = await tool.call(params["arguments"] ?? {}, toolContext(verified));
        return jsonResponse({ jsonrpc: "2.0", id, result });
      } catch (error) {
        if (error instanceof Error && error.name === "ZodError") {
          return rpcError(id, -32602, `Invalid arguments for ${name}: ${error.message}`);
        }
        const text = error instanceof Error ? error.message : "Tool call failed.";
        return jsonResponse({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text }], isError: true },
        });
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method || "(missing)"}`);
  }
}

/** RFC 9728 protected-resource metadata for MCP OAuth discovery. */
export function protectedResourceMetadata(origin: string, issuer: string) {
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [issuer],
    bearer_methods_supported: ["header"],
    resource_name: "LTReee",
    resource_documentation: `${origin}/developers`,
  };
}
