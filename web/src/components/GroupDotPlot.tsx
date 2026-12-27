import { Fragment, useId, useState, type ReactNode } from 'react'
import type { Group, Level } from '../lib/catalog'
import type { Cell } from '../lib/data'
import { formatPct, formatRange, formatShare } from '../lib/format'
import { axisLabel, type Axis } from '../lib/axis'
import { reported, roundsAlike } from '../lib/groups'
import { suppressedTakeaway, type VsOverallKind } from '../lib/takeaways'
import { MOUSE, useMediaQuery } from '../lib/useMediaQuery'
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
  /** The first chart on the page. Phones show the row for everyone only there: the key, always in view, has the number. */
  first: boolean
}

const NON_HISPANIC = '(non-Hispanic)'

/** A level's label that may wrap, but never inside "(non-Hispanic)". Phones say that once, under the title, so there it is only for screen readers. */
const levelLabel = (label: string): ReactNode =>
  label.split(NON_HISPANIC).flatMap((part, i) => (i ? [<span key={i} className="whitespace-nowrap max-sm:sr-only">{NON_HISPANIC}</span>, part] : [part]))

/** Who the groups are, "All except Hispanic or Latino", when their labels say non-Hispanic; null when none does. */
function nonHispanicGroups(levels: Level[]): string | null {
  const others = levels.filter((l) => !l.label.includes(NON_HISPANIC)).map((l) => l.label)
  if (others.length === levels.length) return null
  return others.length ? `All except ${others.join(' and ')}` : 'All groups'
}

const KIND_LABEL: Record<VsOverallKind, string> = { higher: 'Higher', lower: 'Lower', similar: 'Similar' }

/**
 * The columns, the same in every chart so they line up down the page: label, plot (from the sm breakpoint up), estimate,
 * comparison. The label column is as wide as the longest label needs (--label-col, set by GroupComparison). On phones the
 * last two are only as wide as their text, at the right edge, and the plot is a row of its own under the label, as wide as the card allows.
 */
const LABEL_COL = 'w-full sm:w-(--label-col)'
const ESTIMATE_COL = 'sm:w-20'
const VERSUS_COL = 'sm:w-26'
/** The plot's own edges, for the lines drawn once behind the rows: from sm up, 5 + 6.5 rem of columns and the 1.5 rem gap (pr-6). */
const PLOT_EDGES = 'inset-x-0 sm:left-(--label-col) sm:right-[13rem]'
/** Text on a phone stands on top of the lines behind the rows, so it covers them. */
const OVER_LINES = 'max-sm:box-decoration-clone max-sm:bg-surface max-sm:py-0.5'

/**
 * One group's chart. Every level is a row: its estimate as a dot, its 95% interval as a bar, the number, and whether it
 * differs from everyone (only when both tests say so). Everyone comes first and is also the line down the plot. Choosing a
 * row opens its exact numbers under it or, on a touch screen, why there are none.
 */
export function GroupDotPlot({ group, rows, overall, everyone, versus, scale, precise, first }: Props) {
  const id = useId()
  const titleId = `${id}-title`
  const [open, setOpen] = useState<string | null>(null)
  const mouse = useMediaQuery(MOUSE)
  const { min, max, ticks } = scale
  const at = (pct: number) => `${((pct - min) * 100) / (max - min)}%`
  const pos = (p: number) => at(p * 100)
  const nonHispanic = nonHispanicGroups(rows.map((r) => r.level))

  const marks = (cell: Cell | undefined) =>
    reported(cell) ? (
      <>
        <span className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-data-soft" style={{ left: pos(cell.lo), width: `calc(${pos(cell.hi)} - ${pos(cell.lo)})` }} />
        {/* The line for everyone again, over the bar, with a rim at its sides that sets it off. */}
        {reported(overall) ? <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-2 shadow-[1px_0_var(--surface),-1px_0_var(--surface)]" style={{ left: pos(overall.p) }} /> : null}
        <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-data ring-1 ring-surface" style={{ left: pos(cell.p) }} />
      </>
    ) : null
  const axis = (
    <div className="relative h-4 text-xs font-normal text-muted" data-axis={`${min}-${max}`}>
      {ticks.map((t, i) => (
        <span key={t} className={`absolute ${i === 0 ? 'max-sm:translate-x-0' : i === ticks.length - 1 ? 'max-sm:-translate-x-full' : ''} -translate-x-1/2`} style={{ left: at(t) }}>
          {axisLabel(t, scale)}
        </span>
      ))}
    </div>
  )

  const row = (key: string, label: ReactNode, cell: Cell | undefined, { bold = false, decimal, kind, className = '', ...attrs }: { bold?: boolean; decimal: boolean; kind: VsOverallKind | null; className?: string } & Record<`data-${string}`, string | undefined>) => {
    const shown = reported(cell)
    // With a mouse, "Not shown" has a note of its own instead (SuppressedValue).
    const opens = shown || (!mouse && cell !== undefined)
    const isOpen = opens && open === key
    const detailId = `${id}-${key}`
    // The whole row can be tapped. The number in it, or "Not shown", is the button, so the keyboard and screen readers have one too; its clicks end up here.
    const onClick = opens ? () => setOpen(isOpen ? null : key) : undefined
    const tappable = opens ? 'group/row cursor-pointer' : ''
    const expands = { type: 'button', 'aria-expanded': isOpen, 'aria-controls': isOpen ? detailId : undefined } as const
    return (
      <Fragment key={key}>
        <tr className={`${tappable} ${className}`} onClick={onClick} {...attrs}>
          <th scope="row" className={`wrap-anywhere py-1.5 pr-3 text-left align-top max-sm:pr-1 sm:align-middle ${shown ? 'max-sm:pb-0.5' : 'max-sm:pb-3'} ${bold ? 'font-bold' : 'font-normal'}`} data-group-label="">
            <span className={OVER_LINES}>{label}</span>
          </th>
          <td className="hidden pr-6 align-middle sm:table-cell" aria-hidden="true">
            <div className="relative h-6">{marks(cell)}</div>
          </td>
          {shown ? (
            <>
              <td className={`tabular whitespace-nowrap py-1.5 pr-2 align-top max-sm:pb-0.5 max-sm:text-right sm:align-middle ${bold ? 'font-bold' : ''}`}>
                <button {...expands} className="-my-0.5 inline-flex min-h-6 min-w-6 cursor-pointer items-center rounded decoration-dotted underline-offset-4 group-hover/row:underline max-sm:bg-surface max-sm:pl-1">
                  {decimal ? formatPct(cell.p, 1) : formatShare(cell.p)}
                  <span className="sr-only"> (95% confidence interval {formatRange(cell.lo, cell.hi)})</span>
                </button>
              </td>
              <td className={`whitespace-nowrap py-1.5 align-top max-sm:min-w-14 max-sm:pb-0.5 max-sm:text-right sm:align-middle ${kind === 'higher' || kind === 'lower' ? 'font-bold text-ink' : 'text-ink-2'}`}>
                {kind ? <span className={`${OVER_LINES} max-sm:pl-1`}>{KIND_LABEL[kind]}</span> : null}
              </td>
            </>
          ) : (
            <td colSpan={2} className="py-1.5 align-top max-sm:text-right sm:align-middle">
              <span className="-my-0.5 inline-flex max-sm:bg-surface max-sm:pl-1">
                {!cell ? (
                  <span className="whitespace-nowrap text-muted">Not available</span>
                ) : mouse ? (
                  <SuppressedValue reason={cell.reason} />
                ) : (
                  <button {...expands} className="inline-flex min-h-6 cursor-pointer items-center whitespace-nowrap rounded text-ink-2 underline decoration-dotted underline-offset-4">Not shown</button>
                )}
              </span>
            </td>
          )}
        </tr>
        {shown ? (
          <tr className={`cursor-pointer sm:hidden ${className}`} onClick={onClick} aria-hidden="true">
            <td colSpan={3} className="pb-2">
              <div className="relative h-4">
                <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                {marks(cell)}
              </div>
            </td>
          </tr>
        ) : null}
        {isOpen ? (
          <tr id={detailId} data-detail={key} className={className}>
            <td className="hidden sm:table-cell" />
            <td colSpan={3} className="pb-3 text-sm text-ink-2">
              <div className="rounded-xl bg-surface-cool px-3 py-2">
                {shown ? (
                  <>
                    <strong className="font-semibold text-ink">{formatPct(cell.p, 1)}</strong>, 95% confidence interval <span className="whitespace-nowrap">{formatRange(cell.lo, cell.hi)}</span>
                  </>
                ) : suppressedTakeaway(cell?.reason)}
              </div>
            </td>
          </tr>
        ) : null}
      </Fragment>
    )
  }

  return (
    <div className="rounded-3xl border border-line bg-surface px-4 py-4 max-sm:scroll-mt-16 sm:px-6" data-comparison={group.id}>
      <h3 id={titleId} tabIndex={-1} className="m-0 font-display text-h3 font-bold text-ink outline-none">By {group.label.toLowerCase()}</h3>
      {nonHispanic ? <p className="m-0 mt-0.5 text-sm text-ink-2 sm:hidden">{nonHispanic} are <span className="whitespace-nowrap">non-Hispanic</span>.</p> : null}
      <div className="relative mt-2">
        <div className={`absolute bottom-0 top-6 ${PLOT_EDGES}`} aria-hidden="true">
          {/* Not at the ends on phones, where the text of the rows starts and stops. */}
          {ticks.map((t, i) => (
            <span key={t} className={`absolute inset-y-0 w-px -translate-x-1/2 bg-line ${i === 0 || i === ticks.length - 1 ? 'max-sm:hidden' : ''}`} style={{ left: at(t) }} />
          ))}
          {reported(overall) ? <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-2" style={{ left: pos(overall.p) }} data-reference="" /> : null}
        </div>
        <table className="relative w-full border-collapse text-sm text-ink sm:table-fixed sm:text-[0.9375rem]" data-group={group.id} aria-labelledby={titleId}>
          <colgroup>
            <col className={LABEL_COL} />
            <col className="hidden sm:table-column" />
            <col className={ESTIMATE_COL} />
            <col className={VERSUS_COL} />
          </colgroup>
          <thead>
            {/* The background keeps the gridlines behind the rows only, however many lines the headings take. Phones have no room for the headings: the key says what the marks and words mean. */}
            <tr className="bg-surface text-left align-bottom text-ink-2">
              <th scope="col" className="font-semibold max-sm:p-0 sm:pb-1">
                <span className="sr-only">{group.label}</span>
              </th>
              <td className="hidden pb-1 pr-6 sm:table-cell" aria-hidden="true">{axis}</td>
              <th scope="col" className="font-semibold max-sm:p-0 sm:pb-1 sm:pr-2"><span className="max-sm:sr-only">Estimate</span></th>
              <th scope="col" className="font-semibold max-sm:p-0 sm:pb-1"><span className="max-sm:sr-only">vs. {versus}</span></th>
            </tr>
            <tr className="bg-surface sm:hidden" aria-hidden="true">
              <td colSpan={3} className="pb-2">{axis}</td>
            </tr>
          </thead>
          <tbody>
            {row('everyone', everyone, overall, { bold: true, decimal: precise, kind: null, className: first ? '' : 'max-sm:hidden', 'data-overall': '' })}
            {rows.map(({ level, cell, kind }) => row(level.id, levelLabel(level.label), cell, { decimal: roundsAlike(cell, overall, kind), kind, 'data-level': level.id }))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
