# Turtle Palette

A Coolors-style interactive color palette, art-direction, and style-guide studio built with Svelte 5, Vite, and Bun, with optional Trellis Hub persistence.

## Features

- **Fast Palette Generation (`Space`)**: Lock individual swatches and regenerate the rest using harmony modes (`Editorial Mix`, `Analogous`, `Complementary`, `Split Comp.`, `Triadic`, `Monochrome`, `High Contrast`).
- **History Navigation (`←` / `→`)**: Step backward and forward through generated/edited palettes with toolbar arrow controls, keyboard arrows, `Ctrl+Z` / `Ctrl+Shift+Z`, and a clickable timeline popover.
- **Perceptual Color Tuning**: 2D saturation/brightness picker plus OKLCH (with sRGB chroma gamut mapping), HSL, RGB, and Hex sliders, OKLab midpoint insertion (`+`), drag-and-drop column reordering, and 11-step `50–950` shade scales.
- **Style Guide Specimen View**: Art direction brief (brand name, mood notes, tags, typography pairing) rendered live onto an interactive brand specimen board with semantic roles (`background`, `surface`, `foreground`, `primary`, `secondary`, `accent`, `muted`, `custom`).
- **Accessibility & Vision Simulation**: Full $N \times N$ WCAG 2.1 contrast matrix, foreground/background pair tester, and real-time color-blindness simulation (`Protanopia`, `Deuteranopia`, `Tritanopia`, `Achromatopsia`).
- **Import / Export**: Coolors URL hash encoding & parsing, CSS Variables (Hex & OKLCH), Tailwind v4 `@theme`, `colors.toml`, and Trellis `StyleGuide` JSON.
- **Trellis Hub Sync**: Persists `StyleGuide` entities to a running Trellis Hub (`/entities`) when reachable, with automatic local JSON fallback in `$XDG_STATE_HOME/turtleos/palette/styleguides.json`.

## Development

```bash
bun install
bun run dev      # Vite dev server on http://127.0.0.1:19556
bun run dev:api  # Bun API server on 127.0.0.1:19559 (proxied by `dev`)
bun run build    # Production build into dist/
bun run server   # Serve dist/ and /api/styleguides on 127.0.0.1:19556
bun run check    # TypeScript check
bun test         # Run test suite
```

`bun run dev` alone serves the UI without persistence; run `bun run dev:api` in a
second terminal for saving to the hub or the local store. Point the proxy
elsewhere with `TURTLE_PALETTE_API_URL`.
