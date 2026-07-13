import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";

// Static-first: pages are prerendered, the only runtime surface is the
// BMKG weather proxy (an on-demand serverless route). See functions in src/pages/api.
export default defineConfig({
  output: "static",
  adapter: vercel(),
  integrations: [react()],
  build: {
    inlineStylesheets: "auto",
  },
  vite: {
    build: {
      // MapLibre is large; keep it in its own chunk so the shell paints fast.
      chunkSizeWarningLimit: 900,
    },
  },
});
