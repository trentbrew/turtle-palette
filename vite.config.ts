import { defineConfig } from "vite"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { resolve } from "node:path"

// The dev server proxies /api to the Bun API server. That server must NOT be the
// dev server's own port: pointing the proxy at 19556 made every /api request
// connect to Vite itself and fail with ECONNREFUSED/500, so saving silently only
// worked after `bun run build && bun run server`. Run `bun run dev:api` alongside
// `bun run dev`, or point this elsewhere with TURTLE_PALETTE_API_URL.
const apiTarget = process.env.TURTLE_PALETTE_API_URL ?? "http://127.0.0.1:19559"

export default defineConfig({
  plugins: [svelte()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, "index.html"),
    },
  },
  server: {
    port: 19556,
    strictPort: true,
    proxy: {
      "/api": apiTarget,
      "/health": apiTarget,
    },
  },
})
