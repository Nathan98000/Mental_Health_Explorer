/** Assemble the explorer's estimate card from a shard and the URL state (pure; see takeaways.ts for wording). */
import { cohortInfo, EXPLORE_YEAR, firstYear, withUniverse, type Catalog } from './catalog'
import { findCell, trendTest, type Cell, type EstimateShard } from './data'
import type { ExploreState } from './routes'
import { takeaway, type ChangeInput } from './takeaways'

export type ExploreSummary = { cell: Cell | undefined; population: string; sentences: string[] }

/** Everyone in the cohort who was asked, in EXPLORE_YEAR, with the change since the measure's first year. */
export function exploreSummary(catalog: Catalog, shard: EstimateShard, state: Pick<ExploreState, 'cohort' | 'indicator'>): ExploreSummary {
  const { cohort, indicator } = state
  const population = withUniverse(cohortInfo(catalog, cohort).phrase, indicator)
  const cell = findCell(shard, String(EXPLORE_YEAR))
  if (!cell) return { cell, population, sentences: [] }
  if (cell.suppressed || cell.p === null) return { cell, population, sentences: takeaway({ suppressed: true, reason: cell.reason, level: null }) }

  let change: ChangeInput | null = null
  const first = firstYear(indicator)
  const prior = first < EXPLORE_YEAR ? findCell(shard, String(first)) : undefined
  if (prior && !prior.suppressed && prior.p !== null) {
    const test = trendTest(shard, null, null, first, EXPLORE_YEAR)
    change = { priorP: prior.p, priorYear: first, diff: test?.diff ?? null, pValue: test?.pValue ?? null, p: cell.p }
  }
  return { cell, population, sentences: takeaway({ suppressed: false, level: { p: cell.p, lo: cell.lo, hi: cell.hi, population, phrase: indicator.phrase }, change }) }
}
