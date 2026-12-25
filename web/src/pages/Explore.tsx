import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ChartExports } from '../components/ChartExports'
import { CohortSwitcher } from '../components/CohortSwitcher'
import { CrisisNote } from '../components/CrisisNote'
import { DataDate } from '../components/DataDate'
import { EstimateCard } from '../components/EstimateCard'
import { Filters } from '../components/Filters'
import { GroupComparison } from '../components/GroupComparison'
import { MeasurePicker } from '../components/MeasurePicker'
import { Notices } from '../components/Notices'
import { LabeledSparkline } from '../components/Sparkline'
import { Loading, LoadError } from '../components/Status'
import { cohortInfo, EXPLORE_YEAR, firstYear, isSuicideMeasure, latestYear, onExplore, SURVEY_YEARS, topicLabel, withUniverse, yearSetsFor, yearSetSpan, type Catalog, type Indicator } from '../lib/catalog'
import { findCell, loadEstimates, seriesByYear, type EstimateShard } from '../lib/data'
import { citation, safeFilename, toCsv, type CsvRow } from '../lib/exports'
import { absoluteUrl, exploreCohortPath, explorePath, resolveExplore, trendsPath, type ExploreState } from '../lib/routes'
import { describeSparkline } from '../lib/sparkline'
import { exploreSummary } from '../lib/summary'
import { imageSubtitle } from '../lib/trends'
import { useCatalog } from '../lib/useCatalog'
import { DocumentTitle } from '../lib/useDocumentTitle'
import { usePrefetchShard } from '../lib/usePrefetchShard'
import { useResource } from '../lib/useResource'

/** The "Over time" download: everyone, each year the measure is available and those years combined. */
function csvRows(shard: EstimateShard, indicator: Indicator, population: string): CsvRow[] {
  const rows: CsvRow[] = []
  for (const yearSet of yearSetsFor(indicator)) {
    const cell = findCell(shard, yearSet)
    if (!cell) continue
    rows.push({
      cohort: indicator.cohort,
      measure: indicator.id,
      measureLabel: indicator.label,
      years: yearSetSpan(yearSet, indicator.years),
      population,
      p: cell.p,
      lo: cell.lo,
      hi: cell.hi,
      n: cell.n,
      suppressed: cell.suppressed,
      weight: shard.year_sets[yearSet]?.weight ?? '',
    })
  }
  return rows
}

type ViewProps = { catalog: Catalog; state: ExploreState; normalized: string; notices: string[] }

/** The number for everyone, its history and the group comparisons. */
function Results({ catalog, state, normalized }: Omit<ViewProps, 'notices'>) {
  const { cohort, indicator, compare } = state
  const navigate = useNavigate()
  const info = cohortInfo(catalog, cohort)
  const shard = useResource(`estimates/${cohort}/${indicator.id}`, () => loadEstimates(cohort, indicator.id))
  const summary = shard.status === 'ready' ? exploreSummary(catalog, shard.data, state) : null
  const series = shard.status === 'ready' ? seriesByYear(shard.data) : []
  const points = series.map((d) => ({ year: d.year, p: d.cell.suppressed ? null : d.cell.p }))
  const population = withUniverse(info.phrase, indicator)
  const chartTitle = `${indicator.label}: ${population}`
  const anyShown = points.some((d) => d.p !== null)
  const missing = SURVEY_YEARS.filter((y) => !points.some((d) => d.year === y && d.p !== null))
  const exportRef = useRef<SVGSVGElement>(null)
  const overTime = { points, years: SURVEY_YEARS, highlightYear: EXPLORE_YEAR, label: `${chartTitle}. ${describeSparkline(points, SURVEY_YEARS)}` }

  return (
    <>
      {/* The answer and its history side by side on wide screens; on phones: card, Over time, groups, About. */}
      <div className="mt-6 grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">
          {shard.status === 'loading' ? (
            <Loading variant="card" />
          ) : shard.status === 'error' ? (
            <LoadError />
          ) : summary?.cell ? (
            <EstimateCard year={EXPLORE_YEAR} cell={summary.cell} population={summary.population} sentences={summary.sentences} />
          ) : (
            <p className="m-0 rounded-2xl bg-surface p-4 text-ink-2 ring-1 ring-line sm:p-6" role="status">There is no estimate for {EXPLORE_YEAR}.</p>
          )}
        </div>
        <section className="min-w-0" aria-labelledby="over-time">
          <h2 id="over-time" className="m-0 font-display text-h2 font-bold text-ink">Over time</h2>
          {shard.status === 'ready' ? (
            <>
              {anyShown ? (
                <div className="mt-3">
                  <LabeledSparkline {...overTime} />
                  {/* The image download, drawn at its own size (the frame needs room for the title). */}
                  <div hidden>
                    <LabeledSparkline ref={exportRef} {...overTime} width={520} height={200} />
                  </div>
                </div>
              ) : null}
              {missing.length ? (
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-4 p-0 text-sm text-ink-2">
                  {missing.map((y) => (
                    <li key={y} className="tabular">
                      <span className="font-medium text-ink">{y}</span> {indicator.years.includes(y) ? 'Not shown' : 'Not available'}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="m-0 mt-3">
                <Link to={trendsPath(cohort, indicator.id)} className="font-semibold text-primary-ink underline">
                  See how this changed over time <span aria-hidden="true">→</span>
                </Link>
              </p>
              <ChartExports
                getSvg={anyShown ? () => exportRef.current : undefined}
                csv={toCsv(csvRows(shard.data, indicator, population))}
                filename={safeFilename(`${cohort}-${indicator.id}-${population}`)}
                citation={citation({ title: chartTitle, url: absoluteUrl(normalized) })}
                frame={{
                  title: indicator.label,
                  subtitle: `${imageSubtitle(indicator, info.phrase)}, ${firstYear(indicator)}–${latestYear(indicator)}`,
                  url: absoluteUrl(normalized),
                  crisis: isSuicideMeasure(indicator.id),
                }}
              />
            </>
          ) : null}
        </section>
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

function ExploreView({ catalog, state, normalized, notices }: ViewProps) {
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
        <MeasurePicker catalog={catalog} cohort={cohort} indicator={indicator} hrefFor={(id) => explorePath(cohort, id, { compare: chosen })} />
      </Filters>
      {isSuicideMeasure(indicator.id) ? (
        <div className="mt-6">
          <CrisisNote />
        </div>
      ) : null}

      {onExplore(indicator) ? (
        <Results catalog={catalog} state={state} normalized={normalized} />
      ) : (
        // Left out of the picker, but old links and the menu on its Trends page still lead here.
        <p className="m-0 mt-6 rounded-2xl bg-surface p-4 text-ink ring-1 ring-line sm:p-6" data-testid="not-available">
          This measure is not available for {EXPLORE_YEAR}.{' '}
          <Link to={trendsPath(cohort, indicator.id)} className="font-semibold text-primary-ink underline">
            See {firstYear(indicator)}–{latestYear(indicator)} on the Trends page <span aria-hidden="true">→</span>
          </Link>
        </p>
      )}

      <section className="mt-10 max-w-3xl border-t border-line pt-8 sm:mt-12" aria-labelledby="about-measure">
        <h2 id="about-measure" className="m-0 font-display text-h2 font-bold text-ink">About this measure</h2>
        <p className="m-0 mt-2 text-ink">{indicator.definition}</p>
        <p className="m-0 mt-2 text-sm text-ink-2">
          Measured as: {indicator.universe_phrase ? `among ${info.people} ${indicator.universe_phrase}, those who ${indicator.phrase}` : `${info.people} who ${indicator.phrase}`}. Source variable{' '}
          <code className="rounded bg-surface-cool px-1">{indicator.source}</code> in the NSDUH public use file.
        </p>
        {indicator.caveats.length ? (
          <ul className="mt-2 mb-0 list-disc space-y-1 pl-5 text-sm text-ink-2">
            {indicator.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        ) : null}
        <DataDate />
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
  return <ExploreView catalog={catalog.data} state={resolved.state} normalized={resolved.normalized} notices={notices} />
}
