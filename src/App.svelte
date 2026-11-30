<script lang="ts">
  import { onMount } from "svelte"
  import ColorPickerModal from "./components/ColorPickerModal.svelte"
  import ContrastView from "./components/ContrastView.svelte"
  import ExportModal from "./components/ExportModal.svelte"
  import PaletteColumns from "./components/PaletteColumns.svelte"
  import StyleGuideView from "./components/StyleGuideView.svelte"
  import TrellisDrawer from "./components/TrellisDrawer.svelte"
  import { createStarterSwatches, describeColor, generatePalette, mixOklab, newSwatchId } from "./lib/color"
  import { encodePaletteHash, parsePaletteInput } from "./lib/export"
  import { cloneSwatches, historyTimeline, jumpToHistory, pushHistory, stepHistory, type HistoryState } from "./lib/history"
  import {
    CVD_MODES,
    HARMONY_MODES,
    type CvdMode,
    type HarmonyMode,
    type StyleGuideDoc,
    type Swatch,
  } from "./lib/types"

  function makeInitialDoc(): StyleGuideDoc {
    return {
      id: "styleguide:starter-editorial",
      name: "Starter Editorial",
      direction: "High-clarity dark canvas with warm parchment ink and balanced verdigris / terracotta accents.",
      tags: ["editorial", "tactile"],
      harmony: "editorial",
      swatches: createStarterSwatches(),
      typography: {
        displayFont: "Instrument Serif, Georgia, serif",
        bodyFont: "Inter, system-ui, sans-serif",
        monoFont: "JetBrains Mono, ui-monospace, monospace",
      },
      updatedAt: new Date().toISOString(),
    }
  }

  let doc = $state<StyleGuideDoc>(makeInitialDoc())
  let history = $state<Swatch[][]>([])
  let future = $state<Swatch[][]>([])

  let view = $state<"palette" | "styleguide" | "contrast">("palette")
  let cvd = $state<CvdMode>("normal")

  let pickerSwatchId = $state<string | null>(null)
  let exportOpen = $state(false)
  let drawerOpen = $state(false)
  let historyOpen = $state(false)

  let savedDocs = $state<StyleGuideDoc[]>([])
  let hubConnected = $state(false)
  let libraryLoading = $state(false)
  let saving = $state(false)
  let toast = $state<string | null>(null)
  let toastTimer: ReturnType<typeof setTimeout> | null = null

  const pickerSwatch = $derived(doc.swatches.find((s) => s.id === pickerSwatchId) ?? null)
  const timeline = $derived(historyTimeline({ past: history, present: doc.swatches, future }))
  const historyIndex = $derived(history.length)

  function showToast(msg: string) {
    toast = msg
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toast = null
    }, 1800)
  }

  function applyHistoryState(nextState: HistoryState) {
    history = nextState.past
    future = nextState.future
    doc = { ...doc, swatches: nextState.present, updatedAt: new Date().toISOString() }
    syncUrlHash(nextState.present)
  }

  function commitSwatches(next: Swatch[], recordHistory = true) {
    if (recordHistory) {
      applyHistoryState(pushHistory({ past: history, present: doc.swatches, future }, next))
      return
    }
    doc = { ...doc, swatches: next, updatedAt: new Date().toISOString() }
    syncUrlHash(next)
  }

  function syncUrlHash(swatches: Swatch[]) {
    if (typeof window === "undefined") return
    const nextHash = `#${encodePaletteHash(swatches)}`
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash)
    }
  }

  function regenerate() {
    commitSwatches(generatePalette(doc.swatches, doc.harmony))
  }

  function stepBack() {
    applyHistoryState(stepHistory({ past: history, present: doc.swatches, future }, -1))
  }

  function stepForward() {
    applyHistoryState(stepHistory({ past: history, present: doc.swatches, future }, 1))
  }

  function goToHistory(index: number) {
    applyHistoryState(jumpToHistory({ past: history, present: doc.swatches, future }, index))
    historyOpen = false
  }

  function toggleLock(id: string) {
    commitSwatches(
      doc.swatches.map((s) => (s.id === id ? { ...s, locked: !s.locked } : s)),
      false,
    )
  }

  function removeSwatch(id: string) {
    if (doc.swatches.length <= 2) return
    commitSwatches(doc.swatches.filter((s) => s.id !== id))
  }

  function moveSwatch(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= doc.swatches.length) return
    const next = cloneSwatches(doc.swatches)
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item!)
    commitSwatches(next)
  }

  function reorderSwatch(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return
    const next = cloneSwatches(doc.swatches)
    const [item] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, item!)
    commitSwatches(next)
  }

  function insertBetween(index: number) {
    if (doc.swatches.length >= 10) return
    const a = doc.swatches[index]
    const b = doc.swatches[index + 1]
    if (!a || !b) return
    const hex = mixOklab(a.hex, b.hex, 0.5)
    const inserted: Swatch = {
      id: newSwatchId(),
      hex,
      name: describeColor(hex),
      role: "custom",
      locked: false,
    }
    const next = cloneSwatches(doc.swatches)
    next.splice(index + 1, 0, inserted)
    commitSwatches(next)
  }

  function updateSwatch(id: string, patch: Partial<Swatch>) {
    commitSwatches(
      doc.swatches.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      patch.hex !== undefined,
    )
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`Copied ${label}`)
    } catch {
      showToast(`${label}: ${text}`)
    }
  }

  async function refreshLibrary() {
    libraryLoading = true
    try {
      const res = await fetch("/api/styleguides")
      const data = (await res.json()) as {
        ok?: boolean
        docs?: StyleGuideDoc[]
        hubConnected?: boolean
      }
      if (res.ok && data.ok) {
        savedDocs = data.docs ?? []
        hubConnected = Boolean(data.hubConnected)
      }
    } catch {
      // ignore if offline
    } finally {
      libraryLoading = false
    }
  }

  async function saveStyleGuide(asNew = false) {
    saving = true
    try {
      const id = asNew
        ? `styleguide:${(doc.name || "untitled").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`
        : doc.id
      const payload: StyleGuideDoc = { ...doc, id, updatedAt: new Date().toISOString() }
      const res = await fetch(`/api/styleguides/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as { ok?: boolean; doc?: StyleGuideDoc; source?: string }
      if (res.ok && data.ok && data.doc) {
        doc = data.doc
        showToast(data.source === "trellis-hub" ? "Saved to Trellis Hub" : "Saved to local cache")
        await refreshLibrary()
      }
    } catch {
      showToast("Save failed")
    } finally {
      saving = false
    }
  }

  async function deleteStyleGuide(id: string) {
    await fetch(`/api/styleguides/${encodeURIComponent(id)}`, { method: "DELETE" })
    await refreshLibrary()
    showToast("Deleted style guide")
  }

  function loadStyleGuide(item: StyleGuideDoc) {
    doc = {
      ...item,
      swatches: cloneSwatches(item.swatches),
      tags: [...item.tags],
      typography: { ...item.typography },
    }
    history = []
    future = []
    syncUrlHash(doc.swatches)
    drawerOpen = false
    showToast(`Loaded "${item.name}"`)
  }

  function onGlobalKeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null
    const tag = target?.tagName
    const editingText = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable)
    if (e.key === "Escape") {
      pickerSwatchId = null
      exportOpen = false
      drawerOpen = false
      historyOpen = false
      return
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      if (editingText) return
      e.preventDefault()
      if (e.shiftKey) stepForward()
      else stepBack()
      return
    }
    if (editingText || pickerSwatchId || exportOpen || drawerOpen) return
    if (e.key === "ArrowLeft" && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      stepBack()
      return
    }
    if (e.key === "ArrowRight" && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      stepForward()
      return
    }
    if (e.code === "Space") {
      e.preventDefault()
      regenerate()
    }
  }

  onMount(() => {
    const fromUrl = parsePaletteInput(window.location.hash || window.location.pathname)
    if (fromUrl.length >= 2) {
      doc = { ...doc, swatches: fromUrl }
    } else {
      syncUrlHash(doc.swatches)
    }
    void refreshLibrary()
  })
</script>

<svelte:window onkeydown={onGlobalKeydown} />

<div class="studio-shell">
  <header class="topbar">
    <div class="brand-group">
      <div class="logo-mark" aria-hidden="true">
        {#each doc.swatches.slice(0, 5) as s}
          <span style:background={s.hex}></span>
        {/each}
      </div>
      <input
        class="title-input"
        value={doc.name}
        aria-label="Style guide name"
        oninput={(e) => (doc = { ...doc, name: e.currentTarget.value })}
      />
    </div>

    <div class="controls-group">
      <select
        class="toolbar-select"
        aria-label="Harmony mode"
        value={doc.harmony}
        onchange={(e) => (doc = { ...doc, harmony: e.currentTarget.value as HarmonyMode })}
      >
        {#each HARMONY_MODES as h}
          <option value={h.id}>{h.label}</option>
        {/each}
      </select>

      <button type="button" class="generate-btn" onclick={regenerate} title="Generate palette (Spacebar)">
        Generate <kbd>Space</kbd>
      </button>

      <div class="history-wrap">
        <div class="history-stepper" role="group" aria-label="Palette history navigation">
          <button
            type="button"
            class="step-btn"
            disabled={history.length === 0}
            onclick={stepBack}
            aria-label="Previous palette"
            title="Previous palette (← or Ctrl+Z)"
          >
            ←
          </button>
          <button
            type="button"
            class="history-count"
            onclick={() => (historyOpen = !historyOpen)}
            title="Browse palette history ({historyIndex + 1} of {timeline.length})"
          >
            {historyIndex + 1} / {timeline.length}
          </button>
          <button
            type="button"
            class="step-btn"
            disabled={future.length === 0}
            onclick={stepForward}
            aria-label="Next palette"
            title="Next palette (→ or Ctrl+Shift+Z)"
          >
            →
          </button>
        </div>

        {#if historyOpen}
          <div class="history-popover" role="menu" aria-label="Palette timeline">
            <div class="history-popover-head">
              <span>History ({timeline.length})</span>
              <span class="history-hint">← / → keys</span>
            </div>
            <div class="history-list">
              {#each [...timeline].reverse() as entry, revIdx}
                {@const actualIdx = timeline.length - 1 - revIdx}
                <button
                  type="button"
                  class="history-item"
                  class:current={actualIdx === historyIndex}
                  onclick={() => goToHistory(actualIdx)}
                >
                  <span class="history-num">#{actualIdx + 1}</span>
                  <span class="history-strip">
                    {#each entry as sw}
                      <span style:background={sw.hex}></span>
                    {/each}
                  </span>
                  <span class="history-hexes">{entry.map((s) => s.hex.slice(1)).join("-")}</span>
                </button>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </div>

    <div class="right-group">
      <nav class="view-tabs" aria-label="Studio mode">
        <button type="button" class:active={view === "palette"} onclick={() => (view = "palette")}>
          Palette
        </button>
        <button type="button" class:active={view === "styleguide"} onclick={() => (view = "styleguide")}>
          Style Guide
        </button>
        <button type="button" class:active={view === "contrast"} onclick={() => (view = "contrast")}>
          Contrast
        </button>
      </nav>

      <select
        class="toolbar-select cvd-select"
        aria-label="Color-blindness simulation"
        value={cvd}
        onchange={(e) => (cvd = e.currentTarget.value as CvdMode)}
      >
        {#each CVD_MODES as m}
          <option value={m.id}>Vision: {m.label}</option>
        {/each}
      </select>

      <button
        type="button"
        class="toolbar-btn"
        onclick={() =>
          window.open(
            `http://127.0.0.1:19557/?palette=${encodePaletteHash(doc.swatches)}`,
            "_blank",
            "noopener",
          )}
        title="Search Turtle Moodboard by this palette"
      >
        Moodboard ↗
      </button>
      <button type="button" class="toolbar-btn" onclick={() => (exportOpen = true)}>
        Import / Export
      </button>
      <button
        type="button"
        class="toolbar-btn trellis-btn"
        onclick={() => {
          drawerOpen = true
          void refreshLibrary()
        }}
      >
        <span class="hub-dot" class:on={hubConnected}></span>
        Trellis ({savedDocs.length})
      </button>
    </div>
  </header>

  {#if view === "palette"}
    <PaletteColumns
      swatches={doc.swatches}
      {cvd}
      onToggleLock={toggleLock}
      onRemove={removeSwatch}
      onMove={moveSwatch}
      onReorder={reorderSwatch}
      onInsertBetween={insertBetween}
      onPickColor={(s) => (pickerSwatchId = s.id)}
      onUpdateSwatch={updateSwatch}
      onCopy={copyText}
    />
  {:else if view === "styleguide"}
    <StyleGuideView
      {doc}
      {cvd}
      onUpdateMeta={(patch) => (doc = { ...doc, ...patch, updatedAt: new Date().toISOString() })}
      onCopy={copyText}
    />
  {:else}
    <ContrastView swatches={doc.swatches} {cvd} onSetCvd={(m) => (cvd = m)} />
  {/if}

  {#if pickerSwatch}
    <ColorPickerModal
      hex={pickerSwatch.hex}
      name={pickerSwatch.name}
      onChange={(nextHex, nextName) =>
        updateSwatch(pickerSwatch.id, {
          hex: nextHex,
          ...(nextName ? { name: nextName } : {}),
        })}
      onClose={() => (pickerSwatchId = null)}
    />
  {/if}

  {#if exportOpen}
    <ExportModal
      {doc}
      onImport={(swatches) => {
        commitSwatches(swatches)
        showToast(`Imported ${swatches.length} swatches`)
      }}
      onCopy={copyText}
      onClose={() => (exportOpen = false)}
    />
  {/if}

  {#if drawerOpen}
    <TrellisDrawer
      docs={savedDocs}
      activeId={doc.id}
      {hubConnected}
      loading={libraryLoading}
      {saving}
      onSave={() => saveStyleGuide(false)}
      onSaveNew={() => saveStyleGuide(true)}
      onLoad={loadStyleGuide}
      onDelete={deleteStyleGuide}
      onClose={() => (drawerOpen = false)}
    />
  {/if}

  {#if toast}
    <div class="toast" role="status">{toast}</div>
  {/if}
</div>

<style>
  .studio-shell {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    padding: 0.6rem 1rem;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    flex-wrap: wrap;
    z-index: 10;
  }

  .brand-group,
  .controls-group,
  .right-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .logo-mark {
    display: flex;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }

  .logo-mark span {
    flex: 1;
  }

  .title-input {
    background: transparent;
    border: 1px solid transparent;
    border-radius: 7px;
    padding: 0.3rem 0.5rem;
    font-weight: 700;
    font-size: 0.92rem;
    width: 175px;
    outline: none;
  }

  .title-input:hover,
  .title-input:focus {
    background: var(--surface-2);
    border-color: var(--border);
  }

  .toolbar-select,
  .toolbar-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.38rem 0.68rem;
    font-size: 0.8rem;
    font-weight: 500;
  }

  .generate-btn {
    background: var(--fg);
    color: var(--bg);
    border: none;
    border-radius: 8px;
    padding: 0.4rem 0.8rem;
    font-size: 0.8rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .generate-btn kbd {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    padding: 0.08rem 0.35rem;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.14);
  }

  .history-wrap {
    position: relative;
  }

  .history-stepper {
    display: flex;
    align-items: center;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
  }

  .step-btn,
  .history-count {
    background: transparent;
    border: none;
    padding: 0.38rem 0.58rem;
    font-size: 0.8rem;
    font-weight: 600;
  }

  .step-btn:hover:not(:disabled),
  .history-count:hover {
    background: rgba(255, 255, 255, 0.07);
  }

  .step-btn:disabled {
    opacity: 0.32;
    cursor: default;
  }

  .history-count {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    color: var(--muted);
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
    padding: 0.38rem 0.55rem;
  }

  .history-popover {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: 30;
    width: 310px;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    padding: 0.6rem;
    box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55);
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .history-popover-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--muted);
    padding: 0 0.2rem;
  }

  .history-hint {
    font-family: var(--font-mono);
    font-size: 0.68rem;
  }

  .history-list {
    max-height: 280px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .history-item {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.38rem 0.5rem;
    display: grid;
    grid-template-columns: 28px 66px 1fr;
    align-items: center;
    gap: 0.5rem;
    text-align: left;
  }

  .history-item.current {
    border-color: var(--fg);
  }

  .history-num {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--muted);
  }

  .history-strip {
    display: flex;
    height: 16px;
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid var(--border);
  }

  .history-strip span {
    flex: 1;
  }

  .history-hexes {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .view-tabs {
    display: flex;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 2px;
    gap: 2px;
  }

  .view-tabs button {
    background: transparent;
    border: none;
    border-radius: 7px;
    padding: 0.32rem 0.72rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--muted);
  }

  .view-tabs button.active {
    background: var(--surface-2);
    color: var(--fg);
  }

  .trellis-btn {
    display: flex;
    align-items: center;
    gap: 0.42rem;
  }

  .hub-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #f59e0b;
  }

  .hub-dot.on {
    background: #22c55e;
  }

  .toast {
    position: fixed;
    bottom: 1.25rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 60;
    background: var(--fg);
    color: var(--bg);
    padding: 0.48rem 0.95rem;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
  }
</style>
