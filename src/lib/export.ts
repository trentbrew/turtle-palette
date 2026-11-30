import { describeColor, formatOklchCss, hexToOklch, hexToRgb, newSwatchId, normalizeHex } from "./color"
import type { StyleGuideDoc, Swatch, SwatchRole } from "./types"

function slugifyToken(raw: string, fallback: string): string {
  const slug = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || fallback
}

function tokenNamesForSwatches(swatches: Swatch[]): string[] {
  const used = new Map<string, number>()
  return swatches.map((s, idx) => {
    const base =
      s.role !== "custom"
        ? s.role
        : slugifyToken(s.name, `color-${idx + 1}`)
    const count = (used.get(base) ?? 0) + 1
    used.set(base, count)
    return count === 1 ? base : `${base}-${count}`
  })
}

/** Encode swatches into Coolors-style dash-separated hex hash (`#141619-F4F1EA-...`). */
export function encodePaletteHash(swatches: Swatch[]): string {
  return swatches.map((s) => s.hex.replace(/^#/, "").toLowerCase()).join("-")
}

/** Build a shareable Coolors.co-compatible URL for the palette. */
export function toCoolorsUrl(swatches: Swatch[]): string {
  return `https://coolors.co/${encodePaletteHash(swatches)}`
}

/**
 * Parse a Coolors URL (`https://coolors.co/264653-2a9d8f-...`), hash string,
 * or whitespace/comma/dash-separated hex list into swatches.
 */
export function parsePaletteInput(input: string): Swatch[] {
  let raw = input.trim()
  if (!raw) return []

  // Extract path/hash if a full URL is pasted
  try {
    if (/^https?:\/\//i.test(raw)) {
      const url = new URL(raw)
      raw = url.hash.replace(/^#/, "") || url.pathname.replace(/^\/+/, "")
      // Handle /palette/<hex>-<hex> style URLs as well
      raw = raw.replace(/^palette\//i, "")
    }
  } catch {
    // Fall back to direct token parsing
  }

  const tokens = raw
    .replace(/^#/, "")
    .split(/[\s,;|/-]+/)
    .map((t) => normalizeHex(t))
    .filter((h): h is string => h !== null)
    .slice(0, 10)

  const defaultRoles: SwatchRole[] = ["background", "foreground", "primary", "accent", "surface", "secondary", "muted"]
  return tokens.map((hex, i) => ({
    id: newSwatchId(),
    hex,
    name: describeColor(hex),
    role: defaultRoles[i] ?? "custom",
    locked: false,
  }))
}

export function exportCssVariables(doc: StyleGuideDoc, useOklch = false): string {
  const names = tokenNamesForSwatches(doc.swatches)
  const lines = [
    `/* ${doc.name} — Art Direction Tokens */`,
    `:root {`,
    ...doc.swatches.map((s, i) => {
      const val = useOklch ? formatOklchCss(s.hex) : s.hex
      return `  --color-${names[i]}: ${val}; /* ${s.name} (${s.hex}) */`
    }),
    `  --font-display: ${doc.typography.displayFont};`,
    `  --font-sans: ${doc.typography.bodyFont};`,
    `  --font-mono: ${doc.typography.monoFont};`,
    `}`,
  ]
  return lines.join("\n")
}

export function exportTailwindV4(doc: StyleGuideDoc): string {
  const names = tokenNamesForSwatches(doc.swatches)
  return [
    `/* ${doc.name} — Tailwind v4 @theme */`,
    `@theme {`,
    ...doc.swatches.map((s, i) => `  --color-${names[i]}: ${formatOklchCss(s.hex)}; /* ${s.hex} */`),
    `  --font-display: ${doc.typography.displayFont};`,
    `  --font-sans: ${doc.typography.bodyFont};`,
    `  --font-mono: ${doc.typography.monoFont};`,
    `}`,
  ].join("\n")
}

export function exportColorsToml(doc: StyleGuideDoc): string {
  const names = tokenNamesForSwatches(doc.swatches)
  const lines = [
    `# ${doc.name}`,
    ...(doc.direction ? [`# ${doc.direction.replace(/\n/g, " ")}`] : []),
    ``,
    ...doc.swatches.map((s, i) => `${names[i].replace(/-/g, "_")} = "${s.hex}" # ${s.name}`),
  ]
  return lines.join("\n")
}

export function exportStyleGuideJson(doc: StyleGuideDoc): string {
  const names = tokenNamesForSwatches(doc.swatches)
  const payload = {
    id: doc.id,
    type: "StyleGuide",
    attributes: {
      name: doc.name,
      direction: doc.direction,
      tags: doc.tags,
      harmony: doc.harmony,
      typography: doc.typography,
      coolorsUrl: toCoolorsUrl(doc.swatches),
      tokens: doc.swatches.map((s, i) => ({
        token: names[i],
        role: s.role,
        name: s.name,
        hex: s.hex,
        rgb: hexToRgb(s.hex),
        oklch: hexToOklch(s.hex),
      })),
      updatedAt: doc.updatedAt,
    },
  }
  return JSON.stringify(payload, null, 2)
}
