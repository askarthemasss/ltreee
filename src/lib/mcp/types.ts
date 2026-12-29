/**
 * LTReee's own MCP types. The server is implemented in this repo
 * (src/lib/mcp/protocol.ts) — no third-party MCP framework is involved.
 */

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ToolContext {
  /** Supabase user id (`sub` claim) of the verified OAuth token. */
  getUserId(): string | null;
  /** Raw verified OAuth bearer token, forwarded to Supabase so RLS applies. */
  getToken(): string | null;
  isAuthenticated(): boolean;
}

export interface ToolResult {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, JsonValue>;
  isError?: boolean;
}

export interface ToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

/** A tool ready to serve over MCP: JSON Schema for agents + a callable. */
export interface McpTool {
  name: string;
  title: string;
  description: string;
  annotations: ToolAnnotations;
  /** JSON Schema (draft 2020-12) describing the tool arguments. */
  inputSchema: Record<string, JsonValue>;
  /** Example argument objects, also embedded in inputSchema.examples. */
  examples?: Record<string, JsonValue>[];
  /**
   * Validate raw arguments and run the tool. Throws an error named
   * "ZodError" (with an `issues` array) for invalid arguments.
   */
  call(args: unknown, ctx: ToolContext): Promise<ToolResult>;
}
