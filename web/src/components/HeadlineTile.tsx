import { Link } from 'react-router'
import { LINK_CARD, LINK_STRETCH } from '../lib/cards'
import { SURVEY_YEARS, withUniverse, type CohortInfo, type Indicator } from '../lib/catalog'
import { seriesByYear, type EstimateShard, type YearPoint } from '../lib/data'
import { formatShare, formatSharePair } from '../lib/format'
import { explorePath } from '../lib/routes'
import { tileChange, type ChangeKind } from '../lib/takeaways'
import { Sparkline } from './Sparkline'

/** A tile's first and latest reported years and, when they differ and were tested, the change between them. */
export type TileTrend = { first?: YearPoint; latest?: YearPoint; kind: ChangeKind | null }

type Props = {
  indicator: Indicator
  shard: EstimateShard
  cohort: CohortInfo
  /** The change the tile reports, worked out by the overview so its summary sentence uses the same rule. */
  trend: TileTrend
  /** The headline this measure is part of, when it is also on the page: its latest value and phrase. */
  partOf?: { p: number; phrase: string } | null
}

/** One overview tile: the latest value with the change since the first year beside it, and a small chart of the survey years. */
export function HeadlineTile({ indicator, shard, cohort, trend, partOf }: Props) {
  const series = seriesByYear(shard)
  const { first, latest, kind } = trend
  const points = series.map((d) => ({ year: d.year, p: d.cell.p }))
  const change = kind && first && latest ? tileChange(kind, first.cell.p as number, first.year, latest.cell.p as number) : null
  // A change between values that round alike is written with one decimal, on the chart as in the line beside the number.
  const ends = first && latest && kind !== 'same' ? formatSharePair(first.cell.p as number, latest.cell.p as number) : undefined
  const arrow = change && /^[↓↑] /.test(change) ? change[0] : null
  return (
    <li className={LINK_CARD}>
      <h3 className="m-0 font-display text-h3 font-bold text-ink">
        <Link to={explorePath(cohort.id, indicator.id)} className={LINK_STRETCH}>
          {indicator.label}
          <span aria-hidden="true" className="ml-1 inline-block transition group-hover:translate-x-0.5">→</span>
        </Link>
      </h3>
      {latest ? (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <p className="tabular m-0 font-display text-display font-extrabold text-ink" data-testid="tile-value">{formatShare(latest.cell.p as number)}</p>
            {kind && change ? (
              <p className="m-0 whitespace-nowrap rounded-full bg-surface-cool px-3 py-1 text-[0.8125rem] font-semibold leading-5 text-ink" data-change={kind}>
                {arrow ? (
                  <>
                    <span aria-hidden="true">{arrow} </span>
                    {change.slice(2)}
                  </>
                ) : (
                  change
                )}
              </p>
            ) : null}
          </div>
          <p className="m-0 mt-0.5 text-sm text-ink-2">
            of {withUniverse(cohort.phrase, indicator)}
            {indicator.universe_phrase ? ` (${latest.year})` : ` in ${latest.year}`}
          </p>
          <div className="mt-2">
            <Sparkline points={points} years={SURVEY_YEARS} ends={ends} />
          </div>
          {/* Under the chart, so the charts line up across a row. */}
          {partOf ? <p className="m-0 mt-2 text-sm text-ink-2">Part of the {formatShare(partOf.p)} who {partOf.phrase}.</p> : null}
        </>
      ) : (
        <p className="m-0 mt-3 text-ink-2">Not enough responses to report this reliably.</p>
      )}
    </li>
  )
}
