import type { Cell } from './data'
import { formatShare } from './format'
import type { VsOverallKind } from './takeaways'

/** A cell with an estimate and interval to draw. */
export function reported(cell: Cell | undefined): cell is Cell & { p: number; lo: number; hi: number } {
  return !!cell && !cell.suppressed && cell.p !== null && cell.lo !== null && cell.hi !== null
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
