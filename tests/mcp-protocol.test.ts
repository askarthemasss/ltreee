import assert from "node:assert/strict";
import test from "node:test";
import { verifyOAuthToken } from "../src/lib/mcp/auth.ts";
import { handleMcpRequest, protectedResourceMetadata } from "../src/lib/mcp/protocol.ts";
import type { McpTool } from "../src/lib/mcp/types.ts";

const ISSUER = "https://example.supabase.co/auth/v1";

const echoTool: McpTool = {
  name: "create_link",
  title: "Add a link",
  description: 'Add a link. Example arguments: {"title":"GitHub"}',
  annotations: { readOnlyHint: false },
  inputSchema: {
    type: "object",
    properties: { title: { type: "string" } },
    required: ["title"],
    examples: [{ title: "GitHub", url: "https://github.com/you" }],
  },
  call: async (args, ctx) => {
    const input = args as { title?: unknown };
    if (typeof input.title !== "string") {
      const error = new Error("title: Required");
      error.name = "ZodError";
      throw error;
    }
    return {
      content: [
        { type: "text", text: JSON.stringify({ user: ctx.getUserId(), title: input.title }) },
      ],
      structuredContent: { title: input.title },
    };
  },
};

function mcpRequest(body: unknown, token?: string): Request {
  return new Request("https://ltreee.app/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

const options = {
  name: "ltreee",
  title: "LTReee",
  version: "2.0.0",
  instructions: "test",
  tools: [echoTool],
  resourceMetadataUrl: "https://ltreee.app/.well-known/oauth-protected-resource",
  verifyToken: async (token: string) =>
    token === "good-token" ? { userId: "user-1", clientId: "client-1", token } : null,
};

test("unauthenticated requests get 401 with discovery metadata pointer", async () => {
  const response = await handleMcpRequest(
    mcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    options,
  );
  assert.equal(response.status, 401);
  assert.match(response.headers.get("www-authenticate") ?? "", /oauth-protected-resource/);
});

test("initialize negotiates protocol version and advertises tools", async () => {
  const response = await handleMcpRequest(
    mcpRequest(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "t", version: "0" },
        },
      },
      "good-token",
    ),
    options,
  );
  const body = (await response.json()) as {
    result: { protocolVersion: string; serverInfo: { name: string } };
  };
  assert.equal(body.result.protocolVersion, "2025-03-26");
  assert.equal(body.result.serverInfo.name, "ltreee");
});

test("tools/list exposes JSON Schema with examples; tools/call runs as the user", async () => {
  const list = await handleMcpRequest(
    mcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }, "good-token"),
    options,
  );
  const listBody = (await list.json()) as {
    result: { tools: { name: string; inputSchema: { examples: unknown[] } }[] };
  };
  assert.equal(listBody.result.tools[0]?.name, "create_link");
  assert.equal(listBody.result.tools[0]?.inputSchema.examples.length, 1);

  const call = await handleMcpRequest(
    mcpRequest(
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "create_link", arguments: { title: "GitHub" } },
      },
      "good-token",
    ),
    options,
  );
  const callBody = (await call.json()) as { result: { structuredContent: { title: string } } };
  assert.equal(callBody.result.structuredContent.title, "GitHub");

  const invalid = await handleMcpRequest(
    mcpRequest(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "create_link", arguments: {} },
      },
      "good-token",
    ),
    options,
  );
  const invalidBody = (await invalid.json()) as { error: { code: number } };
  assert.equal(invalidBody.error.code, -32602);
});

test("notifications get 202, unknown methods and tools get JSON-RPC errors, GET is 405", async () => {
  const notification = await handleMcpRequest(
    mcpRequest({ jsonrpc: "2.0", method: "notifications/initialized" }, "good-token"),
    options,
  );
  assert.equal(notification.status, 202);

  const unknown = await handleMcpRequest(
    mcpRequest({ jsonrpc: "2.0", id: 5, method: "resources/list" }, "good-token"),
    options,
  );
  assert.equal(((await unknown.json()) as { error: { code: number } }).error.code, -32601);

  const get = await handleMcpRequest(new Request("https://ltreee.app/mcp"), options);
  assert.equal(get.status, 405);
});

test("protected-resource metadata points at /mcp and the Supabase issuer", () => {
  const metadata = protectedResourceMetadata("https://ltreee.app", ISSUER);
  assert.equal(metadata.resource, "https://ltreee.app/mcp");
  assert.deepEqual(metadata.authorization_servers, [ISSUER]);
});

// --- JWT verification with a synthetic ES256 keypair + JWKS fixture ---

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function signedToken(
  claims: Record<string, unknown>,
): Promise<{ token: string; jwks: unknown }> {
  const keyPair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const publicJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const header = base64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "ES256", kid: "test-key", typ: "JWT" })),
  );
  const payload = base64Url(new TextEncoder().encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keyPair.privateKey,
    new TextEncoder().encode(`${header}.${payload}`),
  );
  return {
    token: `${header}.${payload}.${base64Url(new Uint8Array(signature))}`,
    jwks: { keys: [{ ...publicJwk, kid: "test-key", alg: "ES256", use: "sig" }] },
  };
}

test("verifyOAuthToken accepts a valid OAuth JWT and rejects expired/non-OAuth ones", async () => {
  const now = Math.floor(Date.now() / 1000);
  const base = {
    iss: ISSUER,
    aud: "authenticated",
    sub: "user-1",
    client_id: "client-1",
    exp: now + 3600,
  };

  const good = await signedToken(base);
  const fetchFn = async () => Response.json(good.jwks);
  const verified = await verifyOAuthToken(good.token, { issuer: ISSUER, fetchFn });
  assert.equal(verified?.userId, "user-1");
  assert.equal(verified?.clientId, "client-1");

  const expired = await signedToken({ ...base, exp: now - 10 });
  assert.equal(
    await verifyOAuthToken(expired.token, {
      issuer: ISSUER,
      fetchFn: async () => Response.json(expired.jwks),
    }),
    null,
  );

  const { client_id: _dropped, ...noClient } = base;
  const sessionToken = await signedToken(noClient);
  assert.equal(
    await verifyOAuthToken(sessionToken.token, {
      issuer: ISSUER,
      fetchFn: async () => Response.json(sessionToken.jwks),
    }),
    null,
  );
});
