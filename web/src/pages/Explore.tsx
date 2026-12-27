import { useRef } from 'react'
import { Link, useNavigate } from 'react-router'
import { DownloadPng } from '../components/DownloadPng'
import { EstimateCard } from '../components/EstimateCard'
import { GroupComparison } from '../components/GroupComparison'
import { MeasurePage } from '../components/MeasurePage'
import { PeopleChart } from '../components/PeopleChart'
import { Loading, LoadError } from '../components/Status'
import { cohortInfo, EXPLORE_YEAR, firstYear, latestYear, onExplore, type Catalog } from '../lib/catalog'
import { safeFilename } from '../lib/exports'
import { exploreCohortPath, explorePath, resolveExplore, trendsPath, type ExploreState } from '../lib/routes'
import { exploreSummary } from '../lib/summary'
import { imageSubtitle } from '../lib/trends'
import { useEstimate } from '../lib/useEstimates'

/** The number for everyone and the group comparisons. */
function Results({ catalog, state }: { catalog: Catalog; state: ExploreState }) {
  const { cohort, indicator, compare } = state
  const navigate = useNavigate()
  const shard = useEstimate(cohort, indicator.id)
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
                subtitle: `${imageSubtitle(indicator, cohortInfo(catalog, cohort).phrase)}, ${EXPLORE_YEAR}`,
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

export default function Explore() {
  return (
    <MeasurePage
      resolve={resolveExplore}
      cohortPath={exploreCohortPath}
      measurePath={({ cohort, compare }, id) => explorePath(cohort, id, { compare: compare.map((g) => g.id) })}
      // The card says who the share is out of.
      shows={onExplore}
    >
      {(catalog, state) =>
        onExplore(state.indicator) ? (
          <Results catalog={catalog} state={state} />
        ) : (
          // Left out of the picker, but the header's menu leads here from the measure's Trends page.
          <p className="m-0 mt-6 rounded-2xl bg-surface p-4 text-ink ring-1 ring-line sm:p-6" data-testid="not-available">
            This measure is not available for {EXPLORE_YEAR}.{' '}
            <Link to={trendsPath(state.cohort, state.indicator.id)} className="font-semibold text-primary-ink underline">
              See {firstYear(state.indicator)}–{latestYear(state.indicator)} on the Trends page <span aria-hidden="true">→</span>
            </Link>
          </p>
        )
      }
    </MeasurePage>
  )
}
