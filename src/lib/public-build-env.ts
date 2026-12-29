/** Only public connection settings may cross the server/browser build boundary. */
export function publicBuildEnv(
  env: Record<string, string | undefined>,
  fallback?: { url: string; key: string },
) {
  const url = env["VITE_SUPABASE_URL"] || env["SUPABASE_URL"] || fallback?.url;
  const key =
    env["VITE_SUPABASE_PUBLISHABLE_KEY"] || env["SUPABASE_PUBLISHABLE_KEY"] || fallback?.key;
  if (!url || !key) {
    throw new Error("Missing public Cloud connection settings at build time.");
  }
  // Refuse private keys even if accidentally assigned to a public variable.
  let anonymousJwt = false;
  try {
    anonymousJwt =
      JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString())["role"] === "anon";
  } catch {
    // Publishable keys are opaque, not JWTs.
  }
  if (!key.startsWith("sb_publishable_") && !anonymousJwt) {
    throw new Error("Cloud browser configuration requires a publishable or anonymous key.");
  }
  return {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key),
  };
}
