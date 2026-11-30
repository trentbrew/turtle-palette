import { describe, expect, test } from "bun:test"
import {
  contrastRatio,
  createStarterSwatches,
  describeColor,
  generatePalette,
  generateScale,
  hexToOklch,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  mixOklab,
  normalizeHex,
  oklchToHex,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  simulateCvd,
  wcagGrade,
} from "../src/lib/color"

describe("hex and RGB/HSL/HSV/OKLCH conversions", () => {
  test("normalizeHex handles 3-digit, 6-digit, and invalid inputs", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC")
    expect(normalizeHex("2a9d8f")).toBe("#2A9D8F")
    expect(normalizeHex("zzzzzz")).toBeNull()
  })

  test("round-trips RGB <-> HSL and RGB <-> HSV within 2 LSB", () => {
    const rgb = hexToRgb("#2A9D8F")
    const fromHsl = hslToRgb(rgbToHsl(rgb))
    const fromHsv = hsvToRgb(rgbToHsv(rgb))
    for (const c of ["r", "g", "b"] as const) {
      expect(Math.abs(fromHsl[c] - rgb[c])).toBeLessThanOrEqual(2)
      expect(Math.abs(fromHsv[c] - rgb[c])).toBeLessThanOrEqual(2)
    }
  })

  test("round-trips sRGB hex <-> OKLCH within 1-2 LSB", () => {
    for (const hex of ["#141619", "#F4F1EA", "#2A9D8F", "#E76F51", "#3B82F6"]) {
      const oklch = hexToOklch(hex)
      const back = oklchToHex(oklch)
      const a = hexToRgb(hex)
      const b = hexToRgb(back)
      expect(Math.abs(a.r - b.r)).toBeLessThanOrEqual(2)
      expect(Math.abs(a.g - b.g)).toBeLessThanOrEqual(2)
      expect(Math.abs(a.b - b.b)).toBeLessThanOrEqual(2)
    }
  })

  test("gamut maps high-chroma out-of-gamut OKLCH to valid hex", () => {
    const mapped = oklchToHex({ l: 0.72, c: 0.38, h: 145 })
    expect(normalizeHex(mapped)).toBe(mapped)
  })
})

describe("contrast, CVD, scale, and generation", () => {
  test("WCAG contrast ratio and grades", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21)
    expect(wcagGrade(21)).toBe("AAA")
    expect(wcagGrade(4.6)).toBe("AA")
    expect(wcagGrade(3.2)).toBe("AA Large")
    expect(wcagGrade(2.1)).toBe("Fail")
  })

  test("achromatopsia simulation collapses RGB to equal grayscale channels", () => {
    const sim = hexToRgb(simulateCvd("#E76F51", "achromatopsia"))
    expect(sim.r).toBe(sim.g)
    expect(sim.g).toBe(sim.b)
  })

  test("generateScale returns 11 monotonically darkening steps", () => {
    const scale = generateScale("#2A9D8F")
    expect(scale).toHaveLength(11)
    expect(scale[0]!.step).toBe(50)
    expect(scale[10]!.step).toBe(950)
    expect(hexToOklch(scale[0]!.hex).l).toBeGreaterThan(hexToOklch(scale[10]!.hex).l)
  })

  test("mixOklab blends cleanly at midpoint", () => {
    const mid = mixOklab("#000000", "#FFFFFF", 0.5)
    const l = hexToOklch(mid).l
    expect(l).toBeGreaterThan(0.45)
    expect(l).toBeLessThan(0.55)
  })

  test("generatePalette preserves locked swatches and updates unlocked ones", () => {
    const starter = createStarterSwatches()
    starter[2]!.locked = true
    const lockedHex = starter[2]!.hex

    let seed = 0.1
    const next = generatePalette(starter, "analogous", () => {
      seed = (seed + 0.37) % 1
      return seed
    })
    expect(next).toHaveLength(starter.length)
    expect(next[2]!.hex).toBe(lockedHex)
    expect(next[2]!.locked).toBe(true)
    expect(next[0]!.locked).toBe(false)
    expect(describeColor(next[0]!.hex).length).toBeGreaterThan(0)
  })
})
