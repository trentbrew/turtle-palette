import type { CvdMode, HarmonyMode, HSL, HSV, OKLCH, RGB, ScaleStep, Swatch, SwatchRole } from "./types"

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function wrapHue(h: number): number {
  const m = h % 360
  return m < 0 ? m + 360 : m
}

/** Normalize `#rgb`, `rgb`, `#rrggbb`, or `rrggbb` into uppercase `#RRGGBB`, or null if invalid. */
export function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, "")
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const expanded = clean
      .split("")
      .map((ch) => ch + ch)
      .join("")
    return `#${expanded.toUpperCase()}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`
  }
  return null
}

export function hexToRgb(hex: string): RGB {
  const norm = normalizeHex(hex) ?? "#000000"
  const n = parseInt(norm.slice(1), 16)
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  }
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toByte = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase()
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`
}

function srgbToLinear(c255: number): number {
  const c = clamp(c255 / 255, 0, 1)
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(c: number): number {
  const clamped = clamp(c, 0, 1)
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
  return Math.round(clamp(v * 255, 0, 255))
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l: Math.round(l * 100) }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  h *= 60
  return {
    h: Math.round(wrapHue(h)),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = wrapHue(h) / 360
  const sn = clamp(s, 0, 100) / 100
  const ln = clamp(l, 0, 100) / 100
  if (sn === 0) {
    const v = Math.round(ln * 255)
    return { r: v, g: v, b: v }
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn
  const p = 2 * ln - q
  const hue2rgb = (t: number) => {
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }
  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  }
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  const s = max === 0 ? 0 : d / max
  let h = 0
  if (d !== 0) {
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }
  return {
    h: Math.round(wrapHue(h)),
    s: Math.round(s * 100),
    v: Math.round(max * 100),
  }
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const hn = wrapHue(h)
  const sn = clamp(s, 0, 100) / 100
  const vn = clamp(v, 0, 100) / 100
  const c = vn * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = vn - c
  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (hn < 60) [r1, g1, b1] = [c, x, 0]
  else if (hn < 120) [r1, g1, b1] = [x, c, 0]
  else if (hn < 180) [r1, g1, b1] = [0, c, x]
  else if (hn < 240) [r1, g1, b1] = [0, x, c]
  else if (hn < 300) [r1, g1, b1] = [x, 0, c]
  else [r1, g1, b1] = [c, 0, x]
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  }
}

// --- OKLab / OKLCH (Björn Ottosson) ---

function rgbToOklab({ r, g, b }: RGB): { L: number; a: number; b: number } {
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)

  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

function oklabToLinearSrgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

function inLinearSrgbGamut([r, g, b]: [number, number, number], eps = 1e-4): boolean {
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps
}

export function hexToOklch(hex: string): OKLCH {
  const { L, a, b } = rgbToOklab(hexToRgb(hex))
  const c = Math.sqrt(a * a + b * b)
  const h = c < 1e-5 ? 0 : wrapHue((Math.atan2(b, a) * 180) / Math.PI)
  return {
    l: Number(clamp(L, 0, 1).toFixed(4)),
    c: Number(clamp(c, 0, 0.4).toFixed(4)),
    h: Number(h.toFixed(1)),
  }
}

/** Convert OKLCH into sRGB hex, preserving lightness and hue via chroma gamut mapping. */
export function oklchToHex({ l, c, h }: OKLCH): string {
  const L = clamp(l, 0, 1)
  const C = clamp(c, 0, 0.4)
  const rad = (wrapHue(h) * Math.PI) / 180
  const cosH = Math.cos(rad)
  const sinH = Math.sin(rad)

  if (L <= 0.0005) return "#000000"
  if (L >= 0.9995) return "#FFFFFF"

  const direct = oklabToLinearSrgb(L, C * cosH, C * sinH)
  if (inLinearSrgbGamut(direct)) {
    return rgbToHex({
      r: linearToSrgb(direct[0]),
      g: linearToSrgb(direct[1]),
      b: linearToSrgb(direct[2]),
    })
  }

  let lo = 0
  let hi = C
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5
    const rgb = oklabToLinearSrgb(L, mid * cosH, mid * sinH)
    if (inLinearSrgbGamut(rgb)) lo = mid
    else hi = mid
  }

  const mapped = oklabToLinearSrgb(L, lo * cosH, lo * sinH)
  return rgbToHex({
    r: linearToSrgb(mapped[0]),
    g: linearToSrgb(mapped[1]),
    b: linearToSrgb(mapped[2]),
  })
}

export function formatOklchCss(hex: string): string {
  const { l, c, h } = hexToOklch(hex)
  return `oklch(${(l * 100).toFixed(1)}% ${c.toFixed(3)} ${h.toFixed(0)})`
}

export function mixOklab(hexA: string, hexB: string, t = 0.5): string {
  const a = rgbToOklab(hexToRgb(hexA))
  const b = rgbToOklab(hexToRgb(hexB))
  const u = clamp(t, 0, 1)
  const L = a.L + (b.L - a.L) * u
  const A = a.a + (b.a - a.a) * u
  const B = a.b + (b.b - a.b) * u
  const lin = oklabToLinearSrgb(L, A, B)
  return rgbToHex({
    r: linearToSrgb(lin[0]),
    g: linearToSrgb(lin[1]),
    b: linearToSrgb(lin[2]),
  })
}

// --- WCAG 2.1 Contrast ---

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export type WcagGrade = "AAA" | "AA" | "AA Large" | "Fail"

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return "AAA"
  if (ratio >= 4.5) return "AA"
  if (ratio >= 3) return "AA Large"
  return "Fail"
}

export function bestInkForSurface(bgHex: string): "#111111" | "#F6F6F6" {
  return contrastRatio(bgHex, "#111111") >= contrastRatio(bgHex, "#F6F6F6")
    ? "#111111"
    : "#F6F6F6"
}

// --- Color-Blindness Simulation (linear sRGB) ---

const CVD_MATRICES: Record<Exclude<CvdMode, "normal">, readonly [number, number, number, number, number, number, number, number, number]> = {
  // Viénot et al. 1999 (Protanopia & Deuteranopia) + Brettel/Machado approximation for Tritanopia
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
}

export function simulateCvd(hex: string, mode: CvdMode): string {
  const norm = normalizeHex(hex) ?? "#000000"
  if (mode === "normal") return norm
  const { r, g, b } = hexToRgb(norm)
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)
  const m = CVD_MATRICES[mode]
  return rgbToHex({
    r: linearToSrgb(m[0] * lr + m[1] * lg + m[2] * lb),
    g: linearToSrgb(m[3] * lr + m[4] * lg + m[5] * lb),
    b: linearToSrgb(m[6] * lr + m[7] * lg + m[8] * lb),
  })
}

// --- Shades & Tints Scale ---

const TAILWIND_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
const STEP_LIGHTNESS = [0.975, 0.935, 0.87, 0.78, 0.68, 0.58, 0.48, 0.39, 0.3, 0.22, 0.145] as const

export function generateScale(hex: string): ScaleStep[] {
  const base = hexToOklch(hex)
  return TAILWIND_STEPS.map((step, i) => {
    const targetL = STEP_LIGHTNESS[i]!
    // Taper chroma cleanly at extreme highlights and shadows
    const edgeFactor = Math.sin(clamp(targetL, 0.05, 0.98) * Math.PI)
    const chroma = base.c * clamp(0.35 + 0.75 * edgeFactor, 0.15, 1.05)
    return {
      step,
      hex: oklchToHex({ l: targetL, c: chroma, h: base.h }),
    }
  })
}

// --- Perceptual Color Naming ---

const HUE_NAMES: ReadonlyArray<[number, string]> = [
  [18, "Crimson"],
  [35, "Terracotta"],
  [52, "Amber"],
  [72, "Ochre"],
  [105, "Citron"],
  [145, "Moss"],
  [175, "Emerald"],
  [200, "Teal"],
  [230, "Cerulean"],
  [260, "Cobalt"],
  [290, "Indigo"],
  [322, "Plum"],
  [345, "Rose"],
  [361, "Crimson"],
]

export function describeColor(hex: string): string {
  const { l, c, h } = hexToOklch(hex)
  if (c < 0.015) {
    if (l < 0.18) return "Obsidian"
    if (l < 0.32) return "Charcoal"
    if (l < 0.52) return "Graphite"
    if (l < 0.74) return "Pewter"
    if (l < 0.9) return "Mist"
    return "Alabaster"
  }
  const baseHue = HUE_NAMES.find(([maxH]) => h < maxH)?.[1] ?? "Slate"
  if (c < 0.055) {
    if (l < 0.32) return `Smoked ${baseHue}`
    if (l > 0.8) return `Pale ${baseHue}`
    return `Muted ${baseHue}`
  }
  if (l < 0.34) return `Deep ${baseHue}`
  if (l > 0.82) return `Soft ${baseHue}`
  if (c > 0.17) return `Vivid ${baseHue}`
  return baseHue
}

// --- Harmony & Palette Generation ---

export function newSwatchId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 8)
  }
  return Math.random().toString(36).slice(2, 10)
}

function randRange(min: number, max: number, rng: () => number): number {
  return min + (max - min) * rng()
}

function defaultRoleForIndex(index: number, count: number): SwatchRole {
  if (count <= 1) return "primary"
  if (index === 0) return "background"
  if (index === 1) return "foreground"
  if (index === 2) return "primary"
  if (index === 3) return "accent"
  if (index === 4) return "surface"
  return "secondary"
}

export function generatePalette(
  current: Swatch[],
  mode: HarmonyMode,
  rng: () => number = Math.random,
): Swatch[] {
  const count = clamp(current.length || 5, 2, 10)
  const locked = current.filter((s) => s.locked)
  const anchor = locked.length > 0 ? hexToOklch(locked[0]!.hex) : null

  const baseHue = anchor ? anchor.h : Math.round(rng() * 360)
  const anchorDark = anchor ? anchor.l < 0.5 : rng() > 0.35

  // Build candidate hue offsets per harmony mode
  const hueOffsets = (idx: number): number => {
    switch (mode) {
      case "monochrome":
        return (rng() - 0.5) * 10
      case "analogous":
        return (idx - Math.floor(count / 2)) * randRange(18, 32, rng)
      case "complementary":
        return idx % 2 === 0 ? (rng() - 0.5) * 14 : 180 + (rng() - 0.5) * 18
      case "split": {
        const offsets = [0, 150, 210, 15, 195]
        return offsets[idx % offsets.length]! + (rng() - 0.5) * 12
      }
      case "triadic": {
        const offsets = [0, 120, 240, 20, 140]
        return offsets[idx % offsets.length]! + (rng() - 0.5) * 12
      }
      case "high-contrast":
        return idx < 2 ? (rng() - 0.5) * 20 : [0, 180, 45, 210][idx % 4]! + (rng() - 0.5) * 16
      case "editorial":
      default: {
        const spread = [0, 14, 190, 35, 215, 145]
        return spread[idx % spread.length]! + (rng() - 0.5) * 22
      }
    }
  }

  // Distribute lightness across surface, ink, primary, and accent roles cleanly
  const lightnessSlots = Array.from({ length: count }, (_, idx) => {
    if (mode === "monochrome") {
      return clamp(0.16 + (idx / Math.max(1, count - 1)) * 0.78 + (rng() - 0.5) * 0.04, 0.12, 0.96)
    }
    if (mode === "high-contrast") {
      if (idx === 0) return anchorDark ? randRange(0.13, 0.2, rng) : randRange(0.92, 0.97, rng)
      if (idx === 1) return anchorDark ? randRange(0.9, 0.96, rng) : randRange(0.14, 0.22, rng)
      return randRange(0.52, 0.76, rng)
    }
    if (idx === 0) return anchorDark ? randRange(0.15, 0.25, rng) : randRange(0.89, 0.96, rng)
    if (idx === 1) return anchorDark ? randRange(0.86, 0.95, rng) : randRange(0.18, 0.28, rng)
    const band = 0.38 + ((idx - 1) / Math.max(1, count - 1)) * 0.44
    return clamp(band + (rng() - 0.5) * 0.12, 0.24, 0.88)
  })

  return Array.from({ length: count }, (_, idx) => {
    const existing = current[idx]
    if (existing?.locked) return existing

    const l = lightnessSlots[idx]!
    const isNeutralSlot = (mode === "editorial" || mode === "high-contrast") && (idx === 0 || idx === 1)
    const c =
      mode === "monochrome"
        ? randRange(0.03, 0.14, rng)
        : isNeutralSlot
          ? randRange(0.01, 0.045, rng)
          : randRange(0.08, 0.21, rng)
    const h = wrapHue(baseHue + hueOffsets(idx))
    const hex = oklchToHex({ l, c, h })

    return {
      id: existing?.id ?? newSwatchId(),
      hex,
      name: describeColor(hex),
      role: existing?.role ?? defaultRoleForIndex(idx, count),
      locked: false,
    }
  })
}

export function createStarterSwatches(): Swatch[] {
  const seed: Array<{ hex: string; role: SwatchRole; name: string }> = [
    { hex: "#141619", role: "background", name: "Obsidian Ink" },
    { hex: "#F4F1EA", role: "foreground", name: "Warm Parchment" },
    { hex: "#2A9D8F", role: "primary", name: "Verdigris" },
    { hex: "#E76F51", role: "accent", name: "Terracotta" },
    { hex: "#26323D", role: "surface", name: "Slate Surface" },
  ]
  return seed.map((s) => ({
    id: newSwatchId(),
    hex: s.hex,
    name: s.name,
    role: s.role,
    locked: false,
  }))
}
