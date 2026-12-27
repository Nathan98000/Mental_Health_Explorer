import { startTransition, useId, useMemo, useOptimistic } from 'react'
import { useNavigate } from 'react-router'
import { Choice } from '../components/Choice'
import { MeasurePage } from '../components/MeasurePage'
import { Loading, LoadError } from '../components/Status'
import { TrendChart } from '../components/TrendChart'
import { RAISED_CARD } from '../lib/cards'
import { cohortInfo, firstYear, latestYear, withUniverse, type Catalog } from '../lib/catalog'
import { capitalize, safeFilename } from '../lib/exports'
import { resolveTrends, splitGroups, trendsCohortPath, trendsPath, type TrendsState } from '../lib/routes'
import { trendData } from '../lib/trends'
import { useEstimate } from '../lib/useEstimates'

const NO_SPLIT = 'No split'

type SplitProps = { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }

/** How to split the chart: a list beside it on wide screens, one short menu above it on smaller ones. */
function SplitPicker({ options, value, onChange }: SplitProps) {
  const id = useId()
  return (
    <>
      <div className="lg:hidden">
        <label htmlFor={id} className="mb-1 block text-sm font-semibold text-ink-2">Split by</label>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-11 w-full max-w-md rounded-xl border border-line bg-surface px-3 py-2 text-base text-ink">
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>
      <fieldset className="m-0 hidden min-w-0 border-0 p-0 lg:sticky lg:top-6 lg:block">
        <legend className="p-0 text-sm font-semibold text-ink-2">Split by</legend>
        <div className="mt-2 flex flex-col gap-2">
          {options.map((o) => <Choice key={o.id} type="radio" name={`${id}-split`} checked={o.id === value} onChange={() => onChange(o.id)} label={o.label} />)}
        </div>
      </fieldset>
    </>
  )
}

/** The choice of split and the chart. */
function Results({ catalog, state }: { catalog: Catalog; state: TrendsState }) {
  const { cohort, indicator, split } = state
  const navigate = useNavigate()
  const info = cohortInfo(catalog, cohort)
  const shard = useEstimate(cohort, indicator.id)
  const data = useMemo(() => (shard.data ? trendData(catalog, shard.data, { cohort, indicator, split }) : null), [catalog, shard.data, cohort, indicator, split])
  // The choice moves the moment it is clicked; the chart follows once the address has changed.
  const [chosen, setChosen] = useOptimistic(split?.id ?? '')
  const choose = (id: string) =>
    startTransition(() => {
      setChosen(id)
      // Trying splits is one visit: Back leaves the page instead of undoing them one by one.
      navigate(trendsPath(cohort, indicator.id, { split: id }), { replace: true })
    })
  const by = split ? `, by ${split.label.toLowerCase()}` : ''

  return (
    <div className="mt-6 grid gap-x-10 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <SplitPicker options={[{ id: '', label: NO_SPLIT }, ...splitGroups(catalog, cohort)]} value={chosen} onChange={choose} />
      <div className={`min-w-0 p-4 sm:p-6 ${RAISED_CARD}`}>
        {shard.status === 'loading' ? (
          <Loading variant="chart" />
        ) : !data ? (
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
              notes: indicator.caveats,
            }}
          />
        )}
      </div>
    </div>
  )
}

export default function Trends() {
  return (
    <MeasurePage
      resolve={resolveTrends}
      titlePrefix="Trends: "
      cohortPath={trendsCohortPath}
      measurePath={({ cohort, split }, id) => trendsPath(cohort, id, { split: split?.id })}
    >
      {(catalog, state) => <Results catalog={catalog} state={state} />}
    </MeasurePage>
  )
}
