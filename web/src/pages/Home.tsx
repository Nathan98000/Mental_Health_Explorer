import { Link, useSearchParams } from 'react-router'
import { CohortSwitcher } from '../components/CohortSwitcher'
import { HeadlineTile, type TileTrend } from '../components/HeadlineTile'
import { Loading, LoadError } from '../components/Status'
import { cohortInfo, findIndicator, type Catalog } from '../lib/catalog'
import { seriesByYear, trendTest, type Cohort, type EstimateShard } from '../lib/data'
import { HEADLINE_NAMES, HEADLINES, SUBSET_OF } from '../lib/headlines'
import { DEFAULT_COHORT, explorePath, parseCohort, trendsPath } from '../lib/routes'
import { changeKind, overviewSummary } from '../lib/takeaways'
import { useCatalog } from '../lib/useCatalog'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useEstimates } from '../lib/useEstimates'

const live = [
  { title: 'Explore any measure', to: (c: Cohort) => explorePath(c, 'mde_py') },
  { title: 'Trends', to: (c: Cohort) => trendsPath(c, 'mde_py') },
  { title: 'Methods', to: () => '/methods' },
] as const

/** The latest reported overall value in a shard, or null when every year is suppressed. */
function latestP(shard: EstimateShard | undefined): number | null {
  const shown = shard ? seriesByYear(shard).filter((d) => !d.cell.suppressed && d.cell.p !== null) : []
  return shown.length ? (shown[shown.length - 1].cell.p as number) : null
}

/** The tiles' one rule: the first reported year against the latest, by the overall trend test. */
function tileTrend(shard: EstimateShard): TileTrend {
  const shown = seriesByYear(shard).filter((d) => !d.cell.suppressed)
  const latest = shown[shown.length - 1]
  const first = shown[0]
  const test = latest && first && first.year !== latest.year ? trendTest(shard, null, null, first.year, latest.year) : null
  return { first, latest, kind: test ? changeKind(test.diff, test.pValue) : null }
}

function Tiles({ catalog, cohort, shards }: { catalog: Catalog; cohort: Cohort; shards: Record<string, EstimateShard> }) {
  const info = cohortInfo(catalog, cohort)
  const ids = HEADLINES[cohort].filter((id) => findIndicator(catalog, cohort, id) && shards[id])
  const trends = new Map(ids.map((id) => [id, tileTrend(shards[id])]))
  const summary = overviewSummary([...trends].map(([id, t]) => ({ id, name: HEADLINE_NAMES[id], kind: t.kind, firstYear: t.first?.year ?? null, latestYear: t.latest?.year ?? null, partOf: SUBSET_OF[id] })))
  return (
    <>
      {summary ? (
        <p data-testid="overview-summary" className="m-0 mt-1.5 max-w-4xl text-lede text-ink">
          {summary}
        </p>
      ) : null}
      {/* The gap below each row comes from the cards (LINK_CARD), whose rows line up through a subgrid. */}
      <ul className="m-0 mt-4 grid list-none gap-x-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {ids.map((id) => {
          const indicator = findIndicator(catalog, cohort, id)
          const shard = shards[id]
          const parentId = SUBSET_OF[id]
          const parent = parentId && ids.includes(parentId) ? findIndicator(catalog, cohort, parentId) : undefined
          const parentP = parent ? latestP(shards[parent.id]) : null
          const partOf = parent && parentP !== null ? { p: parentP, phrase: parent.phrase } : null
          return indicator ? <HeadlineTile key={id} indicator={indicator} shard={shard} cohort={info} trend={trends.get(id) as TileTrend} partOf={partOf} /> : null
        })}
      </ul>
    </>
  )
}

export default function Home() {
  const [search] = useSearchParams()
  const cohort = parseCohort(search.get('cohort')) ?? DEFAULT_COHORT
  useDocumentTitle(null)
  const catalog = useCatalog()
  const estimates = useEstimates(cohort, HEADLINES[cohort])
  return (
    <>
      <section className="sm:pt-4" data-testid="hero">
        <h1 className="m-0 font-display text-display font-extrabold tracking-tight text-ink">How are young people in the U.S. doing?</h1>
        <p className="m-0 mt-2.5 max-w-3xl text-lede text-ink-2">
          {/* The survey's size waits for wider screens, so a phone's first screen reaches a number. */}
          What a national survey <span className="hidden sm:inline">of about 58,000 people each year </span>says about depression, suicidal thoughts, substance use and getting help.
        </p>
        {catalog.status === 'ready' ? (
          <div className="mt-4">
            <CohortSwitcher catalog={catalog.data} cohort={cohort} />
          </div>
        ) : null}
      </section>

      <section className="mt-5 sm:mt-8" aria-labelledby="at-a-glance">
        <h2 id="at-a-glance" className="m-0 font-display text-h2 font-bold text-ink">{catalog.status === 'ready' ? `${cohortInfo(catalog.data, cohort).label} at a glance` : 'At a glance'}</h2>
        {catalog.status === 'error' || estimates.status === 'error' ? (
          <LoadError />
        ) : catalog.status === 'loading' || estimates.status === 'loading' ? (
          <Loading />
        ) : (
          <Tiles catalog={catalog.data} cohort={cohort} shards={estimates.shards} />
        )}
      </section>

      <section className="mt-6 border-t border-line pt-8 sm:mt-8" aria-labelledby="explore-the-data">
        <h2 id="explore-the-data" className="m-0 font-display text-h2 font-bold text-ink">Explore the data</h2>
        <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-8 gap-y-3 p-0 text-lede">
          {live.map((item) => (
            <li key={item.title}>
              <Link to={item.to(cohort)} className="font-semibold text-primary-ink underline">
                {item.title} <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
