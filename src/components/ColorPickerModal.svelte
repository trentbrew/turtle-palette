<script lang="ts">
  import {
    describeColor,
    hexToOklch,
    hexToRgb,
    hslToRgb,
    hsvToRgb,
    normalizeHex,
    oklchToHex,
    rgbToHex,
    rgbToHsl,
    rgbToHsv,
  } from "../lib/color"

  interface Props {
    hex: string
    name: string
    onChange: (nextHex: string, nextName?: string) => void
    onClose: () => void
  }

  let { hex, name, onChange, onClose }: Props = $props()

  let mode = $state<"oklch" | "hsl" | "rgb">("oklch")
  let hexDraft = $state("")
  let initialHex = $state("")

  $effect(() => {
    hexDraft = hex
    if (!initialHex) initialHex = hex
  })

  const oklch = $derived(hexToOklch(hex))
  const rgb = $derived(hexToRgb(hex))
  const hsl = $derived(rgbToHsl(rgb))
  const hsv = $derived(rgbToHsv(rgb))

  let canvasEl: HTMLDivElement | null = null
  let dragging2d = $state(false)

  function emitHex(next: string) {
    const prevAuto = describeColor(hex)
    const shouldRename = name === prevAuto || !name.trim()
    onChange(next, shouldRename ? describeColor(next) : undefined)
  }

  function handleCanvasPointer(e: PointerEvent) {
    if (!canvasEl) return
    const rect = canvasEl.getBoundingClientRect()
    const s = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const v = Math.max(0, Math.min(100, (1 - (e.clientY - rect.top) / rect.height) * 100))
    emitHex(rgbToHex(hsvToRgb({ h: hsv.h, s, v })))
  }

  function onHexInput(val: string) {
    hexDraft = val
    const norm = normalizeHex(val)
    if (norm) emitHex(norm)
  }

  function setOklch(patch: Partial<{ l: number; c: number; h: number }>) {
    emitHex(
      oklchToHex({
        l: patch.l ?? oklch.l,
        c: patch.c ?? oklch.c,
        h: patch.h ?? oklch.h,
      }),
    )
  }

  function setHsl(patch: Partial<{ h: number; s: number; l: number }>) {
    emitHex(
      rgbToHex(
        hslToRgb({
          h: patch.h ?? hsl.h,
          s: patch.s ?? hsl.s,
          l: patch.l ?? hsl.l,
        }),
      ),
    )
  }

  function setRgb(patch: Partial<{ r: number; g: number; b: number }>) {
    emitHex(
      rgbToHex({
        r: patch.r ?? rgb.r,
        g: patch.g ?? rgb.g,
        b: patch.b ?? rgb.b,
      }),
    )
  }
</script>

<div
  class="backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose()
  }}
>
  <div class="picker-card" role="dialog" aria-label="Color Picker">
    <header class="picker-head">
      <div class="compare">
        <button
          type="button"
          class="swatch-chip"
          style:background={initialHex}
          title="Reset to {initialHex}"
          onclick={() => emitHex(initialHex)}
        ></button>
        <span class="arrow">→</span>
        <div class="swatch-chip active" style:background={hex}></div>
        <input
          class="hex-input"
          value={hexDraft}
          oninput={(e) => onHexInput((e.currentTarget as HTMLInputElement).value)}
          spellcheck="false"
        />
      </div>
      <button type="button" class="close-btn" onclick={onClose}>Done</button>
    </header>

    <div
      class="sv-canvas"
      role="application"
      aria-label="Saturation and brightness picker"
      bind:this={canvasEl}
      style:background-color={`hsl(${hsv.h} 100% 50%)`}
      onpointerdown={(e) => {
        dragging2d = true
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        handleCanvasPointer(e)
      }}
      onpointermove={(e) => {
        if (dragging2d) handleCanvasPointer(e)
      }}
      onpointerup={() => {
        dragging2d = false
      }}
    >
      <div class="sv-white"></div>
      <div class="sv-black"></div>
      <div class="sv-cursor" style:left="{hsv.s}%" style:top="{100 - hsv.v}%"></div>
    </div>

    <label class="hue-row">
      <span>Hue</span>
      <input
        type="range"
        min="0"
        max="359"
        value={hsv.h}
        class="hue-slider"
        oninput={(e) =>
          emitHex(rgbToHex(hsvToRgb({ h: Number(e.currentTarget.value), s: hsv.s, v: hsv.v })))}
      />
      <span class="val">{hsv.h}°</span>
    </label>

    <div class="mode-tabs">
      <button type="button" class:active={mode === "oklch"} onclick={() => (mode = "oklch")}>OKLCH</button>
      <button type="button" class:active={mode === "hsl"} onclick={() => (mode = "hsl")}>HSL</button>
      <button type="button" class:active={mode === "rgb"} onclick={() => (mode = "rgb")}>RGB</button>
    </div>

    {#if mode === "oklch"}
      <div class="sliders">
        <label class="slider-row">
          <span>L (Lightness)</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={oklch.l}
            oninput={(e) => setOklch({ l: Number(e.currentTarget.value) })}
          />
          <span class="val">{(oklch.l * 100).toFixed(1)}%</span>
        </label>
        <label class="slider-row">
          <span>C (Chroma)</span>
          <input
            type="range"
            min="0"
            max="0.34"
            step="0.002"
            value={oklch.c}
            oninput={(e) => setOklch({ c: Number(e.currentTarget.value) })}
          />
          <span class="val">{oklch.c.toFixed(3)}</span>
        </label>
        <label class="slider-row">
          <span>H (Hue)</span>
          <input
            type="range"
            min="0"
            max="359.5"
            step="0.5"
            value={oklch.h}
            oninput={(e) => setOklch({ h: Number(e.currentTarget.value) })}
          />
          <span class="val">{oklch.h.toFixed(0)}°</span>
        </label>
      </div>
    {:else if mode === "hsl"}
      <div class="sliders">
        <label class="slider-row">
          <span>Hue</span>
          <input
            type="range"
            min="0"
            max="359"
            value={hsl.h}
            oninput={(e) => setHsl({ h: Number(e.currentTarget.value) })}
          />
          <span class="val">{hsl.h}°</span>
        </label>
        <label class="slider-row">
          <span>Saturation</span>
          <input
            type="range"
            min="0"
            max="100"
            value={hsl.s}
            oninput={(e) => setHsl({ s: Number(e.currentTarget.value) })}
          />
          <span class="val">{hsl.s}%</span>
        </label>
        <label class="slider-row">
          <span>Lightness</span>
          <input
            type="range"
            min="0"
            max="100"
            value={hsl.l}
            oninput={(e) => setHsl({ l: Number(e.currentTarget.value) })}
          />
          <span class="val">{hsl.l}%</span>
        </label>
      </div>
    {:else}
      <div class="sliders">
        <label class="slider-row">
          <span>Red</span>
          <input
            type="range"
            min="0"
            max="255"
            value={rgb.r}
            oninput={(e) => setRgb({ r: Number(e.currentTarget.value) })}
          />
          <span class="val">{rgb.r}</span>
        </label>
        <label class="slider-row">
          <span>Green</span>
          <input
            type="range"
            min="0"
            max="255"
            value={rgb.g}
            oninput={(e) => setRgb({ g: Number(e.currentTarget.value) })}
          />
          <span class="val">{rgb.g}</span>
        </label>
        <label class="slider-row">
          <span>Blue</span>
          <input
            type="range"
            min="0"
            max="255"
            value={rgb.b}
            oninput={(e) => setRgb({ b: Number(e.currentTarget.value) })}
          />
          <span class="val">{rgb.b}</span>
        </label>
      </div>
    {/if}
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(8, 9, 12, 0.55);
    backdrop-filter: blur(4px);
    display: grid;
    place-items: center;
    padding: 1rem;
  }

  .picker-card {
    width: min(380px, 100%);
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }

  .picker-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .compare {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .swatch-chip {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    padding: 0;
  }

  .arrow {
    color: var(--muted);
    font-size: 0.8rem;
  }

  .hex-input {
    width: 92px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.3rem 0.5rem;
    font-family: var(--font-mono);
    font-size: 0.82rem;
    text-transform: uppercase;
  }

  .close-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.35rem 0.75rem;
    font-size: 0.8rem;
    font-weight: 500;
  }

  .sv-canvas {
    position: relative;
    height: 170px;
    border-radius: 10px;
    overflow: hidden;
    cursor: crosshair;
    user-select: none;
    touch-action: none;
    border: 1px solid var(--border);
  }

  .sv-white {
    position: absolute;
    inset: 0;
    background: linear-gradient(to right, #fff, transparent);
  }

  .sv-black {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, #000, transparent);
  }

  .sv-cursor {
    position: absolute;
    width: 14px;
    height: 14px;
    border-radius: 999px;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7);
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  .hue-row,
  .slider-row {
    display: grid;
    grid-template-columns: 98px 1fr 56px;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.78rem;
    color: var(--muted);
  }

  .val {
    font-family: var(--font-mono);
    text-align: right;
    color: var(--fg);
    font-size: 0.75rem;
  }

  input[type="range"] {
    width: 100%;
    accent-color: var(--fg);
  }

  .hue-slider {
    appearance: none;
    height: 10px;
    border-radius: 999px;
    background: linear-gradient(
      to right,
      #f00 0%,
      #ff0 17%,
      #0f0 33%,
      #0ff 50%,
      #00f 67%,
      #f0f 83%,
      #f00 100%
    );
  }

  .mode-tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    background: var(--bg);
    padding: 3px;
    border-radius: 8px;
    border: 1px solid var(--border);
    gap: 3px;
  }

  .mode-tabs button {
    background: transparent;
    border: none;
    padding: 0.35rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--muted);
  }

  .mode-tabs button.active {
    background: var(--surface-2);
    color: var(--fg);
  }

  .sliders {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
</style>
