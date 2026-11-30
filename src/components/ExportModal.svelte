<script lang="ts">
  import {
    exportColorsToml,
    exportCssVariables,
    exportStyleGuideJson,
    exportTailwindV4,
    parsePaletteInput,
    toCoolorsUrl,
  } from "../lib/export"
  import type { StyleGuideDoc, Swatch } from "../lib/types"

  interface Props {
    doc: StyleGuideDoc
    onImport: (swatches: Swatch[]) => void
    onCopy: (text: string, label: string) => void
    onClose: () => void
  }

  let { doc, onImport, onCopy, onClose }: Props = $props()

  type FormatId = "css-oklch" | "css-hex" | "tailwind" | "toml" | "trellis-json"
  let format = $state<FormatId>("css-oklch")
  let importText = $state("")

  const parsedImport = $derived(parsePaletteInput(importText))
  const coolorsUrl = $derived(toCoolorsUrl(doc.swatches))

  const output = $derived.by(() => {
    switch (format) {
      case "css-oklch":
        return exportCssVariables(doc, true)
      case "css-hex":
        return exportCssVariables(doc, false)
      case "tailwind":
        return exportTailwindV4(doc)
      case "toml":
        return exportColorsToml(doc)
      case "trellis-json":
        return exportStyleGuideJson(doc)
    }
  })

  function downloadCurrent() {
    const extMap: Record<FormatId, string> = {
      "css-oklch": "css",
      "css-hex": "css",
      tailwind: "css",
      toml: "toml",
      "trellis-json": "json",
    }
    const slug = (doc.name || "palette")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${slug || "palette"}.${extMap[format]}`
    a.click()
    URL.revokeObjectURL(url)
  }
</script>

<div
  class="backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose()
  }}
>
  <div class="modal-card" role="dialog" aria-label="Import and Export">
    <header class="modal-head">
      <h2>Import & Export</h2>
      <button type="button" class="close-btn" onclick={onClose}>Close</button>
    </header>

    <section class="section">
      <div class="row-head">
        <strong>Import Coolors URL or Hex List</strong>
      </div>
      <div class="import-row">
        <input
          bind:value={importText}
          placeholder="Paste https://coolors.co/264653-2a9d8f-e9c46a-f4a261-e76f51 or #hex list..."
        />
        <button
          type="button"
          class="primary-btn"
          disabled={parsedImport.length < 2}
          onclick={() => {
            onImport(parsedImport)
            onClose()
          }}
        >
          Apply ({parsedImport.length})
        </button>
      </div>
      {#if parsedImport.length > 0}
        <div class="preview-strip">
          {#each parsedImport as s}
            <div class="preview-chip" style:background={s.hex} title={s.hex}></div>
          {/each}
        </div>
      {/if}
    </section>

    <section class="section">
      <div class="row-head">
        <strong>Shareable Coolors URL</strong>
        <button type="button" class="mini-btn" onclick={() => onCopy(coolorsUrl, "Coolors URL")}>
          Copy URL
        </button>
      </div>
      <div class="url-box">{coolorsUrl}</div>
    </section>

    <section class="section">
      <div class="format-tabs">
        <button type="button" class:active={format === "css-oklch"} onclick={() => (format = "css-oklch")}>
          CSS (OKLCH)
        </button>
        <button type="button" class:active={format === "css-hex"} onclick={() => (format = "css-hex")}>
          CSS (Hex)
        </button>
        <button type="button" class:active={format === "tailwind"} onclick={() => (format = "tailwind")}>
          Tailwind v4
        </button>
        <button type="button" class:active={format === "toml"} onclick={() => (format = "toml")}>
          colors.toml
        </button>
        <button
          type="button"
          class:active={format === "trellis-json"}
          onclick={() => (format = "trellis-json")}
        >
          Trellis JSON
        </button>
      </div>

      <pre class="code-box">{output}</pre>

      <div class="export-actions">
        <button type="button" class="mini-btn" onclick={downloadCurrent}>Download File</button>
        <button type="button" class="primary-btn" onclick={() => onCopy(output, "Export snippet")}>
          Copy Snippet
        </button>
      </div>
    </section>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(8, 9, 12, 0.6);
    backdrop-filter: blur(4px);
    display: grid;
    place-items: center;
    padding: 1rem;
  }

  .modal-card {
    width: min(680px, 100%);
    max-height: 90vh;
    overflow-y: auto;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 16px;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  h2 {
    margin: 0;
    font-size: 1rem;
  }

  .close-btn,
  .mini-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.38rem 0.75rem;
    font-size: 0.8rem;
  }

  .primary-btn {
    background: var(--fg);
    color: var(--bg);
    border: none;
    border-radius: 8px;
    padding: 0.42rem 0.85rem;
    font-size: 0.8rem;
    font-weight: 700;
  }

  .primary-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .section {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .row-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.82rem;
  }

  .import-row {
    display: flex;
    gap: 0.5rem;
  }

  .import-row input {
    flex: 1;
    min-width: 0;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.5rem 0.7rem;
    font-family: var(--font-mono);
    font-size: 0.8rem;
  }

  .preview-strip {
    display: flex;
    height: 18px;
    border-radius: 6px;
    overflow: hidden;
  }

  .preview-chip {
    flex: 1;
  }

  .url-box {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.5rem 0.7rem;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    color: var(--muted);
    overflow-x: auto;
    white-space: nowrap;
  }

  .format-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .format-tabs button {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.35rem 0.65rem;
    font-size: 0.78rem;
    color: var(--muted);
  }

  .format-tabs button.active {
    background: var(--surface-2);
    color: var(--fg);
    border-color: var(--border-strong);
  }

  .code-box {
    margin: 0;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.85rem;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    line-height: 1.5;
    max-height: 240px;
    overflow: auto;
  }

  .export-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
</style>
