import { z } from "zod";
import type { JsonValue, McpTool, ToolAnnotations, ToolContext, ToolResult } from "./types";

interface ToolDefinition<Shape extends z.ZodRawShape> {
  name: string;
  title: string;
  description: string;
  inputSchema: Shape;
  annotations: ToolAnnotations;
  /** Example argument objects shown to agents in the JSON Schema. */
  examples?: Record<string, JsonValue>[];
  handler: (input: z.infer<z.ZodObject<Shape>>, ctx: ToolContext) => Promise<ToolResult>;
}

/**
 * Define an MCP tool from a Zod argument shape. The same schema validates
 * calls at runtime and is published to agents as JSON Schema (with examples)
 * via tools/list, so the two can never drift apart.
 */
export function defineTool<Shape extends z.ZodRawShape>(
  definition: ToolDefinition<Shape>,
): McpTool {
  const schema = z.object(definition.inputSchema).strict();
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema) as Record<string, JsonValue>;
  if (definition.examples?.length) {
    jsonSchema["examples"] = definition.examples as unknown as JsonValue;
  }
  const exampleText = definition.examples?.length
    ? `\nExample arguments: ${JSON.stringify(definition.examples[0])}`
    : "";
  return {
    name: definition.name,
    title: definition.title,
    description: definition.description + exampleText,
    annotations: definition.annotations,
    inputSchema: jsonSchema,
    ...(definition.examples ? { examples: definition.examples } : {}),
    call: async (args, ctx) => definition.handler(schema.parse(args ?? {}), ctx),
  };
}

/** Same tool under a second, agent-friendly name (backwards-compatible alias). */
export function aliasTool(tool: McpTool, name: string, title: string): McpTool {
  return {
    ...tool,
    name,
    title,
    description: `${tool.description}\n(Alias of ${tool.name}.)`,
  };
}
