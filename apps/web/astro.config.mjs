import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

// Dev-only: run the standalone Vercel Edge function (api/weather.ts) inside the
// Astro dev server so /api/weather returns live data locally, using the exact
// same handler that ships to production. No SSR adapter, no logic duplication.
function bmkgDevProxy() {
  return {
    name: "bmkg-dev-proxy",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/weather", async (req, res) => {
        try {
          // ssrLoadModule transpiles the TypeScript function and its imports.
          const mod = await server.ssrLoadModule("/api/weather.ts");
          const request = new Request(`http://localhost${req.originalUrl}`);
          const response = await mod.default(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  };
}

// Fully static. The one runtime surface — the BMKG weather proxy — lives as a
// standalone Vercel Edge function in apps/web/api/, so no SSR adapter is needed.
export default defineConfig({
  // Update to the production domain after deploying; used for canonical + OG URLs.
  site: "https://banjirpedia.vercel.app",
  output: "static",
  integrations: [react(), sitemap()],
  build: {
    inlineStylesheets: "auto",
  },
  vite: {
    plugins: [bmkgDevProxy()],
    build: {
      // MapLibre is large; keep it in its own chunk so the shell paints fast.
      chunkSizeWarningLimit: 900,
    },
  },
});
