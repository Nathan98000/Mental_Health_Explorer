import type { ReactNode } from 'react'
import { levelsFor, type Catalog, type Group, type Level } from '../lib/catalog'
import { findCell, vsOverall, type Cell, type Cohort, type EstimateShard } from '../lib/data'
import { formatPct, formatRange, formatShare } from '../lib/format'
import { axisTicks, reported, roundsAlike } from '../lib/groups'
import { vsOverallKind, type VsOverallKind } from '../lib/takeaways'
import { SuppressedValue } from './SuppressedValue'

type Props = {
  catalog: Catalog
  cohort: Cohort
  shard: EstimateShard
  /** The breakdown groups in this card, top to bottom. */
  groups: Group[]
  /** The level picked in the filters: its row is bold and in the data color, the others in the context color. Null when everyone is selected. */
  selected: { group: Group; level: Level } | null
  yearSet: string
  /** The row for everyone, e.g. "All teens". */
  everyone: string
  /** What the last column compares with, e.g. "all teens". */
  versus: string
  /** The axis maximum in percent, shared by every card on the page. */
  maxPct: number
  /** Everyone's value gets one decimal, because a row rounds to the same number but is Higher or Lower. */
  precise: boolean
}

const KIND_LABEL: Record<VsOverallKind, string> = { higher: 'Higher', lower: 'Lower', similar: 'Similar' }

/**
 * The columns, shared by every table in a card so they read as one list: label, plot (from the sm breakpoint up), estimate,
 * comparison. On phones the plot runs across the whole row under the label instead, so it is as wide as the card allows.
 */
const LABEL_COL = 'w-[52%] sm:w-[27%]'
const ESTIMATE_COL = 'w-[23%] sm:w-20'
const VERSUS_COL = 'w-[25%] sm:w-28'
/** The plot column's own edges, for the gridlines drawn once behind the whole list: 5 + 7 rem of columns and the 2.5 rem gap (pr-10). */
const PLOT_EDGES = 'left-[27%] right-[14.5rem]'
/** A phone plot fills the row, so it is as wide as the table: its cell is 52% of it. */
const PHONE_PLOT = 'w-[calc(100%/0.52)] sm:hidden'

/**
 * One full-width list of groups on one scale. Every level is a row: its estimate as a dot, its 95% interval as a bar, the
 * number, and whether it differs from everyone (only when both tests say so). Everyone comes first and is also the line
 * down the plot. Each group is its own table, named by its heading.
 */
export function GroupDotPlot({ catalog, cohort, shard, groups, selected, yearSet, everyone, versus, maxPct, precise }: Props) {
  const overall = findCell(shard, yearSet)
  const ticks = axisTicks(maxPct)
  const at = (pct: number) => `${Math.min(100, (pct * 100) / maxPct)}%`
  const pos = (p: number) => at(p * 100)
  const reference = () => (reported(overall) ? <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-2" style={{ left: pos(overall.p) }} /> : null)

  const marks = (cell: Cell | undefined, strong: boolean) =>
    reported(cell) ? (
      <>
        <span className={`absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full ${strong ? 'bg-data/35' : 'bg-data-context/40'}`} style={{ left: pos(cell.lo), width: `calc(${pos(cell.hi)} - ${pos(cell.lo)})` }} />
        <span className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${strong ? 'bg-data' : 'bg-data-context'}`} style={{ left: pos(cell.p) }} data-dot={strong ? 'selected' : ''} />
      </>
    ) : null
  const axis = (className: string) => (
    <div className={`relative h-4 text-xs font-normal text-muted ${className}`} aria-hidden="true" data-axis-max={maxPct}>
      {ticks.map((t, i) => (
        <span key={t} className={`absolute ${i === 0 ? 'max-sm:translate-x-0' : i === ticks.length - 1 ? 'max-sm:-translate-x-full' : ''} -translate-x-1/2`} style={{ left: at(t) }}>
          {t}%
        </span>
      ))}
    </div>
  )

  const estimate = (cell: Cell | undefined, decimal: boolean) => {
    if (!cell) return <span className="text-muted">Not available</span>
    if (!reported(cell)) return <SuppressedValue reason={cell.reason} />
    return (
      <>
        {decimal ? formatPct(cell.p, 1) : formatShare(cell.p)}
        <span className="sr-only"> (95% confidence interval {formatRange(cell.lo, cell.hi)})</span>
      </>
    )
  }

  const row = (key: string, label: ReactNode, cell: Cell | undefined, { strong, bold, decimal, kind, ...attrs }: { strong: boolean; bold: boolean; decimal: boolean; kind: VsOverallKind | null } & Record<`data-${string}`, string | undefined>) => (
    <tr key={key} {...attrs}>
      <th scope="row" className={`py-1.5 text-left align-middle ${bold ? 'font-bold' : 'font-normal'}`} data-group-label="">
        <span className="block pr-3">{label}</span>
        {reported(cell) ? (
          <div className={`relative mt-1 h-4 ${PHONE_PLOT}`} aria-hidden="true">
            <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
            {reference()}
            {marks(cell, strong)}
          </div>
        ) : null}
      </th>
      <td className="hidden pr-10 align-middle sm:table-cell" aria-hidden="true">
        <div className="relative h-6">{marks(cell, strong)}</div>
      </td>
      <td className={`tabular py-1.5 pr-2 align-top sm:align-middle ${bold ? 'font-bold' : ''}`}>{estimate(cell, decimal)}</td>
      <td className={`py-1.5 align-top sm:align-middle ${kind === 'higher' || kind === 'lower' ? 'font-bold text-ink' : 'text-ink-2'}`}>{reported(cell) && kind ? KIND_LABEL[kind] : null}</td>
    </tr>
  )
  const columns = (
    <colgroup>
      <col className={LABEL_COL} />
      <col className="hidden sm:table-column" />
      <col className={ESTIMATE_COL} />
      <col className={VERSUS_COL} />
    </colgroup>
  )
  const heads = (first: string, withAxis: boolean) => (
    <tr className="text-left align-bottom text-ink-2">
      <th scope="col" className="pb-1 font-semibold">
        <span className="sr-only">{first}</span>
        {withAxis ? axis(PHONE_PLOT) : null}
      </th>
      <td className="hidden pb-1 pr-10 sm:table-cell" aria-hidden="true">{withAxis ? axis('') : null}</td>
      {/* On phones the axis runs under these names, across the whole row. */}
      <th scope="col" className="pb-7 pr-2 font-semibold sm:pb-1">Estimate</th>
      <th scope="col" className="pb-7 font-semibold sm:pb-1">vs. {versus}</th>
    </tr>
  )
  const table = 'relative w-full table-fixed border-collapse text-sm text-ink sm:text-[0.9375rem]'

  return (
    <div className="rounded-3xl border border-line bg-surface px-4 py-4 sm:px-6" data-comparison="">
      <div className="relative">
        <div className={`absolute bottom-0 top-6 hidden sm:block ${PLOT_EDGES}`} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute inset-y-0 w-px -translate-x-1/2 bg-line" style={{ left: at(t) }} />
          ))}
          {reference()}
        </div>
        <table className={table} data-group="everyone" aria-label={everyone}>
          {columns}
          <thead>{heads('Group', true)}</thead>
          <tbody>{row('everyone', everyone, overall, { strong: !selected, bold: true, decimal: precise, kind: null, 'data-overall': '' })}</tbody>
        </table>
        {groups.map((g) => (
          <table key={g.id} className={table} data-group={g.id}>
            <caption className="pb-1 pt-4 text-left">
              <h3 className="m-0 font-display text-h3 font-bold text-ink">By {g.label.toLowerCase()}</h3>
            </caption>
            {columns}
            {/* The visible column names are at the top of the card; each table repeats them for screen readers. */}
            <thead className="sr-only">{heads(g.label, false)}</thead>
            <tbody>
              {levelsFor(catalog, cohort, g).map((l) => {
                const cell = findCell(shard, yearSet, g.id, l.id)
                const test = vsOverall(shard, yearSet, g.id, l.id)
                const kind = test ? vsOverallKind(test.overallSignificant, test.diff, test.pValue) : null
                const isSelected = selected?.group.id === g.id && selected.level.id === l.id
                return row(l.id, l.label, cell, {
                  strong: !selected || isSelected,
                  bold: isSelected,
                  decimal: roundsAlike(cell, overall, kind),
                  kind,
                  'data-level': l.id,
                  'data-selected': isSelected ? 'true' : undefined,
                })
              })}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  )
}
