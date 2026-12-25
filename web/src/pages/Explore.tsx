import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CohortSwitcher } from '../components/CohortSwitcher'
import { CrisisNote } from '../components/CrisisNote'
import { DownloadPng } from '../components/DownloadPng'
import { EstimateCard } from '../components/EstimateCard'
import { Filters } from '../components/Filters'
import { GroupComparison } from '../components/GroupComparison'
import { MeasurePicker } from '../components/MeasurePicker'
import { Notices } from '../components/Notices'
import { PeopleChart } from '../components/PeopleChart'
import { Loading, LoadError } from '../components/Status'
import { cohortInfo, EXPLORE_YEAR, firstYear, isSuicideMeasure, latestYear, onExplore, topicLabel, type Catalog } from '../lib/catalog'
import { loadEstimates } from '../lib/data'
import { safeFilename } from '../lib/exports'
import { exploreCohortPath, explorePath, resolveExplore, trendsPath, type ExploreState } from '../lib/routes'
import { exploreSummary } from '../lib/summary'
import { imageSubtitle } from '../lib/trends'
import { useCatalog } from '../lib/useCatalog'
import { DocumentTitle } from '../lib/useDocumentTitle'
import { usePrefetchShard } from '../lib/usePrefetchShard'
import { useResource } from '../lib/useResource'

type ViewProps = { catalog: Catalog; state: ExploreState; notices: string[] }

/** The number for everyone and the group comparisons. */
function Results({ catalog, state }: Omit<ViewProps, 'notices'>) {
  const { cohort, indicator, compare } = state
  const navigate = useNavigate()
  const info = cohortInfo(catalog, cohort)
  const shard = useResource(`estimates/${cohort}/${indicator.id}`, () => loadEstimates(cohort, indicator.id))
  const summary = shard.status === 'ready' ? exploreSummary(catalog, shard.data, state) : null
  const exportRef = useRef<SVGSVGElement>(null)

  return (
    <>
      <div className="mt-6">
        {shard.status === 'loading' ? (
          <Loading variant="card" />
        ) : shard.status === 'error' ? (
          <LoadError />
        ) : summary ? (
          <EstimateCard year={EXPLORE_YEAR} cell={summary.cell} population={summary.population} sentence={summary.sentence}>
            {/* The image is the picture with its number, since the card's own is not part of the drawing. */}
            <div hidden>
              <PeopleChart ref={exportRef} p={summary.cell.p ?? 0} population={summary.population} withNumber />
            </div>
            <DownloadPng
              getSvg={() => exportRef.current}
              filename={safeFilename(`${cohort}-${indicator.id}-${summary.population}`)}
              frame={{
                title: indicator.label,
                subtitle: `${imageSubtitle(indicator, info.phrase)}, ${EXPLORE_YEAR}`,
                crisis: isSuicideMeasure(indicator.id),
              }}
            />
          </EstimateCard>
        ) : (
          <p className="m-0 rounded-2xl bg-surface p-4 text-ink-2 ring-1 ring-line sm:p-6" role="status">There is no estimate for {EXPLORE_YEAR}.</p>
        )}
      </div>

      {shard.status === 'ready' ? (
        <GroupComparison
          catalog={catalog}
          cohort={cohort}
          indicator={indicator}
          shard={shard.data}
          compare={compare}
          // Ticking boxes is one visit: Back leaves the page instead of undoing them one by one.
          onChange={(ids) => navigate(explorePath(cohort, indicator.id, { compare: ids }), { replace: true })}
        />
      ) : null}
    </>
  )
}

function ExploreView({ catalog, state, notices }: ViewProps) {
  const { cohort, indicator, compare } = state
  const info = cohortInfo(catalog, cohort)
  const chosen = compare.map((g) => g.id)
  return (
    <>
      <DocumentTitle title={`${indicator.label} · ${info.label}`} />
      <Notices items={notices} />
      <h1 className="m-0 font-display text-h1 font-extrabold tracking-tight text-ink">{indicator.label}</h1>
      <Filters
        label="Change measure or age group"
        summary={`${info.label} · ${topicLabel(catalog, indicator.topic)}`}
        resetKey={`${cohort}/${indicator.id}`}
        className="lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-x-6"
      >
        <div className="min-w-0">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Age group</span>
          <CohortSwitcher catalog={catalog} cohort={cohort} hrefFor={(c) => exploreCohortPath(catalog, state, c)} />
        </div>
        <MeasurePicker catalog={catalog} cohort={cohort} indicator={indicator} hrefFor={(id) => explorePath(cohort, id, { compare: chosen })} shows={onExplore} />
      </Filters>
      {isSuicideMeasure(indicator.id) ? (
        <div className="mt-6">
          <CrisisNote />
        </div>
      ) : null}

      {onExplore(indicator) ? (
        <Results catalog={catalog} state={state} />
      ) : (
        // Left out of the picker, but old links and the menu on its Trends page still lead here.
        <p className="m-0 mt-6 rounded-2xl bg-surface p-4 text-ink ring-1 ring-line sm:p-6" data-testid="not-available">
          This measure is not available for {EXPLORE_YEAR}.{' '}
          <Link to={trendsPath(cohort, indicator.id)} className="font-semibold text-primary-ink underline">
            See {firstYear(indicator)}–{latestYear(indicator)} on the Trends page <span aria-hidden="true">→</span>
          </Link>
        </p>
      )}

      {/* The same two columns as the group comparison, so the text lines up with the charts above it. The negative margin
          takes back most of the footer's, leaving the same space below the text as above it. */}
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
    </>
  )
}

export default function Explore() {
  const params = useParams<{ cohort: string; indicator: string }>()
  const [search] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const catalog = useCatalog()
  usePrefetchShard(params.cohort, params.indicator)
  const resolved = catalog.status === 'ready' ? resolveExplore(catalog.data, params.cohort, params.indicator, search) : null
  const here = `${location.pathname}${location.search}`
  // The address bar always shows the canonical URL of what is on screen; the notices ride along in history state.
  const target = resolved && resolved.normalized !== here ? resolved.normalized : null
  const pending = target ? resolved?.notices.join('\n') : null
  useEffect(() => {
    if (target) navigate(target, { replace: true, state: { notices: pending ? pending.split('\n') : [] } })
  }, [target, pending, navigate])
  if (catalog.status === 'loading') return <Loading what="the catalog" />
  if (catalog.status === 'error' || !resolved) return <LoadError what="The catalog" />
  const carried = (location.state as { notices?: string[] } | null)?.notices ?? []
  const notices = resolved.notices.length ? resolved.notices : carried
  // No key: the measure picker stays in place, and keeps the keyboard's position, when the measure changes.
  return <ExploreView catalog={catalog.data} state={resolved.state} notices={notices} />
}
