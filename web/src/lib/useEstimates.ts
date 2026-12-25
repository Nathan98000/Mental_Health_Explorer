import { loadEstimates, type Cohort, type EstimateShard } from './data'
import { useResource, type Resource } from './useResource'

/** One measure's estimates. */
export function useEstimate(cohort: Cohort, indicator: string): Resource<EstimateShard> {
  return useResource(`${cohort}/${indicator}`, () => loadEstimates(cohort, indicator))
}

/** Several measures' estimates, keyed by indicator id. */
export function useEstimates(cohort: Cohort, indicators: readonly string[]): Resource<Record<string, EstimateShard>> {
  return useResource(`${cohort}/${indicators.join(',')}`, async () => {
    const shards = await Promise.all(indicators.map((id) => loadEstimates(cohort, id)))
    return Object.fromEntries(shards.map((shard) => [shard.indicator, shard]))
  })
}
