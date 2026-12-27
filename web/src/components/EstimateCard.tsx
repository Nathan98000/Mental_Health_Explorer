import type { ReactNode } from 'react'
import { RAISED_CARD } from '../lib/cards'
import type { Cell } from '../lib/data'
import { formatPct, formatShare } from '../lib/format'
import { isWideInterval } from '../lib/takeaways'
import { PeopleChart } from './PeopleChart'

type Props = {
  /** The year the estimate is for. */
  year: number
  cell: Cell
  /** Who the share is out of, e.g. "teens ages 12–17 who had a major depressive episode in the past year". */
  population: string
  /** The number in words (see lib/takeaways.ts). */
  sentence: string
  /** The picture's download, under it. */
  children?: ReactNode
}

/** The explorer's estimate card: the number, who it is out of and when, one plain sentence, and the share as a picture of 100 people. */
export function EstimateCard({ year, cell, population, sentence, children }: Props) {
  const suppressed = cell.suppressed || cell.p === null
  // One rule for an imprecise estimate (lib/takeaways.ts): the number becomes the range (one decimal, like every interval), badged, and the sentence gives the range too.
  const wide = !suppressed && isWideInterval(cell.lo, cell.hi)
  const value = suppressed ? 'Not shown' : wide ? `${formatPct(cell.lo as number, 1)}–${formatPct(cell.hi as number, 1)}` : formatShare(cell.p as number)
  // The picture shows one number, so it is left out when the card gives a range or nothing.
  const picture = !suppressed && !wide
  return (
    <article className={`overflow-hidden ${RAISED_CARD}`} aria-label="Estimate">
      <div className={picture ? 'grid sideways:grid-cols-2 lg:grid-cols-2' : ''}>
        {/* A little above the middle, which keeps the number high on a laptop screen. */}
        <div className={`min-w-0 p-5 sm:p-8 sideways:p-5 ${picture ? 'sideways:self-center lg:self-center lg:pt-5 lg:pb-11' : ''}`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* The number has the color of the filled figures beside it. */}
            <p
              className={`tabular m-0 font-display leading-none ${suppressed ? 'text-h2 font-bold text-ink-2' : wide ? 'text-number font-bold text-ink-2' : 'text-number font-extrabold text-data lg:text-[6rem]'}`}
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
            of {population}{'\u00a0·\u00a0'}{year}
          </p>
          <p className="m-0 mt-3 text-lede text-ink">{sentence}</p>
        </div>
        {picture ? (
          <div className="flex min-w-0 flex-col items-start justify-center gap-y-4 bg-data/8 p-5 sm:p-8 sideways:p-5 lg:py-6" data-testid="people-chart">
            <PeopleChart p={cell.p as number} population={population} />
            {children}
          </div>
        ) : null}
      </div>
    </article>
  )
}
