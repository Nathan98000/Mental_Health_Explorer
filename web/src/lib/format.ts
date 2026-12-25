/** Format a proportion (0–1) as a percentage string, e.g. 0.1484 -> "15%". */
export function formatPct(p: number, digits = 0): string {
  return `${(p * 100).toFixed(digits)}%`
}

/** Format a confidence interval as "13.8% to 16.0%". */
export function formatRange(lo: number, hi: number, digits = 1): string {
  return `${formatPct(lo, digits)} to ${formatPct(hi, digits)}`
}

/** "1 in N" is used only from this share up (5%)... */
const ONE_IN_N_MIN = 0.05
/** ...and only when it is within this many points of the estimate (2), so 28% is never called "1 in 4". */
const ONE_IN_N_MAX_GAP = 0.02

/**
 * Express a proportion as "1 in N" for plain-language takeaways, or null when that would misstate it:
 * above one half, below 5%, or more than 2 points away from the nearest "1 in N".
 */
export function oneInN(p: number): string | null {
  if (!(p >= ONE_IN_N_MIN) || p > 0.5) return null
  const n = Math.round(1 / p)
  return Math.abs(1 / n - p) <= ONE_IN_N_MAX_GAP + 1e-9 ? `1 in ${n}` : null
}

/** Format a count with thousands separators, e.g. 10917 -> "10,917". */
export function formatCount(n: number): string {
  return n.toLocaleString('en-US')
}

/** Estimated number of people, e.g. 3720000 -> "3.7 million", 720000 -> "720,000". */
export function formatPeople(pop: number): string {
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(1).replace(/\.0$/, '')} million`
  return formatCount(pop)
}

/** A difference between two proportions in percentage points, e.g. -0.057 -> "−5.7 points". */
export function formatPoints(diff: number, digits = 1): string {
  const value = Math.abs(diff * 100).toFixed(digits)
  const sign = diff < 0 ? '−' : diff > 0 ? '+' : ''
  return `${sign}${value} points`
}

/** The one rounding rule for lay-facing values: whole percents from 10% up (9.95% and above), one decimal below, e.g. 0.148 -> "15%", 0.058 -> "5.8%". */
export function formatShare(p: number): string {
  return p * 100 >= 9.95 ? formatPct(p, 0) : formatPct(p, 1)
}

/** Two values side by side under the same rule; if they would read the same, both get one decimal, e.g. (0.343, 0.338) -> ["34.3%", "33.8%"]. */
export function formatSharePair(a: number, b: number): [string, string] {
  const pair: [string, string] = [formatShare(a), formatShare(b)]
  return pair[0] === pair[1] ? [formatPct(a, 1), formatPct(b, 1)] : pair
}

/** A date in words, e.g. "2026-09-23" -> "September 23, 2026", read as a local date so no time zone moves it a day. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}
