import { useId, type ReactNode } from 'react'
import type { Group, Level } from '../lib/catalog'
import type { Cell } from '../lib/data'
import { formatPct, formatRange, formatShare } from '../lib/format'
import { axisLabel, type Axis } from '../lib/axis'
import { reported, roundsAlike } from '../lib/groups'
import type { VsOverallKind } from '../lib/takeaways'
import { SuppressedValue } from './SuppressedValue'

/** One level of a group: its estimate and how it differs from everyone (null when it was not tested). */
export type LevelRow = { level: Level; cell: Cell | undefined; kind: VsOverallKind | null }

type Props = {
  group: Group
  rows: LevelRow[]
  /** Everyone's estimate: the first row, and the line down the plot. */
  overall: Cell | undefined
  /** The row for everyone, e.g. "All teens". */
  everyone: string
  /** What the last column compares with, e.g. "all teens". */
  versus: string
  /** The axis, shared by every chart on the page. */
  scale: Axis
  /** Everyone's value gets one decimal, because a row rounds to the same number but is Higher or Lower. */
  precise: boolean
}

/** A level's label that may wrap, but never inside "(non-Hispanic)". */
const wrapLabel = (label: string): ReactNode => label.split(/(\(non-Hispanic\))/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part))

const KIND_LABEL: Record<VsOverallKind, string> = { higher: 'Higher', lower: 'Lower', similar: 'Similar' }

/**
 * The columns, the same in every chart so they line up down the page: label, plot (from the sm breakpoint up), estimate,
 * comparison. The label column is as wide as the longest label needs (--label-col, set by GroupComparison). On phones the plot runs across the whole row under the label instead, so it is as wide as the card allows.
 */
const LABEL_COL = 'w-[52%] sm:w-(--label-col)'
const ESTIMATE_COL = 'w-[23%] sm:w-20'
const VERSUS_COL = 'w-[25%] sm:w-26'
/** The plot column's own edges, for the gridlines drawn once behind the rows: 5 + 6.5 rem of columns and the 1.5 rem gap (pr-6). */
const PLOT_EDGES = 'left-(--label-col) right-[13rem]'
/** A phone plot fills the row, so it is as wide as the table: its cell is 52% of it. */
const PHONE_PLOT = 'w-[calc(100%/0.52)] sm:hidden'

/**
 * One group's chart. Every level is a row: its estimate as a dot, its 95% interval as a bar, the number, and whether it
 * differs from everyone (only when both tests say so). Everyone comes first and is also the line down the plot.
 */
export function GroupDotPlot({ group, rows, overall, everyone, versus, scale, precise }: Props) {
  const titleId = useId()
  const { min, max, ticks } = scale
  const at = (pct: number) => `${((pct - min) * 100) / (max - min)}%`
  const pos = (p: number) => at(p * 100)
  const reference = () => (reported(overall) ? <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-2" style={{ left: pos(overall.p) }} /> : null)

  const marks = (cell: Cell | undefined) =>
    reported(cell) ? (
      <>
        <span className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-data/35" style={{ left: pos(cell.lo), width: `calc(${pos(cell.hi)} - ${pos(cell.lo)})` }} />
        <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-data" style={{ left: pos(cell.p) }} />
      </>
    ) : null
  const axis = (className: string) => (
    <div className={`relative h-4 text-xs font-normal text-muted ${className}`} aria-hidden="true" data-axis={`${min}-${max}`}>
      {ticks.map((t, i) => (
        <span key={t} className={`absolute ${i === 0 ? 'max-sm:translate-x-0' : i === ticks.length - 1 ? 'max-sm:-translate-x-full' : ''} -translate-x-1/2`} style={{ left: at(t) }}>
          {axisLabel(t, scale)}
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

  const row = (key: string, label: ReactNode, cell: Cell | undefined, { bold = false, decimal, kind, ...attrs }: { bold?: boolean; decimal: boolean; kind: VsOverallKind | null } & Record<`data-${string}`, string | undefined>) => (
    <tr key={key} {...attrs}>
      <th scope="row" className={`py-1.5 text-left align-middle ${bold ? 'font-bold' : 'font-normal'}`} data-group-label="">
        <span className="block pr-3">{label}</span>
        {reported(cell) ? (
          <div className={`relative mt-1 h-4 ${PHONE_PLOT}`} aria-hidden="true">
            <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
            {reference()}
            {marks(cell)}
          </div>
        ) : null}
      </th>
      <td className="hidden pr-6 align-middle sm:table-cell" aria-hidden="true">
        <div className="relative h-6">{marks(cell)}</div>
      </td>
      <td className={`tabular py-1.5 pr-2 align-top sm:align-middle ${bold ? 'font-bold' : ''}`}>{estimate(cell, decimal)}</td>
      <td className={`py-1.5 align-top sm:align-middle ${kind === 'higher' || kind === 'lower' ? 'font-bold text-ink' : 'text-ink-2'}`}>{reported(cell) && kind ? KIND_LABEL[kind] : null}</td>
    </tr>
  )

  return (
    <div className="rounded-3xl border border-line bg-surface px-4 py-4 sm:px-6" data-comparison={group.id}>
      <h3 id={titleId} className="m-0 font-display text-h3 font-bold text-ink">By {group.label.toLowerCase()}</h3>
      <div className="relative mt-2">
        <div className={`absolute bottom-0 top-6 hidden sm:block ${PLOT_EDGES}`} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute inset-y-0 w-px -translate-x-1/2 bg-line" style={{ left: at(t) }} />
          ))}
          {reference()}
        </div>
        <table className="relative w-full table-fixed border-collapse text-sm text-ink sm:text-[0.9375rem]" data-group={group.id} aria-labelledby={titleId}>
          <colgroup>
            <col className={LABEL_COL} />
            <col className="hidden sm:table-column" />
            <col className={ESTIMATE_COL} />
            <col className={VERSUS_COL} />
          </colgroup>
          <thead>
            {/* The background keeps the gridlines behind the rows only, however many lines the headings take. */}
            <tr className="bg-surface text-left align-bottom text-ink-2">
              <th scope="col" className="pb-1 font-semibold">
                <span className="sr-only">{group.label}</span>
                {axis(PHONE_PLOT)}
              </th>
              <td className="hidden pb-1 pr-6 sm:table-cell" aria-hidden="true">{axis('')}</td>
              {/* On phones the axis runs under these names, across the whole row. */}
              <th scope="col" className="pb-7 pr-2 font-semibold sm:pb-1">Estimate</th>
              <th scope="col" className="pb-7 font-semibold sm:pb-1">vs. {versus}</th>
            </tr>
          </thead>
          <tbody>
            {row('everyone', everyone, overall, { bold: true, decimal: precise, kind: null, 'data-overall': '' })}
            {rows.map(({ level, cell, kind }) => row(level.id, wrapLabel(level.label), cell, { decimal: roundsAlike(cell, overall, kind), kind, 'data-level': level.id }))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
