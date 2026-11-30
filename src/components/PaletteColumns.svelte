<script lang="ts">
  import {
    bestInkForSurface,
    contrastRatio,
    describeColor,
    formatOklchCss,
    generateScale,
    simulateCvd,
    wcagGrade,
  } from "../lib/color"
  import { SWATCH_ROLES, type CvdMode, type Swatch, type SwatchRole } from "../lib/types"

  interface Props {
    swatches: Swatch[]
    cvd: CvdMode
    onToggleLock: (id: string) => void
    onRemove: (id: string) => void
    onMove: (index: number, delta: -1 | 1) => void
    onReorder: (fromIndex: number, toIndex: number) => void
    onInsertBetween: (index: number) => void
    onPickColor: (swatch: Swatch) => void
    onUpdateSwatch: (id: string, patch: Partial<Swatch>) => void
    onCopy: (text: string, label: string) => void
  }

  let {
    swatches,
    cvd,
    onToggleLock,
    onRemove,
    onMove,
    onReorder,
    onInsertBetween,
    onPickColor,
    onUpdateSwatch,
    onCopy,
  }: Props = $props()

  let shadesOpenId = $state<string | null>(null)
  let dragFrom = $state<number | null>(null)
  let dragOver = $state<number | null>(null)

  const bgAnchor = $derived(
    swatches.find((s) => s.role === "background")?.hex ?? swatches[0]?.hex ?? "#141619",
  )

  function displayHex(hex: string): string {
    return simulateCvd(hex, cvd)
  }
</script>

<div class="columns-stage">
  {#each swatches as swatch, idx (swatch.id)}
    {@const shownHex = displayHex(swatch.hex)}
    {@const ink = bestInkForSurface(shownHex)}
    {@const softInk = ink === "#111111" ? "rgba(17,17,17,0.68)" : "rgba(246,246,246,0.72)"}
    {@const pillBg = ink === "#111111" ? "rgba(17,17,17,0.09)" : "rgba(255,255,255,0.12)"}
    {@const ratio = contrastRatio(swatch.hex, bgAnchor)}
    {@const shades = shadesOpenId === swatch.id ? generateScale(swatch.hex) : []}

    <section
      class="swatch-col"
      class:drag-target={dragOver === idx && dragFrom !== idx}
      aria-label="Color swatch {swatch.name}"
      style:background-color={shownHex}
      style:color={ink}
      style:--ink={ink}
      style:--soft-ink={softInk}
      style:--pill-bg={pillBg}
      draggable="true"
      ondragstart={(e) => {
        dragFrom = idx
        e.dataTransfer?.setData("text/plain", String(idx))
      }}
      ondragover={(e) => {
        e.preventDefault()
        dragOver = idx
      }}
      ondrop={(e) => {
        e.preventDefault()
        if (dragFrom !== null && dragFrom !== idx) {
          onReorder(dragFrom, idx)
        }
        dragFrom = null
        dragOver = null
      }}
      ondragend={() => {
        dragFrom = null
        dragOver = null
      }}
    >
      {#if shades.length > 0}
        <div class="shades-drawer">
          <div class="shades-head">
            <span>OKLCH Scale</span>
            <button type="button" class="mini-btn" onclick={() => (shadesOpenId = null)}>Close</button>
          </div>
          <div class="shades-list">
            {#each shades as step}
              {@const stepShown = displayHex(step.hex)}
              {@const stepInk = bestInkForSurface(stepShown)}
              <button
                type="button"
                class="shade-row"
                style:background={stepShown}
                style:color={stepInk}
                onclick={() => {
                  onUpdateSwatch(swatch.id, { hex: step.hex, name: describeColor(step.hex) })
                  shadesOpenId = null
                }}
                title="Apply {step.hex} (copy with right-click)"
                oncontextmenu={(e) => {
                  e.preventDefault()
                  onCopy(step.hex, step.hex)
                }}
              >
                <span class="step-num">{step.step}</span>
                <span class="step-hex">{step.hex}</span>
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <div class="col-top">
          <select
            class="role-select"
            aria-label="Semantic role"
            value={swatch.role}
            onchange={(e) =>
              onUpdateSwatch(swatch.id, {
                role: (e.currentTarget as HTMLSelectElement).value as SwatchRole,
              })}
          >
            {#each SWATCH_ROLES as role}
              <option value={role}>{role}</option>
            {/each}
          </select>

          <button
            type="button"
            class="icon-pill lock-btn"
            class:locked={swatch.locked}
            title={swatch.locked ? "Unlock swatch" : "Lock swatch (keeps during Spacebar generation)"}
            onclick={() => onToggleLock(swatch.id)}
          >
            {swatch.locked ? "Locked" : "Lock"}
          </button>
        </div>

        <div class="col-actions">
          <button
            type="button"
            class="action-pill"
            onclick={() => onPickColor(swatch)}
            title="Fine-tune OKLCH / HSL / RGB"
          >
            Tune Color
          </button>
          <button
            type="button"
            class="action-pill"
            onclick={() => (shadesOpenId = shadesOpenId === swatch.id ? null : swatch.id)}
            title="Inspect 50–950 shades & tints"
          >
            Shades
          </button>
          <div class="move-row">
            <button
              type="button"
              class="action-pill"
              disabled={idx === 0}
              onclick={() => onMove(idx, -1)}
              title="Move left"
            >
              ←
            </button>
            <button
              type="button"
              class="action-pill"
              disabled={idx === swatches.length - 1}
              onclick={() => onMove(idx, 1)}
              title="Move right"
            >
              →
            </button>
            {#if swatches.length > 2}
              <button
                type="button"
                class="action-pill"
                onclick={() => onRemove(swatch.id)}
                title="Remove swatch"
              >
                ×
              </button>
            {/if}
          </div>
        </div>

        <div class="col-bottom">
          {#if cvd !== "normal"}
            <div class="cvd-note">Sim {shownHex} · True {swatch.hex}</div>
          {/if}

          <button
            type="button"
            class="hex-btn"
            onclick={() => onCopy(swatch.hex, swatch.hex)}
            title="Click to copy hex"
          >
            {swatch.hex.replace("#", "")}
          </button>

          <input
            class="name-input"
            value={swatch.name}
            aria-label="Color name"
            oninput={(e) => onUpdateSwatch(swatch.id, { name: e.currentTarget.value })}
          />

          <div class="meta-row">
            <button
              type="button"
              class="oklch-btn"
              onclick={() => onCopy(formatOklchCss(swatch.hex), "OKLCH")}
              title="Copy OKLCH CSS"
            >
              {formatOklchCss(swatch.hex)}
            </button>
            {#if idx > 0}
              <span class="contrast-badge" title="Contrast ratio against {bgAnchor}">
                {ratio}:1 {wcagGrade(ratio)}
              </span>
            {/if}
          </div>
        </div>
      {/if}

      {#if idx < swatches.length - 1 && swatches.length < 10}
        <button
          type="button"
          class="insert-between"
          title="Insert midpoint color"
          onclick={() => onInsertBetween(idx)}
        >
          +
        </button>
      {/if}
    </section>
  {/each}
</div>

<style>
  .columns-stage {
    flex: 1;
    min-height: 0;
    display: flex;
    width: 100%;
    position: relative;
  }

  .swatch-col {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 1rem 1rem 1.25rem;
    transition: background-color 140ms ease, flex-grow 140ms ease;
    user-select: none;
  }

  .swatch-col.drag-target {
    outline: 3px dashed var(--ink);
    outline-offset: -6px;
  }

  .col-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }

  .role-select {
    background: var(--pill-bg);
    color: var(--ink);
    border: none;
    border-radius: 999px;
    padding: 0.25rem 0.6rem;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    outline: none;
    cursor: pointer;
  }

  .role-select option {
    background: #17191d;
    color: #f1f2f4;
  }

  .icon-pill,
  .action-pill,
  .mini-btn {
    background: var(--pill-bg);
    color: var(--ink);
    border: none;
    border-radius: 999px;
    padding: 0.28rem 0.68rem;
    font-size: 0.74rem;
    font-weight: 600;
    backdrop-filter: blur(6px);
  }

  .lock-btn {
    opacity: 0.6;
    transition: opacity 120ms ease;
  }

  .swatch-col:hover .lock-btn,
  .lock-btn.locked {
    opacity: 1;
  }

  .lock-btn.locked {
    outline: 1.5px solid var(--ink);
  }

  .col-actions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.45rem;
    opacity: 0;
    transform: translateY(4px);
    transition: opacity 140ms ease, transform 140ms ease;
  }

  .swatch-col:hover .col-actions,
  .swatch-col:focus-within .col-actions {
    opacity: 1;
    transform: translateY(0);
  }

  .move-row {
    display: flex;
    gap: 0.35rem;
  }

  .action-pill:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .col-bottom {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .cvd-note {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    color: var(--soft-ink);
  }

  .hex-btn {
    background: transparent;
    border: none;
    padding: 0;
    text-align: left;
    font-family: var(--font-mono);
    font-size: clamp(1.25rem, 2.2vw, 1.85rem);
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--ink);
  }

  .hex-btn:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .name-input {
    background: transparent;
    border: none;
    border-bottom: 1px solid transparent;
    padding: 0.1rem 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--soft-ink);
    width: 100%;
    outline: none;
  }

  .name-input:hover,
  .name-input:focus {
    border-bottom-color: var(--soft-ink);
    color: var(--ink);
  }

  .meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.15rem;
  }

  .oklch-btn {
    background: transparent;
    border: none;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--soft-ink);
    text-align: left;
  }

  .oklch-btn:hover {
    color: var(--ink);
  }

  .contrast-badge {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    font-weight: 600;
    background: var(--pill-bg);
    padding: 0.14rem 0.45rem;
    border-radius: 999px;
  }

  .insert-between {
    position: absolute;
    right: -13px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 5;
    width: 26px;
    height: 26px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: #17191d;
    color: #f1f2f4;
    font-weight: 700;
    display: grid;
    place-items: center;
    opacity: 0;
    transition: opacity 120ms ease, transform 120ms ease;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  }

  .swatch-col:hover .insert-between,
  .insert-between:hover,
  .insert-between:focus-visible {
    opacity: 1;
  }

  .insert-between:hover {
    transform: translateY(-50%) scale(1.1);
  }

  .shades-drawer {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-height: 0;
  }

  .shades-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .shades-list {
    flex: 1;
    display: flex;
    flex-direction: column;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid var(--pill-bg);
  }

  .shade-row {
    flex: 1;
    border: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.7rem;
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .shade-row:hover {
    filter: brightness(1.06);
  }

  @media (max-width: 780px) {
    .columns-stage {
      flex-direction: column;
    }

    .insert-between {
      right: 50%;
      top: auto;
      bottom: -13px;
      transform: translateX(50%);
    }
  }
</style>
