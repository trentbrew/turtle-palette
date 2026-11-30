import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { StyleGuideStore } from "./lib/trellis-store"
import type { StyleGuideDoc } from "./lib/types"
import { API_VERSION, DEFAULT_PORT, distDir, packageRoot, serverPidFile, stateDir } from "./paths"

const port = Number(process.env.TURTLE_PALETTE_PORT ?? DEFAULT_PORT)

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
}

function contentType(path: string): string {
  const ext = path.slice(path.lastIndexOf("."))
  return MIME[ext] ?? "application/octet-stream"
}

async function serveStatic(distRoot: string, pathname: string): Promise<Response | null> {
  const safe = pathname === "/" ? "/index.html" : pathname
  if (safe.includes("..")) return new Response("bad path", { status: 400 })
  const filePath = join(distRoot, safe)
  if (!existsSync(filePath)) return null
  return new Response(Bun.file(filePath), {
    headers: { "content-type": contentType(safe) },
  })
}

export interface ServerDeps {
  store?: StyleGuideStore
  distRoot?: string
  port?: number
}

export function createRequestHandler(deps: ServerDeps = {}) {
  const store = deps.store ?? new StyleGuideStore()
  const distRoot = deps.distRoot ?? distDir()
  const serverPort = deps.port ?? port

  return async function handleRequest(req: Request): Promise<Response> {
    const url = new URL(req.url)

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        port: serverPort,
        version: API_VERSION,
        root: packageRoot(),
      })
    }

    if (url.pathname === "/api/styleguides" && req.method === "GET") {
      const result = await store.list()
      return Response.json({ ok: true, ...result }, { headers: { "cache-control": "no-store" } })
    }

    if (url.pathname.startsWith("/api/styleguides/") && req.method === "PUT") {
      const id = decodeURIComponent(url.pathname.slice("/api/styleguides/".length))
      let body: StyleGuideDoc
      try {
        body = (await req.json()) as StyleGuideDoc
      } catch {
        return Response.json({ ok: false, error: "invalid json" }, { status: 400 })
      }
      if (!body || !Array.isArray(body.swatches) || body.swatches.length === 0) {
        return Response.json({ ok: false, error: "swatches array required" }, { status: 400 })
      }
      const saved = await store.save({ ...body, id })
      return Response.json({ ok: true, ...saved })
    }

    if (url.pathname.startsWith("/api/styleguides/") && req.method === "DELETE") {
      const id = decodeURIComponent(url.pathname.slice("/api/styleguides/".length))
      const deleted = await store.remove(id)
      return Response.json(deleted)
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("method not allowed", { status: 405 })
    }

    const staticRes = await serveStatic(distRoot, url.pathname)
    if (staticRes) return staticRes

    // SPA fallback for direct URL paths (e.g. /264653-2a9d8f-e9c46a)
    if (!url.pathname.includes(".")) {
      const indexRes = await serveStatic(distRoot, "/index.html")
      if (indexRes) return indexRes
    }

    return new Response("not found", { status: 404 })
  }
}

if (import.meta.main) {
  await mkdir(stateDir(), { recursive: true })
  await writeFile(serverPidFile(), String(process.pid), "utf8")

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch: createRequestHandler(),
  })

  console.log(`turtle-palette server on http://127.0.0.1:${server.port}`)

  const shutdown = () => {
    server.stop()
    process.exit(0)
  }

  process.on("SIGINT", shutdown)
  process.on("SIGTERM", shutdown)
}
