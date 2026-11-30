<script lang="ts">
  import type { StyleGuideDoc } from "../lib/types"

  interface Props {
    docs: StyleGuideDoc[]
    activeId: string
    hubConnected: boolean
    loading: boolean
    saving: boolean
    onSave: () => void
    onSaveNew: () => void
    onLoad: (doc: StyleGuideDoc) => void
    onDelete: (id: string) => void
    onClose: () => void
  }

  let {
    docs,
    activeId,
    hubConnected,
    loading,
    saving,
    onSave,
    onSaveNew,
    onLoad,
    onDelete,
    onClose,
  }: Props = $props()
</script>

<div
  class="drawer-backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose()
  }}
>
  <aside class="drawer" aria-label="Trellis Style Guides">
    <header class="drawer-head">
      <div>
        <h2>Trellis Style Guides</h2>
        <span class="status-pill" class:connected={hubConnected}>
          {hubConnected ? "Trellis Hub Connected" : "Local Cache Mode"}
        </span>
      </div>
      <button type="button" class="close-btn" onclick={onClose}>Close</button>
    </header>

    <div class="save-actions">
      <button type="button" class="primary-btn" disabled={saving} onclick={onSave}>
        {saving ? "Saving..." : "Save Current"}
      </button>
      <button type="button" class="secondary-btn" disabled={saving} onclick={onSaveNew}>
        Save as New
      </button>
    </div>

    <div class="list-wrap">
      {#if loading}
        <p class="empty">Loading saved style guides...</p>
      {:else if docs.length === 0}
        <p class="empty">
          No saved StyleGuide entities yet. Save the current direction to model it in Trellis.
        </p>
      {:else}
        {#each docs as item (item.id)}
          <div class="doc-card" class:active={item.id === activeId}>
            <button type="button" class="doc-main" onclick={() => onLoad(item)}>
              <div class="doc-strip">
                {#each item.swatches as s}
                  <span style:background={s.hex}></span>
                {/each}
              </div>
              <div class="doc-title-row">
                <strong>{item.name}</strong>
                <span class="doc-id">{item.id}</span>
              </div>
              {#if item.direction}
                <p class="doc-desc">{item.direction}</p>
              {/if}
              {#if item.tags.length > 0}
                <div class="doc-tags">
                  {#each item.tags as tag}
                    <span>#{tag}</span>
                  {/each}
                </div>
              {/if}
            </button>
            <div class="doc-foot">
              <span class="time">{new Date(item.updatedAt).toLocaleDateString()}</span>
              <button type="button" class="del-btn" onclick={() => onDelete(item.id)}>Delete</button>
            </div>
          </div>
        {/each}
      {/if}
    </div>
  </aside>
</div>

<style>
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(8, 9, 12, 0.52);
    backdrop-filter: blur(3px);
    display: flex;
    justify-content: flex-end;
  }

  .drawer {
    width: min(400px, 100%);
    height: 100%;
    background: var(--surface);
    border-left: 1px solid var(--border-strong);
    padding: 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .drawer-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
  }

  h2 {
    margin: 0 0 0.35rem;
    font-size: 1rem;
  }

  .status-pill {
    display: inline-block;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    padding: 0.16rem 0.5rem;
    border-radius: 999px;
    background: rgba(250, 204, 21, 0.14);
    color: #fde68a;
  }

  .status-pill.connected {
    background: rgba(34, 197, 94, 0.16);
    color: #86efac;
  }

  .close-btn,
  .secondary-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.4rem 0.75rem;
    font-size: 0.8rem;
  }

  .save-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  .primary-btn {
    background: var(--fg);
    color: var(--bg);
    border: none;
    border-radius: 8px;
    padding: 0.45rem 0.75rem;
    font-size: 0.82rem;
    font-weight: 700;
  }

  .list-wrap {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .empty {
    color: var(--muted);
    font-size: 0.84rem;
    line-height: 1.5;
  }

  .doc-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }

  .doc-card.active {
    border-color: var(--fg);
  }

  .doc-main {
    width: 100%;
    background: transparent;
    border: none;
    padding: 0.7rem;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .doc-strip {
    display: flex;
    height: 22px;
    border-radius: 6px;
    overflow: hidden;
  }

  .doc-strip span {
    flex: 1;
  }

  .doc-title-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .doc-id {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    color: var(--muted);
  }

  .doc-desc {
    margin: 0;
    font-size: 0.78rem;
    color: var(--muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .doc-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    font-size: 0.7rem;
    color: var(--muted);
  }

  .doc-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.7rem;
    border-top: 1px solid var(--border);
    font-size: 0.72rem;
    color: var(--muted);
  }

  .del-btn {
    background: transparent;
    border: none;
    color: #fca5a5;
    font-size: 0.72rem;
    padding: 0;
  }
</style>
