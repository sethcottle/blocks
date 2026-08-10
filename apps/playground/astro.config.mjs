// @ts-check
import { defineConfig } from "astro/config";

/*
  Static output and no integrations, deliberately.

  The playground exists to verify the kit's core claim — that the served HTML
  of every component is a complete, correct document before any script runs
  (conventions §1) — and a plain static build is the honest test bench for
  that: what `astro build` writes to dist/ is exactly the document a reader
  with a blocked bundle receives. No client framework, no MDX integration, no
  ClientRouter; anything an integration papered over here would be a gap a
  consumer's plainest possible site falls into.
*/
export default defineConfig({
  output: "static",
  server: {
    // Respect an externally assigned port (dev harnesses set PORT); Astro
    // itself only reads --port or this config field, not the env var.
    port: process.env.PORT ? Number(process.env.PORT) : 4321,
  },
});
