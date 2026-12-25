import { startTransition, useEffect, useId, useMemo, useOptimistic } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CohortSwitcher } from '../components/CohortSwitcher'
import { CrisisNote } from '../components/CrisisNote'
import { DataDate } from '../components/DataDate'
import { Filters } from '../components/Filters'
import { MeasurePicker } from '../components/MeasurePicker'
import { Notices } from '../components/Notices'
import { Loading, LoadError } from '../components/Status'
import { TrendChart } from '../components/TrendChart'
import { cohortInfo, firstYear, isSuicideMeasure, latestYear, topicLabel, withUniverse, type Catalog } from '../lib/catalog'
import { loadEstimates } from '../lib/data'
import { capitalize, safeFilename } from '../lib/exports'
import { resolveTrends, splitGroups, trendsCohortPath, trendsPath, type TrendsState } from '../lib/routes'
import { imageSubtitle, trendData, trendImageTitle } from '../lib/trends'
import { useCatalog } from '../lib/useCatalog'
import { DocumentTitle } from '../lib/useDocumentTitle'
import { usePrefetchShard } from '../lib/usePrefetchShard'
import { useResource } from '../lib/useResource'

const NO_SPLIT = 'No split'

type SplitProps = { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }

/** How to split the chart: a list beside it on wide screens, one short menu above it on smaller ones. */
function SplitPicker({ options, value, onChange }: SplitProps) {
  const id = useId()
  return (
    <>
      <div className="lg:hidden">
        <label htmlFor={id} className="mb-1 block text-sm font-semibold text-ink-2">Split by</label>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="w-full max-w-md rounded-xl border border-line bg-surface px-3 py-2 text-base text-ink">
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>
      <fieldset className="m-0 hidden min-w-0 border-0 p-0 lg:sticky lg:top-6 lg:block">
        <legend className="p-0 text-sm font-semibold text-ink-2">Split by</legend>
        <div className="mt-2 flex flex-col gap-2">
          {options.map((o) => {
            const on = o.id === value
            return (
              <label
                key={o.id}
                className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold leading-5 ring-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${on ? 'bg-surface-cool text-ink ring-ink-2' : 'bg-surface text-ink-2 ring-line hover:text-ink hover:ring-ink-2'}`}
              >
                <input type="radio" name={`${id}-split`} checked={on} onChange={() => onChange(o.id)} className="m-0 size-4 shrink-0 cursor-pointer accent-ink outline-none" />
                {o.label}
              </label>
            )
          })}
        </div>
      </fieldset>
    </>
  )
}

type ViewProps = { catalog: Catalog; state: TrendsState; notices: string[] }

function TrendsView({ catalog, state, notices }: ViewProps) {
  const { cohort, indicator, split } = state
  const navigate = useNavigate()
  const info = cohortInfo(catalog, cohort)
  const shard = useResource(`estimates/${cohort}/${indicator.id}`, () => loadEstimates(cohort, indicator.id))
  const estimates = shard.status === 'ready' ? shard.data : null
  const data = useMemo(() => (estimates ? trendData(catalog, estimates, { cohort, indicator, split }) : null), [catalog, estimates, cohort, indicator, split])
  // The choice moves the moment it is clicked; the chart follows once the address has changed.
  const [chosen, setChosen] = useOptimistic(split?.id ?? '')
  const choose = (id: string) =>
    startTransition(() => {
      setChosen(id)
      // Trying splits is one visit: Back leaves the page instead of undoing them one by one.
      navigate(trendsPath(cohort, indicator.id, { split: id }), { replace: true })
    })
  const by = split ? `, by ${split.label.toLowerCase()}` : ''
  const suicide = isSuicideMeasure(indicator.id)

  return (
    <>
      <DocumentTitle title={`Trends: ${indicator.label} · ${info.label}`} />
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
          <CohortSwitcher catalog={catalog} cohort={cohort} hrefFor={(c) => trendsCohortPath(catalog, state, c)} />
        </div>
        <MeasurePicker catalog={catalog} cohort={cohort} indicator={indicator} hrefFor={(id) => trendsPath(cohort, id, { split: split?.id })} />
      </Filters>
      {suicide ? (
        <div className="mt-6">
          <CrisisNote />
        </div>
      ) : null}

      <div className="mt-6 grid gap-x-10 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <SplitPicker options={[{ id: '', label: NO_SPLIT }, ...splitGroups(catalog, cohort)]} value={chosen} onChange={choose} />
        <div className="min-w-0 rounded-2xl bg-surface p-4 shadow-[0_2px_0_var(--line),0_12px_32px_-18px_rgba(30,34,64,0.35)] ring-1 ring-line sm:p-6">
          {shard.status === 'loading' ? (
            <Loading variant="chart" />
          ) : !data || !estimates ? (
            <LoadError />
          ) : (
            <TrendChart
              title={`${capitalize(withUniverse(info.phrase, indicator))}${by}, ${firstYear(indicator)}–${latestYear(indicator)}`}
              measure={indicator.label}
              rows={data.rows}
              series={data.series}
              years={indicator.years}
              annotations={data.annotations}
              notes={data.notes}
              download={{
                filename: safeFilename(`${cohort}-${indicator.id}-trend${split ? `-by-${split.id}` : ''}`),
                frame: { title: trendImageTitle(catalog, estimates, state), subtitle: imageSubtitle(indicator, info.phrase, split?.label), crisis: suicide },
              }}
            />
          )}
        </div>
      </div>
      {/* Takes back most of the footer's margin, as on Explore. */}
      <div className="-mb-12"><DataDate /></div>
    </>
  )
}

export default function Trends() {
  const params = useParams<{ cohort: string; indicator: string }>()
  const [search] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const catalog = useCatalog()
  usePrefetchShard(params.cohort, params.indicator)
  const resolved = catalog.status === 'ready' ? resolveTrends(catalog.data, params.cohort, params.indicator, search) : null
  const here = `${location.pathname}${location.search}`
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
  return <TrendsView catalog={catalog.data} state={resolved.state} notices={notices} />
}
