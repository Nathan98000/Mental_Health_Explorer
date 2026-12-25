import * as Plot from '@observablehq/plot'
import { createElement, useCallback, useEffect, useId, useRef, useState } from 'react'
import { axisLabel, fitAxis } from '../lib/axis'
import type { ExportLegendItem } from '../lib/exports'
import { formatPct, formatRange, formatShare } from '../lib/format'
import { dodgeLabels, LABEL_GAP, LABEL_OFFSET, labelMarginRight, NARROW_MARGIN_RIGHT, NARROW_WIDTH, truncateLabel } from '../lib/labels'
import { SYMBOLS, symbolShape, type SymbolName } from '../lib/symbols'
import { labelColor, useChartTheme, type ChartTheme } from '../lib/theme'
import { ChartExports } from './ChartExports'
import { ScrollTable } from './ScrollTable'
import { SuppressedValue } from './SuppressedValue'

export type TrendRowStatus = 'ok' | 'not_collected' | 'suppressed'

/** One point per year and series; a null `p` is a gap (the year was not collected or the point is suppressed). */
export type TrendRow = { year: number; series: string; p: number | null; lo: number | null; hi: number | null; status: TrendRowStatus; reason?: string | null }

/** A change to the survey taking effect in `year`, drawn as a rule just before that year. */
export type Annotation = { year: number; label: string }

/** The two years compared in the table beside the chart, marked with larger dots. */
export type ChartComparison = { yearA: number; yearB: number }

type Props = {
  /** The heading over the chart. */
  title: string
  /** The measure, when the heading names only the scope: it leads the image's accessible name and titles the downloads. */
  measure?: string
  /** Ids of elements that describe the chart (e.g. the page's headline sentence), added to the figure's description. */
  describedBy?: string
  rows: TrendRow[]
  /** Series names in fixed display order; color slots follow this order. */
  series: string[]
  /** Every year on the axis, so years without a value show as gaps. */
  years: readonly number[]
  caption?: string
  /** Survey changes: a thin dashed rule between the year before and the year named, explained under the chart. */
  annotations?: Annotation[]
  /** Plain notes under the chart (gaps, suppressed points). */
  notes?: string[]
  comparison?: ChartComparison
  /** One color per series; the categorical slots by default (see lib/theme.ts seriesColors). */
  colors?: string[]
  /** Downloads, framed with their own `title` (the finding) or else `measure` or `title`; `crisis` adds the 988 note to suicide measures' images. */
  exports?: { csv: string; filename: string; citation: string; title?: string; subtitle?: string; url?: string; crisis?: boolean }
}

const HEIGHT = 340
/** Downloaded images get a taller chart when they are wide. */
const EXPORT_HEIGHT = 400
/** With more series than this, confidence intervals become per-point rules instead of overlapping bands. */
const BAND_MAX_SERIES = 2
const MARGIN = { top: 16, bottom: 32, left: 48 }
const SVG_NS = 'http://www.w3.org/2000/svg'
/** With this many series or more, each series' dots get their own shape, so lines can be told apart without color. */
const SYMBOL_MIN_SERIES = 3
/** With that many series each one is also drawn this many px to the side of the last, so no dot or interval hides another. */
const SERIES_SHIFT = 6
/** Room between the axis and the first year: for its value beside the dot, or for half a year label on a narrow chart. */
const INSET = { left: 54, right: 10, narrow: 24 }
/** Downloaded images are drawn at least this wide, so a phone download has end labels and room for its title. */
const EXPORT_MIN_WIDTH = 640

function defined(row: TrendRow): row is TrendRow & { p: number; lo: number; hi: number } {
  return row.p !== null && row.lo !== null && row.hi !== null
}

function svgEl(name: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const node = document.createElementNS(SVG_NS, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  if (text !== undefined) node.textContent = text
  return node
}

type Chart = ReturnType<typeof Plot.plot>
type Point = TrendRow & { p: number }
/** How each series is drawn: its color, its dot shape and how far it is shifted sideways. */
type SeriesLook = Map<string, { color: string; symbol: SymbolName; dx: number }>

/** An end label: the value first, then the series' name when there are several. */
function endLabelText(row: Point, single: boolean): string {
  return single ? formatShare(row.p) : `${formatShare(row.p)} ${truncateLabel(row.series)}`
}

function scale(chart: Chart, name: 'x' | 'y'): (value: number) => number {
  const s = chart.scale(name)
  if (!s?.apply) throw new Error(`The chart has no ${name} scale`)
  return (value) => s.apply(value)
}

/**
 * Direct labels in the series colors: each line's first value to the left of its first dot and, at the final year, its value
 * and name to the right. Labels are dodged apart, with a leader line wherever one had to move.
 */
function valueLabels(chart: Chart, points: Point[], side: 'start' | 'end', single: boolean, look: SeriesLook, height: number, theme: ChartTheme): SVGElement {
  const x = scale(chart, 'x')
  const y = scale(chart, 'y')
  const ys = points.map((r) => y(r.p))
  const dodged = dodgeLabels(ys, LABEL_GAP, MARGIN.top + LABEL_GAP / 2, height - MARGIN.bottom - 6)
  const dir = side === 'end' ? 1 : -1
  const g = svgEl('g', { [`data-${side}-labels`]: '', 'aria-hidden': 'true' })
  // Shifted series share one label edge: the dot farthest out on that side sets it.
  const edge = dir * Math.max(...points.map((r) => dir * (x(r.year) + (look.get(r.series)?.dx ?? 0))))
  points.forEach((r, i) => {
    const color = look.get(r.series)?.color ?? theme.ink
    if (Math.abs(dodged[i] - ys[i]) > 0.5) g.append(svgEl('line', { 'data-leader': '', x1: edge + dir * 7, y1: ys[i], x2: edge + dir * (LABEL_OFFSET - 2), y2: dodged[i], stroke: theme.muted, 'stroke-width': 1 }))
    g.append(
      svgEl(
        'text',
        { [`data-${side}-label`]: r.series, x: edge + dir * LABEL_OFFSET, y: dodged[i], dy: '0.35em', fill: labelColor(theme, color), 'font-weight': 700, 'font-size': 14, style: `text-anchor: ${side === 'end' ? 'start' : 'end'}` },
        side === 'end' ? endLabelText(r, single) : formatShare(r.p),
      ),
    )
  })
  return g
}

/** "Not available" at the baseline of every year with no value in any series (the measure was not asked that year). */
function gapYearLabels(chart: Chart, rows: TrendRow[], years: readonly number[], height: number, theme: ChartTheme): SVGElement {
  const x = scale(chart, 'x')
  const g = svgEl('g', { 'data-gap-years': '', 'aria-hidden': 'true' })
  for (const year of years) {
    const inYear = rows.filter((r) => r.year === year)
    if (inYear.length && inYear.every((r) => r.status === 'not_collected')) {
      // Half the label's width clears the axis labels when the first year is the gap.
      g.append(svgEl('text', { 'data-gap-year': year, x: Math.max(x(year), MARGIN.left + 40), y: height - MARGIN.bottom - 8, style: 'text-anchor: middle', fill: theme.muted, 'font-size': 12 }, 'Not available'))
    }
  }
  return g
}

/** "Survey change" rules: a thin dashed line between the year before and the year of the change (or at that year when it is the first), labeled at the top. */
function surveyChangeRules(chart: Chart, annotations: Annotation[], years: readonly number[], height: number, theme: ChartTheme): SVGElement {
  const x = scale(chart, 'x')
  const g = svgEl('g', { 'data-survey-changes': '', 'aria-hidden': 'true' })
  for (const year of [...new Set(annotations.map((a) => a.year))]) {
    const before = years[years.indexOf(year) - 1]
    const px = before === undefined ? x(year) : (x(before) + x(year)) / 2
    g.append(svgEl('line', { 'data-survey-change': year, x1: px, x2: px, y1: MARGIN.top, y2: height - MARGIN.bottom, stroke: theme.ink2, 'stroke-width': 1, 'stroke-dasharray': '4 3' }))
    g.append(svgEl('text', { x: px, y: MARGIN.top - 5, style: 'text-anchor: middle', fill: theme.ink2, 'font-size': 12 }, 'Survey change'))
  }
  return g
}

/** Every point in its series' own shape (with three or more series), larger at the two compared years. */
function seriesPoints(chart: Chart, points: Point[], look: SeriesLook, compared: (r: Point) => boolean, theme: ChartTheme): SVGElement {
  const x = scale(chart, 'x')
  const y = scale(chart, 'y')
  const g = svgEl('g', { 'data-series-points': '', 'aria-hidden': 'true' })
  for (const r of points) {
    const { color, symbol, dx } = look.get(r.series) ?? { color: theme.ink, symbol: 'circle' as const, dx: 0 }
    const large = compared(r)
    const shape = symbolShape(symbol, x(r.year) + dx, y(r.p), large ? 1.45 : 1)
    g.append(svgEl(shape.tag, { ...(large ? { 'data-compared-point': `${r.series} ${r.year}` } : {}), ...shape.attrs, fill: color, stroke: theme.surface, 'stroke-width': large ? 1.75 : 1.25 }))
  }
  return g
}

/** Series colors in slot order. */
function seriesStyle(series: string[], theme: ChartTheme, colors?: string[]): string[] {
  return series.map((_, i) => colors?.[i] ?? theme.series[i % theme.series.length])
}

/** The legend swatch shape for a series, matching its dots on the chart. */
function Swatch({ symbol, color }: { symbol: SymbolName; color: string }) {
  const shape = symbolShape(symbol, 11, 6)
  return (
    <svg width="22" height="12" aria-hidden="true" data-symbol={symbol}>
      <line x1="1" y1="6" x2="21" y2="6" stroke={color} strokeWidth="2.5" />
      {createElement(shape.tag, { ...shape.attrs, fill: color })}
    </svg>
  )
}

/**
 * Line chart of weighted estimates over survey years, with a shaded 95% CI band per series,
 * gaps for missing years, a crosshair tooltip, direct end-of-line labels, an HTML legend,
 * numbered annotations and a table view for screen readers and keyboard users.
 */
export function TrendChart({ title, measure, describedBy, rows, series, years, caption, annotations = [], notes = [], comparison, colors: seriesColors, exports }: Props) {
  const plotRef = useRef<HTMLDivElement>(null)
  const theme = useChartTheme()
  const [width, setWidth] = useState(640)
  const [showTable, setShowTable] = useState(false)
  const headingId = useId()
  const notesId = useId()
  const colors = seriesStyle(series, theme, seriesColors)
  const bands = series.length <= BAND_MAX_SERIES
  const symbols = series.length >= SYMBOL_MIN_SERIES
  const symbolOf = (s: string): SymbolName => (symbols ? SYMBOLS[series.indexOf(s) % SYMBOLS.length] : 'circle')
  const narrow = width < NARROW_WIDTH
  /** Series with at least one drawn point, in the order their lines end, top to bottom (those with no final value last); the others are left out of the legend. */
  const finalValue = (s: string) => rows.find((r) => r.series === s && r.year === years[years.length - 1])?.p ?? -1
  const drawn = series.filter((s) => rows.some((r) => r.series === s && defined(r))).sort((a, b) => finalValue(b) - finalValue(a))
  /** Each series' latest drawn value, shown in the legend when the chart is too narrow for end labels. */
  const lastValue = (s: string) => rows.filter((r) => r.series === s && defined(r)).sort((a, b) => b.year - a.year)[0]?.p ?? null

  useEffect(() => {
    const el = plotRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [showTable])

  /** The whole chart at a given size: marks, compared points, survey-change rules, gap-year labels and value labels. */
  const buildChart = useCallback(
    (width: number, height = HEIGHT): Chart => {
      const colors = seriesStyle(series, theme, seriesColors)
      const narrow = width < NARROW_WIDTH
      const shown = rows.filter(defined)
      const single = series.length === 1
      const look: SeriesLook = new Map(
        series.map((s, i) => [s, { color: colors[i], symbol: symbols ? SYMBOLS[i % SYMBOLS.length] : 'circle', dx: symbols ? (i - (series.length - 1) / 2) * SERIES_SHIFT : 0 }]),
      )
      // Only the final year gets an end label; a series with no point there gets none.
      const ends = narrow ? [] : shown.filter((r) => r.year === years[years.length - 1])
      const starts = narrow ? [] : series.flatMap((s) => shown.filter((r) => r.series === s).sort((a, b) => a.year - b.year).slice(0, 1)).filter((r) => r.year === Math.min(...shown.map((d) => d.year)) && r.year !== years[years.length - 1])
      const axis = fitAxis(shown.map((r) => r.lo), shown.map((r) => r.hi), 6)
      const ticks = axis.ticks.map((t) => t / 100)
      // 95% intervals: shaded bands for one or two series, per-point rules when bands would overlap.
      const intervals: Plot.Markish[] =
        series.length <= BAND_MAX_SERIES
          ? [Plot.areaY(rows, { x: 'year', y1: 'lo', y2: 'hi', fill: 'series', fillOpacity: 0.16 })]
          : series.map((s) =>
              Plot.ruleX(
                shown.filter((r) => r.series === s),
                { x: 'year', y1: 'lo', y2: 'hi', stroke: 'series', strokeWidth: 1.5, strokeOpacity: 0.55, dx: look.get(s)?.dx },
              ),
            )
      const marks: Plot.Markish[] = [
        Plot.gridY(ticks, { stroke: theme.grid, strokeOpacity: 1 }),
        ...intervals,
        // One line per series, so each can carry its own sideways shift.
        ...series.map((s) => Plot.lineY(rows.filter((r) => r.series === s), { x: 'year', y: 'p', stroke: 'series', strokeWidth: 2.5, dx: look.get(s)?.dx })),
        Plot.ruleX(shown, Plot.pointerX({ x: 'year', stroke: theme.muted, strokeDasharray: '3 3' })),
        Plot.tip(
          shown,
          Plot.pointerX({
            x: 'year',
            y: 'p',
            fill: theme.surface,
            stroke: theme.grid,
            title: (d: TrendRow) => `${d.series}, ${d.year}\n${formatPct(d.p as number, 1)}  (95% confidence interval: ${formatRange(d.lo as number, d.hi as number)})`,
          }),
        ),
      ]
      const chart = Plot.plot({
        width,
        height,
        marginLeft: MARGIN.left,
        marginRight: ends.length ? labelMarginRight(ends.map((r) => endLabelText(r, single))) : NARROW_MARGIN_RIGHT,
        marginTop: MARGIN.top,
        marginBottom: MARGIN.bottom,
        style: { fontFamily: 'Inter Variable, system-ui, sans-serif', fontSize: '13px', color: theme.ink2, background: 'transparent' },
        ariaLabel: measure ? `${measure}: ${title}` : title,
        x: { type: 'point', domain: [...years], tickFormat: (d: number) => String(d), label: null, padding: 0, insetLeft: starts.length ? INSET.left : INSET.narrow, insetRight: ends.length ? INSET.right : INSET.narrow, tickSize: 0 },
        y: { domain: [axis.min / 100, axis.max / 100], tickFormat: (_: number, i: number) => axisLabel(axis.ticks[i], axis), label: null, ticks, tickSize: 0 },
        color: { domain: series, range: colors },
        marks,
      })
      chart.setAttribute('role', 'img')
      // The points and labels go under the hover tip.
      const tip = chart.querySelector('[aria-label="tip"]')
      const add = (node: SVGElement) => (tip ? tip.before(node) : chart.append(node))
      const both = comparison ? series.filter((s) => [comparison.yearA, comparison.yearB].every((y) => shown.some((r) => r.series === s && r.year === y))) : []
      add(seriesPoints(chart, shown, look, (r) => both.includes(r.series) && (r.year === comparison?.yearA || r.year === comparison?.yearB), theme))
      if (starts.length) add(valueLabels(chart, starts, 'start', single, look, height, theme))
      if (ends.length) add(valueLabels(chart, ends, 'end', single, look, height, theme))
      if (annotations.length) add(surveyChangeRules(chart, annotations, years, height, theme))
      add(gapYearLabels(chart, rows, years, height, theme))
      // Plot labels each mark's <g>; ARIA prohibits aria-label there, and the svg's own label plus the table view carry the meaning.
      for (const node of chart.querySelectorAll('[aria-label], [aria-description]')) {
        node.removeAttribute('aria-label')
        node.removeAttribute('aria-description')
      }
      return chart
    },
    [rows, series, years, annotations, comparison, seriesColors, theme, title, measure, symbols],
  )

  useEffect(() => {
    const el = plotRef.current
    if (!el || showTable) return
    const chart = buildChart(width)
    el.replaceChildren(chart)
    return () => chart.remove()
  }, [buildChart, width, showTable])

  const tableCell = (row: TrendRow | undefined) => {
    if (!row || row.status === 'not_collected') return <span className="text-muted">Not available</span>
    if (row.status === 'suppressed' || !defined(row)) return <SuppressedValue reason={row.reason ?? null} />
    return `${formatPct(row.p, 1)} (${formatRange(row.lo, row.hi)})`
  }

  const intervalText = bands ? 'Shaded bands show 95% confidence intervals.' : 'Vertical bars at each point show 95% confidence intervals.'
  const captionText = [caption, intervalText, comparison ? `Larger dots mark ${comparison.yearA} and ${comparison.yearB}, the years compared in the table.` : null].filter(Boolean).join(' ')
  // The image names one or two lines at their ends, in their colors; a key is needed only for more, or for a line with no final value.
  const legend: ExportLegendItem[] | undefined =
    series.length > 1 && (symbols || drawn.some((s) => finalValue(s) < 0)) ? drawn.map((s) => ({ label: s, color: colors[series.indexOf(s)], ...(symbols ? { symbol: symbolOf(s) } : {}) })) : undefined
  // The larger dots explain themselves at the first and last year, which carry their values.
  const drawnYears = rows.filter(defined).map((r) => r.year)
  const inside = comparison && (comparison.yearA !== Math.min(...drawnYears) || comparison.yearB !== Math.max(...drawnYears))
  const exportHint = [intervalText, inside ? `Larger dots mark ${comparison.yearA} and ${comparison.yearB}.` : null].filter(Boolean).join(' ')
  const exportNotes = [
    ...annotations.map((a) => `Survey change${annotations.length > 1 ? ` (${a.year})` : ''}: ${a.label}`),
    ...notes,
  ]

  return (
    <figure className="m-0" aria-labelledby={headingId} aria-describedby={[describedBy, notes.length || annotations.length ? notesId : null].filter(Boolean).join(' ') || undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={headingId} className="m-0 font-display text-h2 font-bold text-ink">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-ink-2 hover:bg-surface-tint"
          aria-pressed={showTable}
        >
          {showTable ? 'Show chart' : 'Show table'}
        </button>
      </div>

      {showTable || series.length === 1 ? null : (
        <ul className="mt-3 mb-1 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm text-ink-2" aria-label="Legend">
          {drawn.map((s) => {
            const last = narrow ? lastValue(s) : null
            return (
              <li key={s} className="flex items-center gap-2">
                <Swatch symbol={symbolOf(s)} color={colors[series.indexOf(s)]} />
                <span>
                  {s}
                  {last !== null ? <span className="tabular font-semibold text-ink"> {formatShare(last)}</span> : null}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {showTable ? (
        <ScrollTable label={`${title} as a table`}>
          <table className="tabular mt-2 w-full border-collapse text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="text-left text-ink-2">
                <th scope="col" className="border-b border-line py-2 pr-4 font-semibold">Year</th>
                {series.map((s) => (
                  <th key={s} scope="col" className="border-b border-line py-2 pr-4 font-semibold">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y}>
                  <th scope="row" className="border-b border-line py-2 pr-4 text-left font-medium">{y}</th>
                  {series.map((s) => (
                    <td key={s} className="border-b border-line py-2 pr-4">{tableCell(rows.find((d) => d.year === y && d.series === s))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
      ) : (
        <div ref={plotRef} className="w-full" />
      )}

      {captionText && !showTable ? <figcaption className="mt-2 text-sm text-muted">{captionText}</figcaption> : null}
      {notes.length || annotations.length ? (
        <ol id={notesId} className="mt-2 mb-0 list-none space-y-1 p-0 text-sm text-ink-2">
          {annotations.map((a, i) => (
            <li key={`a${i}`}>
              <strong className="font-semibold">Survey change{annotations.length > 1 ? ` (${a.year})` : ''}:</strong> {a.label}
            </li>
          ))}
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ol>
      ) : null}
      {exports ? (
        <ChartExports
          getSvg={() => {
            const exportWidth = Math.max(width, EXPORT_MIN_WIDTH)
            return buildChart(exportWidth, exportWidth >= 800 ? EXPORT_HEIGHT : HEIGHT) as SVGSVGElement
          }}
          csv={exports.csv}
          filename={exports.filename}
          citation={exports.citation}
          frame={{ title: exports.title ?? measure ?? title, subtitle: exports.subtitle, hint: exportHint, legend, notes: exportNotes, crisis: exports.crisis }}
          url={exports.url}
        />
      ) : null}
    </figure>
  )
}
