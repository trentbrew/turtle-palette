import type { Swatch } from "./types"

export interface HistoryState {
  past: Swatch[][]
  present: Swatch[]
  future: Swatch[][]
}

export function cloneSwatches(list: Swatch[]): Swatch[] {
  return list.map((s) => ({ ...s }))
}

export function pushHistory(state: HistoryState, next: Swatch[], maxPast = 40): HistoryState {
  return {
    past: [...state.past.slice(-(maxPast - 1)), cloneSwatches(state.present)],
    present: cloneSwatches(next),
    future: [],
  }
}

export function historyTimeline(state: HistoryState): Swatch[][] {
  return [...state.past, state.present, ...state.future]
}

export function jumpToHistory(state: HistoryState, index: number): HistoryState {
  const timeline = historyTimeline(state)
  if (index < 0 || index >= timeline.length || index === state.past.length) {
    return state
  }
  return {
    past: timeline.slice(0, index).map(cloneSwatches),
    present: cloneSwatches(timeline[index]!),
    future: timeline.slice(index + 1).map(cloneSwatches),
  }
}

export function stepHistory(state: HistoryState, delta: -1 | 1): HistoryState {
  return jumpToHistory(state, state.past.length + delta)
}
