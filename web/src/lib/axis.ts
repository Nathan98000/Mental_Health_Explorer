/** An axis in percent: its ends and its labels, evenly spaced from one end to the other. */
export type Axis = { min: number; max: number; ticks: number[] }

/** The gaps allowed between labels, in percentage points. */
const STEPS = [0.5, 1, 2, 4, 5, 10, 20, 25]
/** Room kept between the data and each end, as a share of the axis. */
const ROOM = 0.015
/** The least an axis spans unless a chart asks for more, as a share of the highest bound (or of its distance from 100%, when that is smaller), so a small change does not fill the chart. */
const MIN_SPAN = 0.25

/**
 * An axis fitted to the data instead of starting at zero: the tightest one between two round numbers with no more than
 * `maxSteps` steps and, of equally tight ones, the one with the fewest labels. Bounds are shares: the ends of the 95%
 * intervals where they are drawn, so the axis is never zoomed in closer than the estimates' own uncertainty; otherwise the
 * estimates themselves, with a larger `minSpan`.
 */
export function fitAxis(lows: number[], highs: number[], maxSteps: number, minSpan = MIN_SPAN): Axis {
  if (!lows.length || !highs.length) return { min: 0, max: 4, ticks: [0, 1, 2, 3, 4] }
  const lo = Math.min(...lows) * 100
  const hi = Math.max(...highs) * 100
  const span = Math.max((hi - lo) * (1 + 2 * ROOM), minSpan * Math.min(hi, 100 - lo))
  const middle = (lo + hi) / 2
  const fits = STEPS.map((step) => {
    // Two steps at least, so there is always a label between the ends.
    const from = Math.min(Math.floor(Math.max(0, middle - span / 2) / step + 1e-9), 100 / step - 2)
    const to = Math.max(Math.ceil(Math.min(100, middle + span / 2) / step - 1e-9), from + 2)
    return { step, from, steps: to - from }
  }).filter((a) => a.steps <= maxSteps)
  const [{ step, from, steps }] = fits.sort((a, b) => a.steps * a.step - b.steps * b.step || Number(a.steps < 3) - Number(b.steps < 3) || a.steps - b.steps)
  return { min: from * step, max: (from + steps) * step, ticks: Array.from({ length: steps + 1 }, (_, i) => (from + i) * step) }
}

/** Axis labels: whole percents, or one decimal on every label when the gaps are half points. */
export function axisLabel(tick: number, axis: Axis): string {
  return `${axis.ticks.every(Number.isInteger) ? tick : tick.toFixed(1)}%`
}
