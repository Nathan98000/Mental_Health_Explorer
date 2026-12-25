import type { Cell } from './data'
import { formatShare } from './format'
import type { VsOverallKind } from './takeaways'

/** Axis ends in percent; the midpoint of each is a whole number too. */
const NICE_MAX = [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100]

/** A cell with an estimate and interval to draw. */
export function reported(cell: Cell | undefined): cell is Cell & { p: number; lo: number; hi: number } {
  return !!cell && !cell.suppressed && cell.p !== null && cell.lo !== null && cell.hi !== null
}

/** The first nice axis maximum, in percent, at or above the largest upper bound (given as shares). */
export function niceMaxPct(highs: number[]): number {
  const top = Math.max(0, ...highs) * 100
  return NICE_MAX.find((m) => m >= top - 1e-9) ?? 100
}

/** Evenly spaced axis labels from 0 to the maximum, in whole percents: three to five steps, or two when nothing else divides. */
export function axisTicks(maxPct: number): number[] {
  const steps = [4, 3, 5].find((n) => maxPct % n === 0) ?? 2
  return Array.from({ length: steps + 1 }, (_, i) => (i * maxPct) / steps)
}

/** True when a level is Higher or Lower than everyone but both round to the same number, e.g. 48% and 48%: both then get one decimal. */
export function roundsAlike(cell: Cell | undefined, overall: Cell | undefined, kind: VsOverallKind | null): boolean {
  return (kind === 'higher' || kind === 'lower') && reported(cell) && reported(overall) && formatShare(cell.p) === formatShare(overall.p)
}

/** The label column of the comparison charts, in rem: room for the longest label on one line, up to a width where the longest ones wrap. */
export function labelColumnRem(labels: string[]): number {
  const longest = Math.max(0, ...labels.map((l) => l.length))
  return Math.min(12.75, Math.max(6, Math.round((longest * 0.49 + 1) * 4) / 4))
}
