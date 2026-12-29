import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type ConfigEnv } from "vite";
import { publicBuildEnv } from "./src/lib/public-build-env";

// Lovable's TanStack wrapper supplies the framework, React, Tailwind, Nitro and
// publish-output plugins. In Lovable builds it writes dist/client and
// dist/server; outside Lovable, Nitro can still select the self-hosting preset.
export default (env: ConfigEnv) =>
  defineConfig({
    vite: {
      define: publicBuildEnv({ ...process.env, ...loadEnv(env.mode, process.cwd(), "VITE_") }),
    },
    tanstackStart: {
      // Preserve the app's SSR error-handling entry.
      server: { entry: "server" },
    },
  })(env);
