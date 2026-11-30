import { describe, expect, test } from "bun:test"
import { createStarterSwatches } from "../src/lib/color"
import {
  encodePaletteHash,
  exportColorsToml,
  exportCssVariables,
  exportStyleGuideJson,
  exportTailwindV4,
  parsePaletteInput,
  toCoolorsUrl,
} from "../src/lib/export"
import type { StyleGuideDoc } from "../src/lib/types"

const sampleDoc: StyleGuideDoc = {
  id: "styleguide:meridian",
  name: "Meridian Press",
  direction: "Calm editorial warmth",
  tags: ["editorial"],
  harmony: "editorial",
  swatches: createStarterSwatches(),
  typography: {
    displayFont: "Instrument Serif, Georgia, serif",
    bodyFont: "Inter, system-ui, sans-serif",
    monoFont: "JetBrains Mono, ui-monospace, monospace",
  },
  updatedAt: "2026-11-30T00:00:00.000Z",
}

describe("URL encoding and parsing", () => {
  test("parses full coolors.co URLs and bare dash lists", () => {
    const parsed = parsePaletteInput("https://coolors.co/264653-2a9d8f-e9c46a-f4a261-e76f51")
    expect(parsed.map((s) => s.hex)).toEqual([
      "#264653",
      "#2A9D8F",
      "#E9C46A",
      "#F4A261",
      "#E76F51",
    ])
    expect(encodePaletteHash(parsed)).toBe("264653-2a9d8f-e9c46a-f4a261-e76f51")
    expect(toCoolorsUrl(parsed)).toBe("https://coolors.co/264653-2a9d8f-e9c46a-f4a261-e76f51")
  })

  test("parses comma/space separated hex values", () => {
    const parsed = parsePaletteInput("#111, #fff, 0f62fe")
    expect(parsed.map((s) => s.hex)).toEqual(["#111111", "#FFFFFF", "#0F62FE"])
  })
})

describe("code and Trellis exporters", () => {
  test("exports CSS variables, Tailwind v4, colors.toml, and Trellis StyleGuide JSON", () => {
    expect(exportCssVariables(sampleDoc, false)).toContain("--color-primary: #2A9D8F;")
    expect(exportCssVariables(sampleDoc, true)).toContain("oklch(")
    expect(exportTailwindV4(sampleDoc)).toContain("@theme {")
    expect(exportColorsToml(sampleDoc)).toContain('primary = "#2A9D8F"')

    const json = JSON.parse(exportStyleGuideJson(sampleDoc))
    expect(json.type).toBe("StyleGuide")
    expect(json.attributes.tokens).toHaveLength(5)
    expect(json.attributes.coolorsUrl).toContain("https://coolors.co/")
  })
})
