export type SwatchRole =
  | "background"
  | "surface"
  | "foreground"
  | "primary"
  | "secondary"
  | "accent"
  | "muted"
  | "custom"

export const SWATCH_ROLES: readonly SwatchRole[] = [
  "background",
  "surface",
  "foreground",
  "primary",
  "secondary",
  "accent",
  "muted",
  "custom",
]

export type HarmonyMode =
  | "editorial"
  | "analogous"
  | "complementary"
  | "split"
  | "triadic"
  | "monochrome"
  | "high-contrast"

export const HARMONY_MODES: ReadonlyArray<{ id: HarmonyMode; label: string }> = [
  { id: "editorial", label: "Editorial Mix" },
  { id: "analogous", label: "Analogous" },
  { id: "complementary", label: "Complementary" },
  { id: "split", label: "Split Comp." },
  { id: "triadic", label: "Triadic" },
  { id: "monochrome", label: "Monochrome" },
  { id: "high-contrast", label: "High Contrast" },
]

export type CvdMode =
  | "normal"
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia"

export const CVD_MODES: ReadonlyArray<{ id: CvdMode; label: string; hint: string }> = [
  { id: "normal", label: "Normal", hint: "Full trichromatic vision" },
  { id: "protanopia", label: "Protanopia", hint: "Red-blind (~1% of males)" },
  { id: "deuteranopia", label: "Deuteranopia", hint: "Green-blind (~1% of males)" },
  { id: "tritanopia", label: "Tritanopia", hint: "Blue-yellow blind (<0.01%)" },
  { id: "achromatopsia", label: "Achromatopsia", hint: "Monochrome luminance only" },
]

export interface Swatch {
  id: string
  hex: string
  name: string
  role: SwatchRole
  locked: boolean
}

export interface TypographySpec {
  displayFont: string
  bodyFont: string
  monoFont: string
}

export interface StyleGuideDoc {
  id: string
  name: string
  direction: string
  tags: string[]
  harmony: HarmonyMode
  swatches: Swatch[]
  typography: TypographySpec
  updatedAt: string
}

export interface RGB {
  r: number
  g: number
  b: number
}

export interface HSL {
  h: number
  s: number
  l: number
}

export interface HSV {
  h: number
  s: number
  v: number
}

export interface OKLCH {
  l: number
  c: number
  h: number
}

export interface ScaleStep {
  step: number
  hex: string
}
