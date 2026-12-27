/** Assemble the explorer's estimate card from a shard and the URL state (pure; see takeaways.ts for wording). */
import { cohortInfo, EXPLORE_YEAR, withUniverse, type Catalog } from './catalog'
import { findCell, type Cell, type EstimateShard } from './data'
import type { ExploreState } from './routes'
import { takeaway } from './takeaways'

export type ExploreSummary = { cell: Cell; population: string; sentence: string }

/** Everyone in the cohort who was asked, in EXPLORE_YEAR; null when the shard has no such estimate. */
export function exploreSummary(catalog: Catalog, shard: EstimateShard, state: Pick<ExploreState, 'cohort' | 'indicator'>): ExploreSummary | null {
  const { cohort, indicator } = state
  const info = cohortInfo(catalog, cohort)
  const population = withUniverse(info.phrase, indicator)
  const cell = findCell(shard, EXPLORE_YEAR)
  if (!cell) return null
  // The card names a measure's own population in full right under the number, so the sentence after it need not.
  const who = indicator.universe_phrase ? `these ${info.people}` : population
  const level = cell.p === null ? null : { p: cell.p, lo: cell.lo, hi: cell.hi, population: who, phrase: indicator.phrase }
  return { cell, population, sentence: takeaway({ suppressed: cell.suppressed, reason: cell.reason, level }) }
}
