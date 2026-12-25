/**
 * Typed loader for the data files served from public/data/, which scripts/sync-data.mjs writes from the pipeline's outputs in
 * ../data (the estimates without what no page reads, see scripts/trim-estimates.mjs). Every fetch is cached in memory for the
 * life of the page.
 */
import { SURVEY_YEARS, type Catalog } from './catalog'

export type Cohort = 'teen' | 'young_adult'

/** Column-wise: one entry per year for everyone (group null) and for every level of every group. */
export type EstimateCells = {
  year: number[]
  group: (string | null)[]
  level: (string | null)[]
  p: (number | null)[]
  /** The 95% confidence interval. */
  lo: (number | null)[]
  hi: (number | null)[]
  suppressed: boolean[]
  reason: (string | null)[]
}

/** Column-wise: everyone's estimate in one year against another; the difference is the later year minus the earlier one. */
export type TrendTests = {
  year_a: number[]
  year_b: number[]
  diff: (number | null)[]
  p_value: (number | null)[]
}

/** Whether a group's levels differ in one year, and each level against everyone, in the order of `levels`. */
export type GroupTest = {
  year: number
  group: string
  levels: string[]
  overall_significant: boolean
  vs_overall: { diff: (number | null)[]; p_value: (number | null)[] }
}

export type EstimateShard = {
  cohort: Cohort
  indicator: string
  years: number[]
  cells: EstimateCells
  trend_tests: TrendTests
  group_tests: GroupTest[]
}

export type Cell = {
  p: number | null
  lo: number | null
  hi: number | null
  suppressed: boolean
  reason: string | null
}

export type TrendTest = { diff: number; pValue: number }

export type YearAvailability = { collected: boolean; n_valid: number }
export type Availability = Record<string, Record<string, Record<string, YearAvailability>>>

const cache = new Map<string, Promise<unknown>>()

/** Fetch a JSON file once; a failed fetch is forgotten so it can be retried. */
export function loadJson<T>(url: string): Promise<T> {
  const hit = cache.get(url)
  if (hit) return hit as Promise<T>
  const pending = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`)
      return (await response.json()) as T
    })
    .catch((error: unknown) => {
      cache.delete(url)
      throw error
    })
  cache.set(url, pending)
  return pending
}

/** Forget every cached file (tests). */
export function clearCache(): void {
  cache.clear()
}

export function dataUrl(name: string): string {
  return `${import.meta.env.BASE_URL}data/${name}`
}

export function estimatesUrl(cohort: Cohort, indicator: string): string {
  return dataUrl(`estimates/${cohort}/${indicator}.json`)
}

export function loadEstimates(cohort: Cohort, indicator: string): Promise<EstimateShard> {
  return loadJson<EstimateShard>(estimatesUrl(cohort, indicator))
}

export function loadCatalog(): Promise<Catalog> {
  return loadJson<Catalog>(dataUrl('catalog.json'))
}

export function loadAvailability(): Promise<Availability> {
  return loadJson<Availability>(dataUrl('availability.json'))
}

/** The cell for everyone (group null) or for one level of a group in a year, suppressed or not. */
export function findCell(shard: EstimateShard, year: number, group: string | null = null, level: string | null = null): Cell | undefined {
  const c = shard.cells
  const i = c.year.findIndex((y, k) => y === year && c.group[k] === group && c.level[k] === level)
  return i < 0 ? undefined : { p: c.p[i], lo: c.lo[i], hi: c.hi[i], suppressed: c.suppressed[i], reason: c.reason[i] }
}

export type YearPoint = { year: number; cell: Cell }

/** Everyone's cell in each year the measure was asked, in year order, suppressed ones included. */
export function seriesByYear(shard: EstimateShard): YearPoint[] {
  return [...shard.years]
    .sort((a, b) => a - b)
    .flatMap((year) => {
      const cell = findCell(shard, year)
      return cell ? [{ year, cell }] : []
    })
}

/** The test of everyone's estimate in one year against an earlier one, or null when it could not be tested. */
export function trendTest(shard: EstimateShard, yearA: number, yearB: number): TrendTest | null {
  const t = shard.trend_tests
  const i = t.year_a.findIndex((a, k) => a === yearA && t.year_b[k] === yearB)
  if (i < 0) return null
  const [diff, pValue] = [t.diff[i], t.p_value[i]]
  return diff === null || pValue === null ? null : { diff, pValue }
}

export type VsOverall = { overallSignificant: boolean; diff: number | null; pValue: number | null }

/** A level's difference from everyone, to be read only when the group test is significant. */
export function vsOverall(shard: EstimateShard, year: number, group: string, level: string): VsOverall | null {
  const test = shard.group_tests.find((g) => g.year === year && g.group === group)
  const i = test ? test.levels.indexOf(level) : -1
  return test && i >= 0 ? { overallSignificant: test.overall_significant, diff: test.vs_overall.diff[i], pValue: test.vs_overall.p_value[i] } : null
}

/** Survey years in which an indicator was not collected. */
export function gapYears(collectedYears: readonly number[], allYears: readonly number[] = SURVEY_YEARS): number[] {
  return allYears.filter((y) => !collectedYears.includes(y))
}
