import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createStarterSwatches } from "../src/lib/color"
import { StyleGuideStore } from "../src/lib/trellis-store"
import type { StyleGuideDoc } from "../src/lib/types"
import { createRequestHandler } from "../src/server"

const tempDirs: string[] = []

function makeTempStorePath(): string {
  const dir = mkdtempSync(join(tmpdir(), "turtle-palette-test-"))
  tempDirs.push(dir)
  return join(dir, "styleguides.json")
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

/** `GET /entities` as the hub answers it: a `data` page with facts projected flat. */
function hubListResponse(
  matching: Array<{ id: string; type: string; attributes: Record<string, unknown> }>,
) {
  return Response.json({
    data: matching.map((e) => ({ id: e.id, type: e.type, ...e.attributes })),
    total: matching.length,
    limit: 100,
    offset: 0,
  })
}

function makeDoc(id = "styleguide:test-brand"): StyleGuideDoc {
  return {
    id,
    name: "Test Brand",
    direction: "Crisp architectural contrast",
    tags: ["brand", "minimal"],
    harmony: "editorial",
    swatches: createStarterSwatches(),
    typography: {
      displayFont: "Instrument Serif, Georgia, serif",
      bodyFont: "Inter, system-ui, sans-serif",
      monoFont: "JetBrains Mono, ui-monospace, monospace",
    },
    updatedAt: "2026-11-30T00:00:00.000Z",
  }
}

describe("StyleGuideStore and HTTP server", () => {
  test("saves, lists, and deletes locally when hub is absent", async () => {
    const store = new StyleGuideStore({ storePath: makeTempStorePath(), hub: null })
    const saved = await store.save(makeDoc())
    expect(saved.source).toBe("local")

    const listed = await store.list()
    expect(listed.hubConnected).toBe(false)
    expect(listed.docs).toHaveLength(1)
    expect(listed.docs[0]!.id).toBe("styleguide:test-brand")

    await store.remove("styleguide:test-brand")
    expect((await store.list()).docs).toHaveLength(0)
  })

  test("syncs StyleGuide entities to Trellis Hub REST endpoints when available", async () => {
    const entities = new Map<string, { id: string; type: string; attributes: Record<string, unknown> }>()
    const fakeFetch = (async (input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      const method = init?.method ?? "GET"
      if (url.pathname === "/entities" && method === "GET") {
        return hubListResponse([...entities.values()])
      }
      if (url.pathname.startsWith("/entities/") && method === "PUT") {
        const id = decodeURIComponent(url.pathname.slice("/entities/".length))
        const existing = entities.get(id)
        if (!existing) return new Response("not found", { status: 404 })
        existing.attributes = { ...existing.attributes, ...JSON.parse(String(init?.body ?? "{}")) }
        return Response.json(existing)
      }
      if (url.pathname === "/entities" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          id: string
          type: string
          attributes: Record<string, unknown>
        }
        entities.set(body.id, body)
        return Response.json(body, { status: 201 })
      }
      if (url.pathname.startsWith("/entities/") && method === "DELETE") {
        const id = decodeURIComponent(url.pathname.slice("/entities/".length))
        entities.delete(id)
        return Response.json({ ok: true })
      }
      return new Response("not found", { status: 404 })
    }) as typeof fetch

    const store = new StyleGuideStore({
      storePath: makeTempStorePath(),
      hub: { url: "http://127.0.0.1:4310" },
      fetchImpl: fakeFetch,
    })

    const saved = await store.save(makeDoc("styleguide:studio-x"))
    expect(saved.source).toBe("trellis-hub")
    expect(entities.get("styleguide:studio-x")?.type).toBe("StyleGuide")

    const handler = createRequestHandler({ store })
    const res = await handler(new Request("http://127.0.0.1:19556/api/styleguides"))
    const body = (await res.json()) as { ok: boolean; hubConnected: boolean; docs: StyleGuideDoc[] }
    expect(body.ok).toBe(true)
    expect(body.hubConnected).toBe(true)
    expect(body.docs.map((d) => d.id)).toContain("styleguide:studio-x")
  })

  test("lists a guide that exists only on the hub (data page, flat attributes)", async () => {
    const doc = makeDoc("styleguide:hub-only")
    const { id, ...attrs } = doc
    const fakeFetch = (async (input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      if (url.pathname === "/entities" && (init?.method ?? "GET") === "GET") {
        return hubListResponse([{ id, type: "StyleGuide", attributes: attrs }])
      }
      return new Response("not found", { status: 404 })
    }) as typeof fetch

    const store = new StyleGuideStore({
      storePath: makeTempStorePath(),
      hub: { url: "http://127.0.0.1:4310" },
      fetchImpl: fakeFetch,
    })

    const listed = await store.list()
    expect(listed.hubConnected).toBe(true)
    expect(listed.docs.map((d) => d.id)).toEqual(["styleguide:hub-only"])
    expect(listed.docs[0]!.swatches.length).toBeGreaterThan(0)
  })
})
