<script lang="ts">
  import { bestInkForSurface, contrastRatio, simulateCvd, wcagGrade } from "../lib/color"
  import { CVD_MODES, type CvdMode, type Swatch } from "../lib/types"

  interface Props {
    swatches: Swatch[]
    cvd: CvdMode
    onSetCvd: (mode: CvdMode) => void
  }

  let { swatches, cvd, onSetCvd }: Props = $props()

  let fgIndex = $state(1)
  let bgIndex = $state(0)

  const safeFg = $derived(swatches[Math.min(fgIndex, swatches.length - 1)] ?? swatches[0]!)
  const safeBg = $derived(swatches[Math.min(bgIndex, swatches.length - 1)] ?? swatches[0]!)

  const fgSim = $derived(simulateCvd(safeFg.hex, cvd))
  const bgSim = $derived(simulateCvd(safeBg.hex, cvd))
  const pairRatio = $derived(contrastRatio(safeFg.hex, safeBg.hex))
  const simRatio = $derived(contrastRatio(fgSim, bgSim))
</script>

<div class="contrast-page">
  <section class="pair-tester">
    <div class="pair-controls">
      <h2>WCAG Pair Checker</h2>
      <div class="selectors">
        <label>
          <span>Foreground</span>
          <select bind:value={fgIndex}>
            {#each swatches as s, i}
              <option value={i}>{s.name} ({s.hex})</option>
            {/each}
          </select>
        </label>
        <button
          type="button"
          class="swap-btn"
          onclick={() => {
            const tmp = fgIndex
            fgIndex = bgIndex
            bgIndex = tmp
          }}
        >
          ⇄ Swap
        </button>
        <label>
          <span>Background</span>
          <select bind:value={bgIndex}>
            {#each swatches as s, i}
              <option value={i}>{s.name} ({s.hex})</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="score-row">
        <div class="score-big">
          <strong>{pairRatio}:1</strong>
          <span>{wcagGrade(pairRatio)}</span>
        </div>
        <div class="checks">
          <span class:pass={pairRatio >= 4.5}>Normal Text (4.5:1): {pairRatio >= 4.5 ? "PASS" : "FAIL"}</span>
          <span class:pass={pairRatio >= 3}>Large / UI (3.0:1): {pairRatio >= 3 ? "PASS" : "FAIL"}</span>
          <span class:pass={pairRatio >= 7}>Enhanced AAA (7.0:1): {pairRatio >= 7 ? "PASS" : "FAIL"}</span>
          {#if cvd !== "normal"}
            <span class:pass={simRatio >= 4.5}>Simulated ({cvd}): {simRatio}:1</span>
          {/if}
        </div>
      </div>
    </div>

    <div class="pair-preview" style:background={bgSim} style:color={fgSim}>
      <div class="preview-large">Display Heading 28px SemiBold</div>
      <p class="preview-body">
        Body copy at 15px regular. Good art direction pairs expressive accents with effortless reading
        comfort across surfaces, badges, and long-form documentation.
      </p>
      <div class="preview-mono">TOKEN_PAIR = {safeFg.hex} ON {safeBg.hex}</div>
    </div>
  </section>

  <section class="matrix-section">
    <div class="section-head">
      <h2>Full Contrast Matrix</h2>
      <span class="hint">Click any cell to load into the pair checker above</span>
    </div>
    <div class="matrix-scroll">
      <table class="matrix-table">
        <thead>
          <tr>
            <th>FG \ BG</th>
            {#each swatches as bgS}
              <th>
                <span class="mini-dot" style:background={simulateCvd(bgS.hex, cvd)}></span>
                {bgS.hex}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each swatches as fgS, r}
            <tr>
              <th>
                <span class="mini-dot" style:background={simulateCvd(fgS.hex, cvd)}></span>
                {fgS.hex}
              </th>
              {#each swatches as bgS, c}
                {@const ratio = contrastRatio(fgS.hex, bgS.hex)}
                {@const grade = wcagGrade(ratio)}
                <td>
                  {#if r === c}
                    <span class="self-cell">—</span>
                  {:else}
                    <button
                      type="button"
                      class="cell-btn"
                      class:aaa={grade === "AAA"}
                      class:aa={grade === "AA"}
                      class:large={grade === "AA Large"}
                      class:fail={grade === "Fail"}
                      onclick={() => {
                        fgIndex = r
                        bgIndex = c
                      }}
                    >
                      <span>{ratio}</span>
                      <small>{grade}</small>
                    </button>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="cvd-section">
    <div class="section-head">
      <h2>Color-Blindness Simulation</h2>
      <span class="hint">Click a strip to apply globally across the Palette & Style Guide views</span>
    </div>
    <div class="cvd-grid">
      {#each CVD_MODES as mode}
        <button
          type="button"
          class="cvd-card"
          class:active={cvd === mode.id}
          onclick={() => onSetCvd(mode.id)}
        >
          <div class="cvd-head">
            <strong>{mode.label}</strong>
            <span>{mode.hint}</span>
          </div>
          <div class="cvd-strip">
            {#each swatches as s}
              {@const sim = simulateCvd(s.hex, mode.id)}
              <div class="cvd-swatch" style:background={sim} style:color={bestInkForSurface(sim)}>
                <span>{sim}</span>
              </div>
            {/each}
          </div>
        </button>
      {/each}
    </div>
  </section>
</div>

<style>
  .contrast-page {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .pair-tester {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    gap: 1.25rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1.25rem;
  }

  .pair-controls {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  h2 {
    margin: 0;
    font-size: 0.95rem;
  }

  .selectors {
    display: flex;
    align-items: flex-end;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .selectors label {
    flex: 1;
    min-width: 140px;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-size: 0.76rem;
    color: var(--muted);
  }

  .selectors select {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.45rem 0.6rem;
    font-size: 0.82rem;
  }

  .swap-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.48rem 0.75rem;
    font-size: 0.8rem;
  }

  .score-row {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    flex-wrap: wrap;
  }

  .score-big {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
  }

  .score-big strong {
    font-family: var(--font-mono);
    font-size: 1.9rem;
  }

  .score-big span {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--muted);
  }

  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    font-family: var(--font-mono);
    font-size: 0.73rem;
  }

  .checks span {
    padding: 0.22rem 0.55rem;
    border-radius: 999px;
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
  }

  .checks span.pass {
    background: rgba(34, 197, 94, 0.16);
    color: #86efac;
  }

  .pair-preview {
    border-radius: 12px;
    padding: 1.25rem;
    border: 1px solid var(--border-strong);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.65rem;
  }

  .preview-large {
    font-size: 1.45rem;
    font-weight: 700;
  }

  .preview-body {
    margin: 0;
    font-size: 0.92rem;
    line-height: 1.5;
  }

  .preview-mono {
    font-family: var(--font-mono);
    font-size: 0.76rem;
    opacity: 0.82;
  }

  .matrix-section,
  .cvd-section {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .hint {
    font-size: 0.78rem;
    color: var(--muted);
  }

  .matrix-scroll {
    overflow-x: auto;
  }

  .matrix-table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--font-mono);
    font-size: 0.76rem;
  }

  .matrix-table th,
  .matrix-table td {
    padding: 0.4rem;
    text-align: center;
  }

  .matrix-table th {
    color: var(--muted);
    font-weight: 600;
    white-space: nowrap;
  }

  .mini-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 999px;
    margin-right: 0.3rem;
    border: 1px solid var(--border-strong);
    vertical-align: middle;
  }

  .cell-btn {
    width: 100%;
    min-width: 72px;
    border-radius: 8px;
    border: 1px solid transparent;
    padding: 0.35rem 0.45rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.1rem;
  }

  .cell-btn small {
    font-size: 0.65rem;
    opacity: 0.85;
  }

  .cell-btn.aaa {
    background: rgba(34, 197, 94, 0.22);
    color: #bbf7d0;
  }

  .cell-btn.aa {
    background: rgba(56, 189, 248, 0.18);
    color: #bae6fd;
  }

  .cell-btn.large {
    background: rgba(250, 204, 21, 0.16);
    color: #fef08a;
  }

  .cell-btn.fail {
    background: rgba(239, 68, 68, 0.12);
    color: #fca5a5;
  }

  .self-cell {
    color: var(--muted);
  }

  .cvd-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 0.85rem;
  }

  .cvd-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 0.75rem;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .cvd-card.active {
    border-color: var(--fg);
    box-shadow: 0 0 0 1px var(--fg);
  }

  .cvd-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
    font-size: 0.82rem;
  }

  .cvd-head span {
    font-size: 0.72rem;
    color: var(--muted);
  }

  .cvd-strip {
    display: flex;
    height: 44px;
    border-radius: 8px;
    overflow: hidden;
  }

  .cvd-swatch {
    flex: 1;
    display: grid;
    place-items: center;
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 600;
  }

  @media (max-width: 820px) {
    .pair-tester {
      grid-template-columns: 1fr;
    }
  }
</style>
