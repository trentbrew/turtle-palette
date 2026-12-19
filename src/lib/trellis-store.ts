import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { localStoreFile } from "../paths"
import { toCoolorsUrl } from "./export"
import type { StyleGuideDoc } from "./types"

export interface HubTarget {
  url: string
  apiKey?: string
}

export type StorageSource = "trellis-hub" | "local"

export interface SaveResult {
  doc: StyleGuideDoc
  source: StorageSource
  hubError?: string
}

export interface ListResult {
  docs: StyleGuideDoc[]
  source: StorageSource
  hubConnected: boolean
}

export function resolveHub(env = process.env): HubTarget | null {
  if (env.TRELLIS_HUB_URL) return { url: env.TRELLIS_HUB_URL, apiKey: env.TRELLIS_HUB_API_KEY }
  const dataHome = env.XDG_DATA_HOME || join(homedir(), ".local", "share")
  const dir = env.TRELLIS_HUB_DIR || join(dataHome, "trellis", "hub")
  try {
    const cfg = JSON.parse(readFileSync(join(dir, ".trellis-db.json"), "utf8")) as {
      url?: string
      port?: number
      apiKey?: string
    }
    const url = cfg.url ?? (cfg.port ? `http://127.0.0.1:${cfg.port}` : null)
    return url ? { url, apiKey: cfg.apiKey } : null
  } catch {
    return null
  }
}

export function slugifyStyleGuideId(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return `styleguide:${slug || "untitled"}`
}

export function normalizeDocId(id: string): string {
  const clean = id.trim()
  if (!clean) return slugifyStyleGuideId("untitled")
  return clean.startsWith("styleguide:") ? clean : slugifyStyleGuideId(clean)
}

function hubHeaders(hub: HubTarget): Record<string, string> {
  const h: Record<string, string> = {
    accept: "application/json",
    "content-type": "application/json",
  }
  if (hub.apiKey) h.authorization = `Bearer ${hub.apiKey}`
  return h
}

function docToHubAttrs(doc: StyleGuideDoc): Record<string, unknown> {
  return {
    name: doc.name,
    direction: doc.direction,
    tags: doc.tags,
    harmony: doc.harmony,
    swatches: doc.swatches,
    typography: doc.typography,
    coolorsUrl: toCoolorsUrl(doc.swatches),
    updatedAt: doc.updatedAt,
    archived: false,
  }
}

/** Parse a hub attribute that may already be a value or a JSON-encoded string. */
function asJson<T>(value: unknown): T | undefined {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T
    } catch {
      return undefined
    }
  }
  return value as T | undefined
}

/**
 * One entity from `GET /entities`.
 *
 * The hub returns `{ data: [...], total, limit, offset }` and projects every
 * stored fact onto the entity root (`src/schema/entity-projection.ts` in
 * `trentbrew/trellis`), so attributes arrive flat. Hand-written fixtures and
 * nested payloads use `{ entities: [...] }` with an `attributes` object instead,
 * so both layouts are accepted.
 */
export interface HubEntity {
  id: string
  type?: string
  attributes?: Record<string, unknown>
  attrs?: Record<string, unknown>
  [key: string]: unknown
}

const ENTITY_META_KEYS = new Set(["id", "type", "attributes", "attrs", "createdAt", "updatedAt"])

export function hubEntityList(body: unknown): HubEntity[] {
  if (!body || typeof body !== "object") return []
  const rec = body as Record<string, unknown>
  const list = Array.isArray(rec.data) ? rec.data : Array.isArray(rec.entities) ? rec.entities : []
  return list.filter(
    (e): e is HubEntity => !!e && typeof e === "object" && typeof (e as HubEntity).id === "string",
  )
}

export function hubEntityAttrs(entity: HubEntity): Record<string, unknown> {
  const nested = (entity.attributes ?? entity.attrs ?? {}) as Record<string, unknown>
  const flat: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(entity)) {
    if (ENTITY_META_KEYS.has(key)) continue
    flat[key] = value
  }
  return { ...nested, ...flat }
}

function hubEntityToDoc(entity: HubEntity): StyleGuideDoc | null {
  const attrs = hubEntityAttrs(entity)
  if (attrs.archived === true) return null
  const swatches = asJson<unknown>(attrs.swatches)
  if (!Array.isArray(swatches)) return null
  const tags = asJson<unknown>(attrs.tags)
  const typography = asJson<Record<string, unknown>>(attrs.typography)
  return {
    id: entity.id,
    name: typeof attrs.name === "string" ? attrs.name : entity.id.replace(/^styleguide:/, ""),
    direction: typeof attrs.direction === "string" ? attrs.direction : "",
    tags: Array.isArray(tags) ? tags.filter((t): t is string => typeof t === "string") : [],
    harmony: typeof attrs.harmony === "string" ? (attrs.harmony as StyleGuideDoc["harmony"]) : "editorial",
    swatches: swatches as StyleGuideDoc["swatches"],
    typography:
      typography && typeof typography === "object"
        ? (typography as unknown as StyleGuideDoc["typography"])
        : {
            displayFont: "Instrument Serif, Georgia, serif",
            bodyFont: "Inter, system-ui, sans-serif",
            monoFont: "JetBrains Mono, ui-monospace, monospace",
          },
    updatedAt: typeof attrs.updatedAt === "string" ? attrs.updatedAt : new Date().toISOString(),
  }
}

export class StyleGuideStore {
  private readonly storePath: string
  private readonly hub: HubTarget | null
  private readonly fetchImpl: typeof fetch

  constructor(opts: { storePath?: string; hub?: HubTarget | null; fetchImpl?: typeof fetch } = {}) {
    this.storePath = opts.storePath ?? localStoreFile()
    this.hub = opts.hub === undefined ? resolveHub() : opts.hub
    this.fetchImpl = opts.fetchImpl ?? fetch
  }

  private readLocal(): Map<string, StyleGuideDoc> {
    if (!existsSync(this.storePath)) return new Map()
    try {
      const raw = JSON.parse(readFileSync(this.storePath, "utf8")) as StyleGuideDoc[]
      const map = new Map<string, StyleGuideDoc>()
      for (const doc of raw) {
        if (doc?.id && Array.isArray(doc.swatches)) map.set(doc.id, doc)
      }
      return map
    } catch {
      return new Map()
    }
  }

  private writeLocal(map: Map<string, StyleGuideDoc>): void {
    mkdirSync(dirname(this.storePath), { recursive: true })
    const sorted = [...map.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    writeFileSync(this.storePath, JSON.stringify(sorted, null, 2), "utf8")
  }

  async list(): Promise<ListResult> {
    const merged = this.readLocal()
    let hubConnected = false

    if (this.hub) {
      try {
        const url = new URL(`${this.hub.url.replace(/\/$/, "")}/entities`)
        url.searchParams.set("type", "StyleGuide")
        url.searchParams.set("limit", "100")
        const res = await this.fetchImpl(url.toString(), {
          headers: hubHeaders(this.hub),
          signal: AbortSignal.timeout(1500),
        })
        if (res.ok) {
          hubConnected = true
          const body = await res.json()
          for (const ent of hubEntityList(body)) {
            const doc = hubEntityToDoc(ent)
            if (doc) merged.set(doc.id, doc)
          }
          this.writeLocal(merged)
        }
      } catch {
        hubConnected = false
      }
    }

    const docs = [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return {
      docs,
      source: hubConnected ? "trellis-hub" : "local",
      hubConnected,
    }
  }

  async save(input: StyleGuideDoc): Promise<SaveResult> {
    const doc: StyleGuideDoc = {
      ...input,
      id: normalizeDocId(input.id || input.name),
      updatedAt: new Date().toISOString(),
    }

    const local = this.readLocal()
    local.set(doc.id, doc)
    this.writeLocal(local)

    if (!this.hub) return { doc, source: "local" }

    const base = this.hub.url.replace(/\/$/, "")
    const attrs = docToHubAttrs(doc)
    try {
      const put = await this.fetchImpl(`${base}/entities/${encodeURIComponent(doc.id)}`, {
        method: "PUT",
        headers: hubHeaders(this.hub),
        body: JSON.stringify(attrs),
        signal: AbortSignal.timeout(2000),
      })
      if (put.ok) return { doc, source: "trellis-hub" }

      if (put.status === 404) {
        const post = await this.fetchImpl(`${base}/entities`, {
          method: "POST",
          headers: hubHeaders(this.hub),
          body: JSON.stringify({ id: doc.id, type: "StyleGuide", attributes: attrs }),
          signal: AbortSignal.timeout(2000),
        })
        if (post.ok) return { doc, source: "trellis-hub" }
        return { doc, source: "local", hubError: `hub POST ${post.status}` }
      }
      return { doc, source: "local", hubError: `hub PUT ${put.status}` }
    } catch (err) {
      return {
        doc,
        source: "local",
        hubError: err instanceof Error ? err.message : "hub unreachable",
      }
    }
  }

  async remove(id: string): Promise<{ ok: boolean; source: StorageSource }> {
    const norm = normalizeDocId(id)
    const local = this.readLocal()
    local.delete(norm)
    this.writeLocal(local)

    if (!this.hub) return { ok: true, source: "local" }
    const base = this.hub.url.replace(/\/$/, "")
    try {
      const del = await this.fetchImpl(`${base}/entities/${encodeURIComponent(norm)}`, {
        method: "DELETE",
        headers: hubHeaders(this.hub),
        signal: AbortSignal.timeout(1500),
      })
      if (del.ok || del.status === 404) return { ok: true, source: "trellis-hub" }
      // Fallback: mark archived if hub disables DELETE
      const put = await this.fetchImpl(`${base}/entities/${encodeURIComponent(norm)}`, {
        method: "PUT",
        headers: hubHeaders(this.hub),
        body: JSON.stringify({ archived: true }),
        signal: AbortSignal.timeout(1500),
      })
      return { ok: true, source: put.ok ? "trellis-hub" : "local" }
    } catch {
      return { ok: true, source: "local" }
    }
  }
}
