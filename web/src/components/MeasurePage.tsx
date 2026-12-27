import { useEffect, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { cohortInfo, shortLabel, topicLabel, type Catalog, type Indicator } from '../lib/catalog'
import type { Cohort } from '../lib/data'
import type { Resolved } from '../lib/routes'
import { useCatalog } from '../lib/useCatalog'
import { DocumentTitle } from '../lib/useDocumentTitle'
import { usePrefetchShard } from '../lib/usePrefetchShard'
import { AboutMeasure } from './AboutMeasure'
import { CohortSwitcher } from './CohortSwitcher'
import { Filters } from './Filters'
import { MeasurePicker } from './MeasurePicker'
import { Notices } from './Notices'
import { Loading, LoadError } from './Status'

type Props<T> = {
  /** Reads the page's settings from its address (lib/routes.ts). */
  resolve: (catalog: Catalog, cohort: string | undefined, indicator: string | undefined, search: URLSearchParams) => Resolved<T>
  /** Comes before the measure in the tab's title. */
  titlePrefix?: string
  cohortPath: (catalog: Catalog, state: T, cohort: Cohort) => string
  /** The address of the same page for another measure. */
  measurePath: (state: T, indicator: string) => string
  /** Which measures the page can show; every one by default. */
  shows?: (indicator: Indicator) => boolean
  children: (catalog: Catalog, state: T) => ReactNode
}

/** A page about one measure, Explore or Trends: its name, the choice of measure and age group, the page's own charts, and what the measure means. */
export function MeasurePage<T extends { cohort: Cohort; indicator: Indicator }>({ resolve, titlePrefix = '', cohortPath, measurePath, shows, children }: Props<T>) {
  const params = useParams<{ cohort: string; indicator: string }>()
  const [search] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const catalog = useCatalog()
  usePrefetchShard(params.cohort, params.indicator)
  const resolved = catalog.status === 'ready' ? resolve(catalog.data, params.cohort, params.indicator, search) : null
  // The address bar always shows the canonical URL of what is on screen; the notices ride along in history state.
  const target = resolved && resolved.normalized !== `${location.pathname}${location.search}` ? resolved.normalized : null
  const pending = target ? resolved?.notices.join('\n') : null
  useEffect(() => {
    if (target) navigate(target, { replace: true, state: { notices: pending ? pending.split('\n') : [] } })
  }, [target, pending, navigate])
  if (catalog.status === 'loading') return <Loading what="the catalog" />
  if (catalog.status === 'error' || !resolved) return <LoadError what="The catalog" />

  const { state } = resolved
  const { cohort, indicator } = state
  const info = cohortInfo(catalog.data, cohort)
  const carried = (location.state as { notices?: string[] } | null)?.notices ?? []
  // The heading is the short name, since each page says who a measure covers beside its numbers. The tab's title is seen without the page, so it has the full one.
  // No keys: the measure picker stays in place, and keeps the keyboard's position, when the measure changes.
  return (
    <>
      <DocumentTitle title={`${titlePrefix}${indicator.label} · ${info.label}`} />
      <Notices items={resolved.notices.length ? resolved.notices : carried} />
      <h1 className="m-0 font-display text-h1 font-extrabold tracking-tight text-ink">{shortLabel(indicator)}</h1>
      <Filters summary={`${info.label} · ${topicLabel(catalog.data, indicator.topic)}`} resetKey={`${cohort}/${indicator.id}`}>
        <div className="min-w-0">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Age group</span>
          <CohortSwitcher catalog={catalog.data} cohort={cohort} hrefFor={(c) => cohortPath(catalog.data, state, c)} />
        </div>
        <MeasurePicker catalog={catalog.data} cohort={cohort} indicator={indicator} hrefFor={(id) => measurePath(state, id)} shows={shows} />
      </Filters>
      {children(catalog.data, state)}
      <AboutMeasure definition={indicator.definition} notes={indicator.caveats} />
    </>
  )
}
