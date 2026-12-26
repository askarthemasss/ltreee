/** Anonymous analytics admission is deliberately process-local and best-effort.
 * No IP/header identity is trusted; a shared budget bounds both reads and writes.
 */
export function createAnalyticsGuard({
  limit = 300,
  concurrent = 8,
  windowMs = 60_000,
  now = Date.now,
} = {}) {
  let start = now();
  let used = 0;
  let active = 0;
  const recent = new Map<string, { expires: number; pending: boolean }>();

  async function run(key: string | undefined, cost: number, work: () => Promise<Response>) {
    const current = now();
    if (current - start >= windowMs) {
      start = current;
      used = 0;
    }
    for (const [id, value] of recent) {
      if (!value.pending && value.expires <= current) recent.delete(id);
    }
    if (key) {
      const prior = recent.get(key);
      if (prior?.pending) return retry(429);
      if (prior) return new Response(null, { status: 204 });
    }
    if (!Number.isInteger(cost) || cost < 1 || used + cost > limit || active >= concurrent)
      return retry(429);
    used += cost;
    active++;
    if (key) recent.set(key, { expires: current + windowMs, pending: true });
    try {
      const response = await work();
      if (key) {
        if (response.ok) recent.set(key, { expires: now() + windowMs, pending: false });
        else recent.delete(key);
      }
      return response;
    } catch {
      if (key) recent.delete(key);
      return retry(503);
    } finally {
      active--;
    }
  }
  return { run };
}

export const analyticsGuard = createAnalyticsGuard();

export function retry(status: 429 | 503) {
  return new Response(status === 429 ? "Too many events" : "Analytics temporarily unavailable", {
    status,
    headers: { "Retry-After": status === 429 ? "60" : "5" },
  });
}

export function eventKey(request: Request, scope: string) {
  const id = request.headers.get("x-ltreee-event-id");
  return id && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    ? scope + ":" + id.toLowerCase()
    : undefined;
}

/** Only the known nonce index conflict is a successful no-op. */
export function insertResult(
  error: { code?: string; message?: string } | null,
  replayIndex?: string,
) {
  if (!error) return new Response("ok");
  if (replayIndex && error.code === "23505" && error.message?.includes('"' + replayIndex + '"'))
    return new Response(null, { status: 204 });
  return retry(503);
}

/** Stream a bounded JSON body; no reliance on client-supplied Content-Length. */
export async function readAnalyticsJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 16_384) {
        void reader.cancel().catch(() => {});
        throw new Error("Body too large");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}
