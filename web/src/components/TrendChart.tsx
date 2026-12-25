import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { ExportFrame } from '../lib/exports'
import { formatPct, formatRange } from '../lib/format'
import { useChartTheme } from '../lib/theme'
import { trendLayout } from '../lib/trendLayout'
import type { Annotation, TrendRow } from '../lib/trends'
import { useElementWidth } from '../lib/useElementWidth'
import { DownloadPng } from './DownloadPng'
import { TrendPlot } from './TrendPlot'

type Props = {
  /** The heading over the chart: who, by what, and when. */
  title: string
  /** The measure, which leads the drawing's accessible name. */
  measure: string
  rows: TrendRow[]
  /** Series names in fixed display order. */
  series: string[]
  years: readonly number[]
  /** Survey changes: a thin dashed rule between the year before and the year named, explained under the chart. */
  annotations?: Annotation[]
  /** Plain notes under the chart (gaps, suppressed points). */
  notes?: string[]
  /** The downloaded image: its file name and what it is framed with besides the notes. */
  download: { filename: string; frame: Pick<ExportFrame, 'title' | 'subtitle' | 'crisis'> }
}

/** The downloaded image is always this wide, whatever screen it is saved from. */
const EXPORT_WIDTH = 860
/** Half the widest tooltip, which keeps it inside the chart. */
const TIP_HALF = 112

/** The trend chart with its heading, key, notes and download. Pointing at a dot, or tapping it, gives the exact estimate and interval. */
export function TrendChart({ title, measure, rows, series, years, annotations = [], notes = [], download }: Props) {
  const theme = useChartTheme()
  const box = useRef<HTMLDivElement>(null)
  const exportRef = useRef<SVGSVGElement>(null)
  const width = useElementWidth(box, 720)
  const ids = { heading: useId(), notes: useId() }
  const changes = useMemo(() => [...new Set(annotations.map((a) => a.year))], [annotations])
  const layout = useMemo(() => trendLayout({ rows, series, years, width: Math.max(width, 260), changes }), [rows, series, years, width, changes])
  const forExport = useMemo(() => trendLayout({ rows, series, years, width: EXPORT_WIDTH, changes, tall: true }), [rows, series, years, changes])
  const [active, setActive] = useState<{ series: string; year: number } | null>(null)
  const points = layout.panels.flatMap((p) => p.points)
  const tip = points.find((p) => p.row.series === active?.series && p.row.year === active.year) ?? null

  const others = series.length > 2 ? 'Other groups' : 'Other group'
  const label = `${measure}: ${title}`

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const frame = event.currentTarget.getBoundingClientRect()
    const [x, y] = [event.clientX - frame.left, event.clientY - frame.top]
    const near = points.map((p) => ({ p, d: Math.hypot(p.x - x, (p.y - y) / 2) })).sort((a, b) => a.d - b.d)[0]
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

  const exportNotes = [...annotations.map((a) => `Survey change: ${a.label}`), ...notes]
  return (
    <figure className="m-0" aria-labelledby={ids.heading} aria-describedby={notes.length || annotations.length ? ids.notes : undefined}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id={ids.heading} className="m-0 font-display text-h2 font-bold text-ink">{title.split(/(\d+–\d+)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part))}</h2>
        <ul className="m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1 p-0 text-sm text-ink" aria-label="Key">
          <li className="flex items-center gap-2">
            <span className="h-5 w-3.5 shrink-0 rounded-[5px] bg-data/28" aria-hidden="true" />
            95% CI
          </li>
          {series.length > 1 ? (
            <li className="flex items-center gap-2">
              <span className="h-0.5 w-5 shrink-0 rounded-full bg-muted/40" aria-hidden="true" />
              {others}
            </li>
          ) : null}
        </ul>
      </div>
      <div ref={box} data-testid="trend-chart" className="relative mt-3" onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => (e.pointerType === 'mouse' ? setActive(null) : undefined)}>
        <TrendPlot layout={layout} label={label} theme={theme} active={tip} />
        {tip ? (
          <div
            data-testid="trend-tip"
            className="pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-sm leading-5 text-surface shadow-lg"
            style={{ left: Math.min(Math.max(tip.x, TIP_HALF), Math.max(width - TIP_HALF, TIP_HALF)), top: tip.labelY - 20 }}
            aria-hidden="true"
          >
            <span className="block font-semibold">{series.length > 1 ? `${tip.row.series}, ` : ''}{tip.row.year}: {formatPct(tip.row.p, 1)}</span>
            <span className="block">95% CI {formatRange(tip.row.lo, tip.row.hi)}</span>
          </div>
        ) : null}
      </div>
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
            {years.map((year) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                {series.map((s) => {
                  const row = rows.find((r) => r.year === year && r.series === s)
                  return <td key={s}>{row && row.p !== null && row.lo !== null && row.hi !== null ? `${formatPct(row.p, 1)} (95% confidence interval ${formatRange(row.lo, row.hi)})` : row?.suppressed ? 'Not shown' : 'Not available'}</td>
                })}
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
          frame={{
            ...download.frame,
            hint: `Bars show 95% confidence intervals.${series.length > 1 ? ` Gray lines show the ${others.toLowerCase()}.` : ''}`,
            notes: exportNotes,
          }}
        />
      </div>
    </figure>
  )
}
