/**
 * OAuth bearer-token verification for the LTReee MCP server.
 *
 * LTReee is an OAuth 2.1 resource server; Supabase Auth is the authorization
 * server. Tokens are JWTs signed by Supabase Auth, verified here against its
 * JWKS (ES256/RS256) with WebCrypto — no third-party MCP/auth framework.
 * The verified token is then forwarded to Supabase REST so row-level
 * security applies as the signed-in user.
 */

export interface VerifiedToken {
  userId: string;
  clientId: string;
  token: string;
}

export interface VerifyOptions {
  /** Expected `iss`, e.g. https://<project-ref>.supabase.co/auth/v1 */
  issuer: string;
  /** Expected audience; Supabase user tokens carry "authenticated". */
  audience?: string;
  /** Require an OAuth client claim (rejects plain dashboard session tokens). */
  requireOAuthClientClaim?: boolean;
  fetchFn?: typeof fetch;
  nowSeconds?: number;
}

interface Jwk {
  kid?: string;
  kty?: string;
  alg?: string;
  crv?: string;
  [key: string]: unknown;
}

const jwksCache = new Map<string, { keys: Jwk[]; fetchedAt: number }>();
const JWKS_TTL_MS = 10 * 60 * 1000;

function base64UrlDecode(segment: string): Uint8Array {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJsonSegment(segment: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(new TextDecoder().decode(base64UrlDecode(segment)));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Malformed JWT segment");
  }
  return parsed as Record<string, unknown>;
}

async function fetchJwks(issuer: string, fetchFn: typeof fetch): Promise<Jwk[]> {
  const cached = jwksCache.get(issuer);
  if (cached && Date.now() - cached.fetchedAt < JWKS_TTL_MS) return cached.keys;
  const response = await fetchFn(`${issuer}/.well-known/jwks.json`, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`JWKS fetch failed (${response.status})`);
  const body = (await response.json()) as { keys?: Jwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache.set(issuer, { keys, fetchedAt: Date.now() });
  return keys;
}

async function importVerifyKey(jwk: Jwk, alg: string): Promise<CryptoKey> {
  if (alg === "ES256") {
    return crypto.subtle.importKey(
      "jwk",
      jwk as JsonWebKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
  }
  if (alg === "RS256") {
    return crypto.subtle.importKey(
      "jwk",
      jwk as JsonWebKey,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
  }
  throw new Error(`Unsupported JWT alg: ${alg}`);
}

/**
 * Verify a Supabase Auth OAuth access token. Returns null for any invalid,
 * expired or non-OAuth token — callers respond 401 without leaking why.
 */
export async function verifyOAuthToken(
  token: string,
  options: VerifyOptions,
): Promise<VerifiedToken | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerSegment, payloadSegment, signatureSegment] = parts as [string, string, string];
    const header = decodeJsonSegment(headerSegment);
    const payload = decodeJsonSegment(payloadSegment);
    const alg = typeof header["alg"] === "string" ? header["alg"] : "";
    const kid = typeof header["kid"] === "string" ? header["kid"] : undefined;

    const keys = await fetchJwks(options.issuer, options.fetchFn ?? fetch);
    const jwk = keys.find((key) => (kid ? key.kid === kid : true));
    if (!jwk) return null;
    const key = await importVerifyKey(jwk, alg);
    const algorithm: AlgorithmIdentifier | EcdsaParams =
      alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5";
    const valid = await crypto.subtle.verify(
      algorithm,
      key,
      base64UrlDecode(signatureSegment) as BufferSource,
      new TextEncoder().encode(`${headerSegment}.${payloadSegment}`) as BufferSource,
    );
    if (!valid) return null;

    const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (payload["iss"] !== options.issuer) return null;
    const audience = options.audience ?? "authenticated";
    const aud = payload["aud"];
    const audiences = Array.isArray(aud) ? aud : [aud];
    if (!audiences.includes(audience)) return null;
    if (typeof payload["exp"] !== "number" || payload["exp"] <= now) return null;
    if (typeof payload["nbf"] === "number" && payload["nbf"] > now) return null;
    const userId = typeof payload["sub"] === "string" ? payload["sub"] : "";
    if (!userId) return null;
    const clientId =
      typeof payload["client_id"] === "string"
        ? payload["client_id"]
        : typeof payload["azp"] === "string"
          ? payload["azp"]
          : "";
    if ((options.requireOAuthClientClaim ?? true) && !clientId) return null;
    return { userId, clientId, token };
  } catch {
    return null;
  }
}
