// Pure admission orchestration. The server function supplies authenticated context and server-only RPC dependencies.
export type SeoSuggestion = { title: string; description: string };
export type SeoResult = { ok: true; suggestion: SeoSuggestion } | { ok: false; error: string };
export type SeoLimits = { userLimit: number; globalLimit: number; globalConcurrent: number };
export type SeoAdmission =
  { status: "reserved"; id: string } | { status: "user_limit" | "global_limit" | "busy" };
type Env = Readonly<Record<string, string | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readSeoLimits(env: Env): SeoLimits | null {
  function bounded(key: string, fallback: number, max: number) {
    const raw = env[key];
    if (raw === undefined || raw === "") return fallback;
    if (!/^[1-9][0-9]*$/.test(raw)) return NaN;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value <= max ? value : NaN;
  }
  const userLimit = bounded("SEO_DAILY_USER_LIMIT", 5, 20);
  const globalLimit = bounded("SEO_DAILY_GLOBAL_LIMIT", 50, 200);
  const globalConcurrent = bounded("SEO_GLOBAL_CONCURRENCY", 2, 4);
  return [userLimit, globalLimit, globalConcurrent].every(Number.isFinite)
    ? { userLimit, globalLimit, globalConcurrent }
    : null;
}

export function parseSeoAdmission(data: unknown): SeoAdmission | null {
  if (!data || typeof data !== "object" || !("status" in data)) return null;
  if (
    data.status === "reserved" &&
    "id" in data &&
    typeof data.id === "string" &&
    UUID.test(data.id)
  )
    return { status: "reserved", id: data.id };
  if (data.status === "user_limit" || data.status === "global_limit" || data.status === "busy")
    return { status: data.status };
  return null;
}

function clamp(value: string, max: number) {
  const t = value.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max - 1).trimEnd() + "…";
}

export async function runSeoGeneration(
  context: { userId: string; claims: { role?: string; is_anonymous?: boolean } },
  prompt: string,
  env: Env,
  deps: {
    reserve: (userId: string, limits: SeoLimits) => Promise<unknown>;
    finish: (id: string, userId: string) => Promise<void>;
    generate: (prompt: string) => Promise<string>;
    log: (event: string) => void;
  },
): Promise<SeoResult> {
  const fail = (error: string): SeoResult => ({ ok: false, error });
  if (
    !UUID.test(context.userId) ||
    context.claims.role !== "authenticated" ||
    context.claims.is_anonymous === true
  )
    return fail("Sign in to a registered account before generating SEO suggestions.");
  const limits = readSeoLimits(env);
  if (!limits || !env["OPENAI_API_KEY"]) {
    deps.log("configuration_unavailable");
    return fail("AI generation is unavailable. Please try again later.");
  }
  let admission: SeoAdmission | null;
  try {
    admission = parseSeoAdmission(await deps.reserve(context.userId, limits));
  } catch {
    admission = null;
  }
  if (!admission) {
    deps.log("admission_unavailable");
    return fail("AI generation is temporarily unavailable. Please try again later.");
  }
  if (admission.status !== "reserved") {
    if (admission.status === "user_limit")
      return fail("Your daily AI limit is reached. Try again after midnight UTC.");
    if (admission.status === "global_limit")
      return fail("Daily AI capacity is reached. Try again after midnight UTC.");
    return fail("AI generation is busy. Please wait up to 90 seconds and try again.");
  }
  // Only a successfully settled provider call releases the lease. Ambiguous failures leave it to expire.
  let text: string;
  try {
    text = await deps.generate(prompt);
  } catch (err) {
    const status =
      err && typeof err === "object" && "statusCode" in err ? err.statusCode : undefined;
    const event =
      status === 429
        ? "provider_rate_limit"
        : status === 402
          ? "provider_quota"
          : status === 401 || status === 403
            ? "provider_auth"
            : "provider_failure";
    deps.log(event);
    if (status === 429)
      return fail("AI provider is busy. Please wait up to 90 seconds and try again.");
    return fail("AI generation is temporarily unavailable. Please try again later.");
  }
  try {
    await deps.finish(admission.id, context.userId);
  } catch {
    deps.log("finalization_unavailable");
  }
  try {
    const match = text.match(/\{[\s\S]*\}/);
    const parsed: unknown = match ? JSON.parse(match[0]) : null;
    if (
      parsed &&
      typeof parsed === "object" &&
      "title" in parsed &&
      "description" in parsed &&
      typeof parsed.title === "string" &&
      typeof parsed.description === "string"
    ) {
      const title = clamp(parsed.title, 70);
      const description = clamp(parsed.description, 165);
      if (title && description) return { ok: true, suggestion: { title, description } };
    }
  } catch {
    // Do not log malformed/untrusted provider content.
  }
  deps.log("unexpected_output");
  return fail("The AI returned an unexpected answer. Try again.");
}
