import { isSuicideMeasure, type Indicator } from '../lib/catalog'

/**
 * What the measure means, right under the title of a Trends page. Suicide measures leave it out: their titles are already
 * plain, and the survey's exact wording is kept for "About this measure" on Explore.
 */
export function MeasureDefinition({ indicator }: { indicator: Pick<Indicator, 'id' | 'definition'> }) {
  return isSuicideMeasure(indicator.id) ? null : <p className="m-0 mt-2 max-w-3xl text-sm text-ink-2 sm:text-base" data-testid="measure-definition">{indicator.definition}</p>
}
