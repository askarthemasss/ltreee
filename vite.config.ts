import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Lovable's TanStack wrapper supplies the framework, React, Tailwind, Nitro and
// publish-output plugins. In Lovable builds it writes dist/client and
// dist/server; outside Lovable, Nitro can still select the self-hosting preset.
export default defineConfig({
  tanstackStart: {
    // Use src/server.ts as the SSR entry (the error-handling wrapper).
    server: { entry: "server" },
  },
});
