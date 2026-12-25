import type { Cell } from '../lib/data'
import { formatPct, formatShare } from '../lib/format'
import { isWideInterval } from '../lib/takeaways'

type Props = {
  /** The year the estimate is for. */
  year: number
  cell: Cell
  /** Who the share is out of, e.g. "teens ages 12–17 who had a major depressive episode in the past year". */
  population: string
  /** Takeaway sentences, already checked for significance (see lib/takeaways.ts). */
  sentences: string[]
}

/** The explorer's estimate card: the number, who it is out of and when, then plain sentences. */
export function EstimateCard({ year, cell, population, sentences }: Props) {
  const suppressed = cell.suppressed || cell.p === null
  // One rule for an imprecise estimate (lib/takeaways.ts): the number becomes the range (one decimal, like every interval), badged, and the sentence gives the range too.
  const wide = !suppressed && isWideInterval(cell.lo, cell.hi)
  const value = suppressed ? 'Not shown' : wide ? `${formatPct(cell.lo as number, 1)}–${formatPct(cell.hi as number, 1)}` : formatShare(cell.p as number)
  return (
    <article className="rounded-2xl bg-surface p-4 shadow-[0_2px_0_var(--line),0_12px_32px_-18px_rgba(30,34,64,0.35)] ring-1 ring-line sm:p-6" aria-label="Estimate">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p
          className={`tabular m-0 font-display leading-none ${suppressed ? 'text-h2 font-bold text-ink-2' : wide ? 'text-number font-bold text-ink-2' : 'text-number font-extrabold text-ink'}`}
          data-testid="estimate-value"
        >
          {value}
        </p>
        {wide ? (
          <span className="rounded-full bg-surface-cool px-3 py-1 text-xs font-semibold text-ink" data-testid="wide-margin">
            Wide margin of error
          </span>
        ) : null}
      </div>
      {wide ? <p className="m-0 mt-1 text-base font-semibold text-ink">best estimate {formatShare(cell.p as number)}</p> : null}
      <p className="m-0 mt-2 text-sm text-ink-2" data-testid="estimate-of">
        of {population} · {year}
      </p>
      <div className="mt-3 space-y-1 text-lede text-ink">
        {sentences.map((s) => (
          <p key={s} className="m-0">{s}</p>
        ))}
      </div>
    </article>
  )
}
