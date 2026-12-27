/**
 * Plain-language takeaways. Pure functions: the callers look up the numbers and tests, these
 * only decide the wording. Change and difference wording is used only when the test says so;
 * nothing here is causal or alarming.
 */
import { formatPct, formatShare, formatSharePair, oneInN } from './format'

export const SIGNIFICANCE = 0.05
export const SUPPRESSED_TAKEAWAY = 'Not enough responses to report this reliably.'
export const IMPRECISE_TAKEAWAY = 'This estimate is too imprecise to report reliably.'
export const SAME_ANSWER_TAKEAWAY = "Everyone surveyed in this group gave the same answer, so this can't be estimated reliably."

export type SuppressionKind = 'few' | 'imprecise' | 'same answer'

/** Why a cell is not shown, from the reason in the data: too imprecise, an estimate of 0% or 100%, or (the default) too few responses. */
export function suppressionKind(reason: string | null | undefined): SuppressionKind {
  if (reason && /imprecise/i.test(reason)) return 'imprecise'
  if (reason && /0% or 100%/.test(reason)) return 'same answer'
  return 'few'
}

const SUPPRESSION_NOTES: Record<SuppressionKind, string> = { few: SUPPRESSED_TAKEAWAY, imprecise: IMPRECISE_TAKEAWAY, 'same answer': SAME_ANSWER_TAKEAWAY }

/** The note for a cell that is not shown. */
export function suppressedTakeaway(reason: string | null | undefined): string {
  return SUPPRESSION_NOTES[suppressionKind(reason)]
}

/** A 95% interval is "wide" when it spans at least this many points (10)... */
export const WIDE_INTERVAL_POINTS = 0.1
/** ...or its upper end is at least this many times its lower end (3). */
export const WIDE_INTERVAL_RATIO = 3

/** The one rule for an imprecise estimate: hi − lo ≥ 0.10 or hi / lo ≥ 3. False when either end is missing. */
export function isWideInterval(lo: number | null | undefined, hi: number | null | undefined): boolean {
  if (lo === null || lo === undefined || hi === null || hi === undefined) return false
  return hi - lo >= WIDE_INTERVAL_POINTS || (lo <= 0 ? hi > 0 : hi / lo >= WIDE_INTERVAL_RATIO)
}

export type LevelInput = {
  p: number
  /** 95% interval; when it is wide the sentence gives the range instead of "1 in N". */
  lo?: number | null
  hi?: number | null
  /** Population wording from the catalog, e.g. "teens ages 12–17" or "female teens ages 12–17". */
  population: string
  /** Indicator phrase from the catalog, e.g. "had a major depressive episode in the past year". */
  phrase: string
}

/**
 * "About 1 in 7 teens ages 12–17 had a major depressive episode in the past year." when "1 in N" is close to the
 * estimate (see oneInN), otherwise the percentage leads: "31% of young adults ages 18–25 …" The card gives the number and the year.
 * A wide interval gives the range instead, both ends with one decimal like every interval: "Between 2.1% and 15.2% of …"
 */
export function levelSentence({ p, lo, hi, population, phrase }: LevelInput): string {
  if (isWideInterval(lo, hi)) return `Between ${formatPct(lo as number, 1)} and ${formatPct(hi as number, 1)} of ${population} ${phrase}.`
  const ratio = oneInN(p)
  return `${ratio ? `About ${ratio}` : `${formatShare(p)} of`} ${population} ${phrase}.`
}

export type ChangeKind = 'fell' | 'rose' | 'same'

/** Direction of a year-vs-year change when the test is significant, "same" otherwise, null when not testable. */
export function changeKind(diff: number | null | undefined, pValue: number | null | undefined): ChangeKind | null {
  if (diff === null || diff === undefined || pValue === null || pValue === undefined) return null
  if (pValue < SIGNIFICANCE) return diff < 0 ? 'fell' : 'rose'
  return 'same'
}

/** The change line on an overview tile: "↓ Down from 21% in 2021", "↑ Up from 5% in 2022", "About the same as in 2021" (the tile's chart labels both values). */
export function tileChange(kind: ChangeKind, priorP: number, priorYear: number, latestP: number): string {
  const [prior] = formatSharePair(priorP, latestP)
  if (kind === 'fell') return `↓ Down from ${prior} in ${priorYear}`
  if (kind === 'rose') return `↑ Up from ${prior} in ${priorYear}`
  return `About the same as in ${priorYear}`
}

export type VsOverallKind = 'higher' | 'lower' | 'similar'

/** "higher" or "lower" only when the group test and this level's test are both significant; "similar" otherwise; null when the level was not tested. */
export function vsOverallKind(overallSignificant: boolean, diff: number | null | undefined, pValue: number | null | undefined): VsOverallKind | null {
  if (diff === null || diff === undefined || pValue === null || pValue === undefined) return null
  if (overallSignificant && pValue < SIGNIFICANCE) return diff > 0 ? 'higher' : 'lower'
  return 'similar'
}

/**
 * Why a label and the drawn 95% interval seem to disagree, or null when they do not. The interval is the group's own, and the
 * label comes from the tests against everyone, so a bar can cross the line and still be Higher or Lower, or miss it and be Similar.
 */
export function intervalNote(kind: VsOverallKind | null, lo: number, hi: number, overall: number, versus: string): string | null {
  if (!kind) return null
  const crosses = lo <= overall && overall <= hi
  if (kind === 'similar') return crosses ? null : `The bar misses the line, but taken together the statistical tests don't show a clear difference from ${versus}.`
  return crosses ? `The bar crosses the line, but a direct test against ${versus} shows a difference.` : null
}

export type TakeawayInput = {
  suppressed: boolean
  /** The cell's suppression reason, for the wording of the note. */
  reason?: string | null
  level: LevelInput | null
}

/** The sentence on an estimate card. */
export function takeaway({ suppressed, reason, level }: TakeawayInput): string {
  return suppressed || !level ? suppressedTakeaway(reason) : levelSentence(level)
}
