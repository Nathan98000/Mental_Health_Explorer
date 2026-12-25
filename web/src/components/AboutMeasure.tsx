import type { Indicator } from '../lib/catalog'

/**
 * What the measure means, at the bottom of its Explore and Trends pages. The same two columns as the choices and charts
 * above it, so the text lines up with the charts. The negative margin takes back most of the footer's, leaving the same
 * space below the text as above it.
 */
export function AboutMeasure({ indicator }: { indicator: Indicator }) {
  return (
    <section className="-mb-12 mt-10 grid gap-x-10 gap-y-2 border-t border-line pt-8 sm:mt-12 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-baseline" aria-labelledby="about-measure">
      <h2 id="about-measure" className="m-0 font-display text-h2 font-bold text-ink">About this measure</h2>
      <div className="min-w-0 max-w-[46rem] lg:max-w-none">
        <p className="m-0 text-pretty text-ink lg:text-balance lg:text-base">{indicator.definition}</p>
        {indicator.caveats.length ? (
          <ul className="mt-2 mb-0 list-disc space-y-1 pl-5 text-sm text-ink-2">
            {indicator.caveats.map((c) => (
              <li key={c} className="text-pretty">{c}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
