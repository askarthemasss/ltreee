import { createHmac, randomUUID, timingSafeEqual } from "crypto";

const MAX_AGE_MS = 30 * 60 * 1000;

export type ArenaEventToken = { profileId: string; nonce: string };

function sign(payload: string) {
  const secret = process.env["EMBED_TRACK_SECRET"];
  if (!secret) throw new Error("Public analytics tracking is not configured.");
  return createHmac("sha256", secret).update(`arena-event:${payload}`).digest("base64url");
}

/** Issues a short-lived signed token tied to one Arena render of one profile. */
export function issueArenaEventToken(profileId: string) {
  const payload = `${profileId}.${Date.now()}.${randomUUID()}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the profile and one-render nonce when the token is authentic and fresh. */
export function verifyArenaEventToken(token: unknown): ArenaEventToken | null {
  if (typeof token !== "string" || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [profileId, issued, nonce, sig] = parts as [string, string, string, string];
  if (!profileId || !nonce) return null;
  const payload = `${profileId}.${issued}.${nonce}`;
  let expected: string;
  try {
    expected = sign(payload);
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const age = Date.now() - Number(issued);
  if (!Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) return null;
  return { profileId, nonce };
}
