import { useId } from 'react'

type Props = {
  /** The years, and where each stands on the chart, in pixels. */
  years: { year: number; x: number }[]
  value: number
  onChange: (year: number) => void
}

/** A phone's finger, and the least a button is wide and tall. */
const FINGER = 44

/** The years under a trend chart as buttons, each below its own dots. Their text has the size of the chart's, which does not grow with the page's either. */
export function YearPicker({ years, value, onChange }: Props) {
  const name = useId()
  // The buttons share the space between the years, so a tap between two of them still counts.
  const width = Math.max(FINGER, years.length > 1 ? Math.min(72, years[1].x - years[0].x) : 0)
  return (
    <fieldset className="relative m-0 h-11 min-w-0 border-0 p-0">
      <legend className="sr-only">Year</legend>
      {years.map(({ year, x }) => (
        <label key={year} className="absolute inset-y-0 flex -translate-x-1/2 cursor-pointer items-center justify-center" style={{ left: x, width }}>
          <input type="radio" name={name} checked={year === value} onChange={() => onChange(year)} className="peer sr-only" />
          <span
            className={`rounded-full px-1.5 py-1 text-[13px] leading-5 ring-1 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${year === value ? 'bg-surface-cool font-semibold text-ink ring-ink-2' : 'bg-surface text-ink-2 ring-line'}`}
          >
            {year}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
