import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type ConfigEnv } from "vite";
import { publicBuildEnv } from "./src/lib/public-build-env.ts";

// Lovable's TanStack wrapper supplies the framework, React, Tailwind, Nitro and
// publish-output plugins. In Lovable builds it writes dist/client and
// dist/server; outside Lovable, Nitro can still select the self-hosting preset.
export default (env: ConfigEnv) =>
  defineConfig({
    vite: {
      define: publicBuildEnv(
        { ...process.env, ...loadEnv(env.mode, process.cwd(), "VITE_") },
        {
          // Public, verified connection identity for this existing Cloud project.
          // Hosted preview wrappers may supply environment defines only after
          // evaluating this config. These are not private credentials.
          url: "https://geibtaxoyqixcjczpsyr.supabase.co",
          key: "sb_publishable_408df-X65JcYURHjkdLKFg_56R4VjZu",
        },
      ),
    },
    tanstackStart: {
      // Preserve the app's SSR error-handling entry.
      server: { entry: "server" },
    },
  })(env);
