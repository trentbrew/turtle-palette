import { describe, expect, test } from "bun:test"
import { createStarterSwatches } from "../src/lib/color"
import { historyTimeline, jumpToHistory, pushHistory, stepHistory, type HistoryState } from "../src/lib/history"

function makePaletteWithHex(hex: string) {
  const base = createStarterSwatches()
  base[0]!.hex = hex
  return base
}

describe("palette history navigation", () => {
  test("steps backward and forward with arrow deltas", () => {
    let state: HistoryState = {
      past: [],
      present: makePaletteWithHex("#111111"),
      future: [],
    }
    state = pushHistory(state, makePaletteWithHex("#222222"))
    state = pushHistory(state, makePaletteWithHex("#333333"))

    expect(historyTimeline(state)).toHaveLength(3)
    expect(state.past).toHaveLength(2)
    expect(state.present[0]!.hex).toBe("#333333")

    state = stepHistory(state, -1)
    expect(state.present[0]!.hex).toBe("#222222")
    expect(state.future).toHaveLength(1)

    state = stepHistory(state, -1)
    expect(state.present[0]!.hex).toBe("#111111")
    expect(state.past).toHaveLength(0)

    // Stepping past start is a no-op
    expect(stepHistory(state, -1).present[0]!.hex).toBe("#111111")

    state = stepHistory(state, 1)
    expect(state.present[0]!.hex).toBe("#222222")
  })

  test("jumpToHistory selects any timeline entry and preserves others", () => {
    let state: HistoryState = {
      past: [],
      present: makePaletteWithHex("#111111"),
      future: [],
    }
    state = pushHistory(state, makePaletteWithHex("#222222"))
    state = pushHistory(state, makePaletteWithHex("#333333"))
    state = pushHistory(state, makePaletteWithHex("#444444"))

    state = jumpToHistory(state, 1)
    expect(state.present[0]!.hex).toBe("#222222")
    expect(state.past).toHaveLength(1)
    expect(state.future).toHaveLength(2)
  })
})
