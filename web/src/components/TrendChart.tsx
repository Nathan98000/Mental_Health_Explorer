import { useEffect, useId, useMemo, useRef, useState, type MouseEvent } from 'react'
import { formatPct } from '../lib/format'
import { groupColors, useChartTheme } from '../lib/theme'
import { NAME_LINE, trendLayout } from '../lib/trendLayout'
import type { Annotation, TrendRow } from '../lib/trends'
import { useElementWidth } from '../lib/useElementWidth'
import { DownloadPng } from './DownloadPng'
import { TrendPlot } from './TrendPlot'
import { YearPicker } from './YearPicker'

type Props = {
  /** The heading over the chart: who, by what, and when. */
  title: string
  /** The measure, as the page's own title: it leads the drawing's accessible name and titles the downloaded image. */
  measure: string
  rows: TrendRow[]
  /** Series names in fixed display order. */
  series: string[]
  years: readonly number[]
  /** Survey changes: a thin dashed rule between the year before and the year named, explained under the chart. */
  annotations?: Annotation[]
  /** Plain notes under the chart (gaps, suppressed points). */
  notes?: string[]
  /** The downloaded image: its file name, and notes the page has elsewhere. It has the titles the page shows. */
  download: { filename: string; notes?: string[] }
}

/** The downloaded image has the shape of the chart on the screen: wide, or narrow enough to read on the phone that saved it. */
const IMAGE_WIDTH = { wide: 860, narrow: 440 }
/** Half the widest tooltip, which keeps it inside the chart. */
const TIP_HALF = 128

/**
 * The trend chart with its heading, key, notes and download. Pointing at a dot, or tapping it, gives the exact estimate. A
 * phone has no room for the names of groups beside their lines, and its dots are too close together to tap: there a year is
 * chosen, by its button or anywhere above it, and the key gives every group's exact estimate for it.
 */
export function TrendChart({ title, measure, rows, series, years, annotations = [], notes = [], download }: Props) {
  const theme = useChartTheme()
  const box = useRef<HTMLDivElement>(null)
  const exportRef = useRef<SVGSVGElement>(null)
  const width = useElementWidth(box, 720)
  const ids = { heading: useId(), notes: useId() }
  const changes = useMemo(() => [...new Set(annotations.map((a) => a.year))], [annotations])
  const layout = useMemo(() => trendLayout({ rows, series, years, width: Math.max(width, 260), changes }), [rows, series, years, width, changes])
  const forExport = useMemo(() => trendLayout({ rows, series, years, width: IMAGE_WIDTH[layout.wide ? 'wide' : 'narrow'], changes, image: true }), [rows, series, years, changes, layout.wide])
  const [chosen, setChosen] = useState<number | null>(null)
  const [active, setActive] = useState<{ series: string; year: number } | null>(null)
  const points = layout.groups.flatMap((g) => g.points)
  const split = series.length > 1
  const tip = points.find((p) => p.row.series === active?.series && p.row.year === active.year) ?? null

  const colors = groupColors(theme, series.length)
  const label = `${measure}: ${title}`
  const byYear = split && !layout.wide && layout.order.length > 0
  // The latest year until another is chosen; the choice carries over to the next split or measure that has the year.
  const year = chosen !== null && years.includes(chosen) ? chosen : years[years.length - 1]
  const valueOf = (y: number, name: string) => {
    const row = rows.find((r) => r.year === y && r.series === name)
    return row && row.p !== null ? formatPct(row.p, 1) : row?.suppressed ? 'Not shown' : 'Not available'
  }

  const point = (event: MouseEvent<HTMLDivElement>) => {
    const frame = event.currentTarget.getBoundingClientRect()
    const [x, y] = [event.clientX - frame.left, event.clientY - frame.top]
    if (byYear) {
      setChosen(layout.years.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).year)
      return
    }
    // A label beside the lines stands for the last dot of its line.
    const spots = layout.groups.flatMap((g) => [
      ...g.points.map((p) => ({ p, d: Math.hypot(p.x - x, (p.y - y) / 2) })),
      ...(g.end && x > layout.right ? [{ p: g.points[g.points.length - 1], d: Math.abs(g.end.y + ((Math.max(1, g.end.name.length) - 1) * NAME_LINE) / 2 - y) }] : []),
    ])
    const near = spots.sort((a, b) => a.d - b.d)[0]
    setActive(near && near.d < 60 ? near.p.row : null)
  }
  // A tap leaves its tooltip open until the next tap somewhere else.
  useEffect(() => {
    if (!tip) return
    const close = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setActive(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [tip])

  // The key goes along where the lines carry no names.
  const exportKey = split && !forExport.named ? forExport.order.map((i) => ({ color: colors[i].mark, label: series[i] })) : []
  const exportNotes = [...annotations.map((a) => `Survey change: ${a.label}`), ...notes, ...(download.notes ?? [])]
  return (
    <figure className="m-0" aria-labelledby={ids.heading} aria-describedby={notes.length || annotations.length ? ids.notes : undefined}>
      <h2 id={ids.heading} className="m-0 font-display text-h2 font-bold text-ink">{title.split(/(\d+–\d+)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part))}</h2>
      {byYear ? (
        <div className="mt-2 text-sm">
          <p className="m-0 flex flex-wrap justify-between gap-x-4 text-ink-2"><strong className="font-semibold text-ink" data-testid="key-year">{year}</strong> Tap a year for its numbers</p>
          {/* In the order of the lines' ends, so a name can be matched to its line by more than its color. */}
          <ul className="mt-1 mb-0 grid list-none grid-cols-[minmax(0,1fr)_max-content] gap-x-4 gap-y-1 p-0 text-ink" aria-label="Key">
            {layout.order.map((i) => (
              <li key={series[i]} className="col-span-2 grid grid-cols-subgrid">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i].mark }} aria-hidden="true" />
                  {series[i]}
                </span>
                <strong className="tabular text-right font-bold" style={{ color: colors[i].text }}>{valueOf(year, series[i])}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* A tap is a click, which a finger that only scrolls past never makes. */}
      <div
        ref={box}
        data-testid="trend-chart"
        className="relative mt-3"
        onClick={point}
        onPointerMove={(e) => (e.pointerType === 'mouse' && !byYear ? point(e) : undefined)}
        onPointerLeave={(e) => (e.pointerType === 'mouse' ? setActive(null) : undefined)}
      >
        <TrendPlot layout={layout} label={label} theme={theme} active={tip} picked={byYear ? year : undefined} />
        {tip ? (
          <div
            data-testid="trend-tip"
            className="pointer-events-none absolute z-10 w-max max-w-64 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-sm leading-5 text-surface shadow-lg"
            style={{ left: Math.min(Math.max(tip.x, TIP_HALF), Math.max(width - TIP_HALF, TIP_HALF)), top: tip.y - 14 }}
            aria-hidden="true"
          >
            {split ? `${tip.row.series}, ` : ''}{tip.row.year}: <strong className="font-semibold">{formatPct(tip.row.p, 1)}</strong>
          </div>
        ) : null}
      </div>
      {/* Over the room the drawing leaves for its years. */}
      {byYear ? <div className="-mt-5"><YearPicker years={layout.years} value={year} onChange={setChosen} /></div> : null}
      {/* The same numbers for screen readers. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              {series.map((s) => <th key={s} scope="col">{s}</th>)}
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y}>
                <th scope="row">{y}</th>
                {series.map((s) => <td key={s}>{valueOf(y, s)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length || annotations.length ? (
        <ul id={ids.notes} className="mt-3 mb-0 list-none space-y-1 p-0 text-sm text-ink-2">
          {annotations.map((a) => (
            <li key={a.label}><strong className="font-semibold">Survey change:</strong> {a.label}</li>
          ))}
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      ) : null}
      <div className="mt-4">
        <div hidden>
          <TrendPlot ref={exportRef} layout={forExport} label={label} theme={theme} />
        </div>
        <DownloadPng
          getSvg={() => exportRef.current}
          filename={download.filename}
          frame={{ title: measure, subtitle: title, key: exportKey, notes: exportNotes }}
        />
      </div>
    </figure>
  )
}
