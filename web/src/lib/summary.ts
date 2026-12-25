/** Assemble the explorer's estimate card from a shard and the URL state (pure; see takeaways.ts for wording). */
import { cohortInfo, EXPLORE_YEAR, withUniverse, type Catalog } from './catalog'
import { findCell, type Cell, type EstimateShard } from './data'
import type { ExploreState } from './routes'
import { takeaway } from './takeaways'

export type ExploreSummary = { cell: Cell; population: string; sentence: string }

/** Everyone in the cohort who was asked, in EXPLORE_YEAR; null when the shard has no such estimate. */
export function exploreSummary(catalog: Catalog, shard: EstimateShard, state: Pick<ExploreState, 'cohort' | 'indicator'>): ExploreSummary | null {
  const { cohort, indicator } = state
  const population = withUniverse(cohortInfo(catalog, cohort).phrase, indicator)
  const cell = findCell(shard, String(EXPLORE_YEAR))
  if (!cell) return null
  const level = cell.p === null ? null : { p: cell.p, lo: cell.lo, hi: cell.hi, population, phrase: indicator.phrase }
  return { cell, population, sentence: takeaway({ suppressed: cell.suppressed, reason: cell.reason, level }) }
}
