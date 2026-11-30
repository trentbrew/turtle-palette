<script lang="ts">
  import {
    bestInkForSurface,
    contrastRatio,
    formatOklchCss,
    hexToRgb,
    simulateCvd,
    wcagGrade,
  } from "../lib/color"
  import type { CvdMode, StyleGuideDoc, SwatchRole } from "../lib/types"

  interface Props {
    doc: StyleGuideDoc
    cvd: CvdMode
    onUpdateMeta: (patch: Partial<Pick<StyleGuideDoc, "name" | "direction" | "tags" | "typography">>) => void
    onCopy: (text: string, label: string) => void
  }

  let { doc, cvd, onUpdateMeta, onCopy }: Props = $props()

  let tagDraft = $state("")

  const DISPLAY_PRESETS = [
    "Instrument Serif, Georgia, serif",
    "Fraunces, Georgia, serif",
    "Space Grotesk, system-ui, sans-serif",
    "Syne, system-ui, sans-serif",
    "Plus Jakarta Sans, system-ui, sans-serif",
  ]

  const BODY_PRESETS = [
    "Inter, system-ui, sans-serif",
    "Plus Jakarta Sans, system-ui, sans-serif",
    "IBM Plex Sans, system-ui, sans-serif",
    "Newsreader, Georgia, serif",
  ]

  const MONO_PRESETS = [
    "JetBrains Mono, ui-monospace, monospace",
    "IBM Plex Mono, ui-monospace, monospace",
    "Commit Mono, ui-monospace, monospace",
  ]

  function pickRole(role: SwatchRole, fallbackIndex: number): string {
    const found = doc.swatches.find((s) => s.role === role)
    const hex = found?.hex ?? doc.swatches[fallbackIndex % doc.swatches.length]?.hex ?? "#141619"
    return simulateCvd(hex, cvd)
  }

  const bg = $derived(pickRole("background", 0))
  const fg = $derived(pickRole("foreground", 1))
  const primary = $derived(pickRole("primary", 2))
  const accent = $derived(pickRole("accent", 3))
  const surface = $derived(pickRole("surface", 4))
  const muted = $derived(pickRole("muted", Math.min(4, doc.swatches.length - 1)))

  const primaryInk = $derived(bestInkForSurface(primary))
  const accentInk = $derived(bestInkForSurface(accent))
  const surfaceInk = $derived(contrastRatio(surface, fg) >= 3 ? fg : bestInkForSurface(surface))

  function addTag() {
    const clean = tagDraft.trim().toLowerCase()
    if (!clean) return
    if (!doc.tags.includes(clean)) {
      onUpdateMeta({ tags: [...doc.tags, clean] })
    }
    tagDraft = ""
  }

  function removeTag(tag: string) {
    onUpdateMeta({ tags: doc.tags.filter((t) => t !== tag) })
  }
</script>

<div class="sg-layout">
  <aside class="brief-panel">
    <h2>Art Direction Brief</h2>

    <label class="field">
      <span>Brand / Project Name</span>
      <input
        value={doc.name}
        oninput={(e) => onUpdateMeta({ name: e.currentTarget.value })}
        placeholder="e.g. Meridian Editorial"
      />
    </label>

    <label class="field">
      <span>Direction & Mood Notes</span>
      <textarea
        rows="4"
        value={doc.direction}
        oninput={(e) => onUpdateMeta({ direction: e.currentTarget.value })}
        placeholder="Tone, surface feel, photography treatment, motion pacing..."
      ></textarea>
    </label>

    <div class="field">
      <span>Tags</span>
      <div class="tags-wrap">
        {#each doc.tags as tag}
          <button type="button" class="tag-pill" onclick={() => removeTag(tag)} title="Remove tag">
            #{tag} ×
          </button>
        {/each}
      </div>
      <div class="tag-add">
        <input
          bind:value={tagDraft}
          placeholder="Add tag (editorial, brutalist...)"
          onkeydown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              addTag()
            }
          }}
        />
        <button type="button" onclick={addTag}>Add</button>
      </div>
    </div>

    <div class="typo-section">
      <h3>Typography Pairing</h3>
      <label class="field">
        <span>Display</span>
        <select
          value={doc.typography.displayFont}
          onchange={(e) =>
            onUpdateMeta({ typography: { ...doc.typography, displayFont: e.currentTarget.value } })}
        >
          {#each DISPLAY_PRESETS as font}
            <option value={font}>{font.split(",")[0]}</option>
          {/each}
        </select>
      </label>

      <label class="field">
        <span>Body</span>
        <select
          value={doc.typography.bodyFont}
          onchange={(e) =>
            onUpdateMeta({ typography: { ...doc.typography, bodyFont: e.currentTarget.value } })}
        >
          {#each BODY_PRESETS as font}
            <option value={font}>{font.split(",")[0]}</option>
          {/each}
        </select>
      </label>

      <label class="field">
        <span>Monospace</span>
        <select
          value={doc.typography.monoFont}
          onchange={(e) =>
            onUpdateMeta({ typography: { ...doc.typography, monoFont: e.currentTarget.value } })}
        >
          {#each MONO_PRESETS as font}
            <option value={font}>{font.split(",")[0]}</option>
          {/each}
        </select>
      </label>
    </div>
  </aside>

  <main class="specimen-scroll">
    <section
      class="specimen-board"
      style:background={bg}
      style:color={fg}
      style:--sg-font-display={doc.typography.displayFont}
      style:--sg-font-body={doc.typography.bodyFont}
      style:--sg-font-mono={doc.typography.monoFont}
    >
      <div class="board-nav" style:border-color={`color-mix(in oklch, ${fg} 16%, transparent)`}>
        <span class="brand-mark">
          <span class="dot" style:background={primary}></span>
          <span class="dot" style:background={accent}></span>
          {doc.name || "Untitled Direction"}
        </span>
        <div class="nav-links">
          <span>System</span>
          <span>Tokens</span>
          <span class="nav-cta" style:background={primary} style:color={primaryInk}>Launch</span>
        </div>
      </div>

      <div class="hero-block">
        <span class="eyebrow" style:color={primary}>ART DIRECTION SPECIMEN · {doc.harmony.toUpperCase()}</span>
        <h1 class="display-title">
          Craft systems with deliberate contrast, calm hierarchy, and tactile rhythm.
        </h1>
        <p class="lead">
          {doc.direction ||
            "Assign semantic roles on the Palette view (background, foreground, primary, accent, surface) to audition live UI balance and typographic weight."}
        </p>
        <div class="cta-row">
          <button type="button" class="btn-solid" style:background={primary} style:color={primaryInk}>
            Primary Action
          </button>
          <button type="button" class="btn-solid" style:background={accent} style:color={accentInk}>
            Accent Highlight
          </button>
          <button
            type="button"
            class="btn-outline"
            style:border-color={`color-mix(in oklch, ${fg} 28%, transparent)`}
            style:color={fg}
          >
            Secondary Ghost
          </button>
        </div>
      </div>

      <div class="cards-grid">
        <article
          class="spec-card"
          style:background={surface}
          style:color={surfaceInk}
          style:border-color={`color-mix(in oklch, ${surfaceInk} 14%, transparent)`}
        >
          <div class="card-kicker" style:color={accent}>01 · SURFACE & ELEVATION</div>
          <h3>Layered Container</h3>
          <p>
            Evaluates secondary surface legibility, subtle border separation, and accent badges against
            your chosen surface tone.
          </p>
          <div class="badge-row">
            <span class="pill" style:background={primary} style:color={primaryInk}>Active</span>
            <span
              class="pill"
              style:background={`color-mix(in oklch, ${surfaceInk} 12%, transparent)`}
              style:color={surfaceInk}
            >
              Neutral
            </span>
          </div>
        </article>

        <article
          class="spec-card"
          style:background={surface}
          style:color={surfaceInk}
          style:border-color={`color-mix(in oklch, ${surfaceInk} 14%, transparent)`}
        >
          <div class="card-kicker" style:color={primary}>02 · TYPE & TELEMETRY</div>
          <h3>Specimen Readout</h3>
          <p class="mono-sample" style:color={muted === surface ? surfaceInk : muted}>
            --color-primary: {primary};<br />
            --color-accent: {accent};<br />
            contrast(fg/bg): {contrastRatio(fg, bg)}:1 ({wcagGrade(contrastRatio(fg, bg))})
          </p>
        </article>
      </div>
    </section>

    <section class="tokens-table-wrap">
      <h3>Color Tokens & Contrast Audit</h3>
      <table class="tokens-table">
        <thead>
          <tr>
            <th>Swatch</th>
            <th>Role</th>
            <th>Name</th>
            <th>Hex</th>
            <th>OKLCH</th>
            <th>RGB</th>
            <th>vs BG</th>
          </tr>
        </thead>
        <tbody>
          {#each doc.swatches as s}
            {@const rgb = hexToRgb(s.hex)}
            {@const ratio = contrastRatio(s.hex, doc.swatches[0]?.hex ?? "#141619")}
            <tr>
              <td>
                <span class="tbl-chip" style:background={simulateCvd(s.hex, cvd)}></span>
              </td>
              <td><span class="role-chip">{s.role}</span></td>
              <td>{s.name}</td>
              <td>
                <button type="button" class="copy-mono" onclick={() => onCopy(s.hex, s.hex)}>
                  {s.hex}
                </button>
              </td>
              <td>
                <button
                  type="button"
                  class="copy-mono"
                  onclick={() => onCopy(formatOklchCss(s.hex), "OKLCH")}
                >
                  {formatOklchCss(s.hex)}
                </button>
              </td>
              <td class="mono">{rgb.r}, {rgb.g}, {rgb.b}</td>
              <td class="mono">{ratio}:1 · {wcagGrade(ratio)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
  </main>
</div>

<style>
  .sg-layout {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 300px 1fr;
    overflow: hidden;
  }

  .brief-panel {
    background: var(--surface);
    border-right: 1px solid var(--border);
    padding: 1.15rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .brief-panel h2 {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
  }

  .brief-panel h3 {
    margin: 0 0 0.4rem;
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.78rem;
    color: var(--muted);
  }

  .field input,
  .field textarea,
  .field select {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.5rem 0.65rem;
    color: var(--fg);
    font-size: 0.84rem;
  }

  .field textarea {
    resize: vertical;
  }

  .tags-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tag-pill {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 0.2rem 0.55rem;
    font-size: 0.74rem;
    color: var(--fg);
  }

  .tag-add {
    display: flex;
    gap: 0.35rem;
  }

  .tag-add input {
    flex: 1;
    min-width: 0;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.4rem 0.55rem;
    font-size: 0.8rem;
  }

  .tag-add button {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.4rem 0.7rem;
    font-size: 0.78rem;
  }

  .typo-section {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    padding-top: 0.4rem;
    border-top: 1px solid var(--border);
  }

  .specimen-scroll {
    overflow-y: auto;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .specimen-board {
    border-radius: 16px;
    border: 1px solid var(--border-strong);
    padding: 1.5rem 2rem 2rem;
    font-family: var(--sg-font-body);
    display: flex;
    flex-direction: column;
    gap: 2rem;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .board-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 1rem;
    border-bottom: 1px solid;
  }

  .brand-mark {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 700;
    font-size: 0.95rem;
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
  }

  .nav-links {
    display: flex;
    align-items: center;
    gap: 1.1rem;
    font-size: 0.84rem;
  }

  .nav-cta {
    padding: 0.35rem 0.8rem;
    border-radius: 999px;
    font-weight: 600;
  }

  .hero-block {
    max-width: 68ch;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .eyebrow {
    font-family: var(--sg-font-mono);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .display-title {
    margin: 0;
    font-family: var(--sg-font-display);
    font-size: clamp(1.9rem, 3.2vw, 2.8rem);
    line-height: 1.08;
    font-weight: 600;
  }

  .lead {
    margin: 0;
    font-size: 1rem;
    line-height: 1.55;
    opacity: 0.86;
  }

  .cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
    margin-top: 0.25rem;
  }

  .btn-solid,
  .btn-outline {
    border-radius: 9px;
    padding: 0.6rem 1.05rem;
    font-size: 0.86rem;
    font-weight: 600;
  }

  .btn-solid {
    border: none;
  }

  .btn-outline {
    background: transparent;
    border: 1.5px solid;
  }

  .cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1rem;
  }

  .spec-card {
    border-radius: 12px;
    border: 1px solid;
    padding: 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .spec-card h3 {
    margin: 0;
    font-family: var(--sg-font-display);
    font-size: 1.2rem;
  }

  .spec-card p {
    margin: 0;
    font-size: 0.86rem;
    line-height: 1.5;
    opacity: 0.86;
  }

  .card-kicker {
    font-family: var(--sg-font-mono);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .badge-row {
    display: flex;
    gap: 0.45rem;
    margin-top: auto;
    padding-top: 0.4rem;
  }

  .pill {
    font-size: 0.74rem;
    font-weight: 600;
    padding: 0.22rem 0.6rem;
    border-radius: 999px;
  }

  .mono-sample {
    font-family: var(--sg-font-mono);
    font-size: 0.78rem !important;
    line-height: 1.65 !important;
  }

  .tokens-table-wrap {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1.1rem 1.25rem;
    overflow-x: auto;
  }

  .tokens-table-wrap h3 {
    margin: 0 0 0.85rem;
    font-size: 0.9rem;
  }

  .tokens-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.82rem;
  }

  .tokens-table th {
    text-align: left;
    color: var(--muted);
    font-weight: 600;
    padding: 0.45rem 0.6rem;
    border-bottom: 1px solid var(--border);
  }

  .tokens-table td {
    padding: 0.55rem 0.6rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  }

  .tbl-chip {
    display: inline-block;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    vertical-align: middle;
  }

  .role-chip {
    display: inline-block;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 0.14rem 0.5rem;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .copy-mono {
    background: transparent;
    border: none;
    padding: 0;
    font-family: var(--font-mono);
    color: var(--fg);
  }

  .copy-mono:hover {
    text-decoration: underline;
  }

  .mono {
    font-family: var(--font-mono);
  }

  @media (max-width: 900px) {
    .sg-layout {
      grid-template-columns: 1fr;
      overflow-y: auto;
    }

    .brief-panel {
      border-right: none;
      border-bottom: 1px solid var(--border);
    }
  }
</style>
