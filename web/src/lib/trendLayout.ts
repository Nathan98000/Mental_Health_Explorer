/**
 * Where everything goes on a trend chart, in pixels (pure; drawn by components/TrendPlot.tsx). Every series has its own small
 * plot, side by side on one scale, with the other groups as pale lines behind. Lines sharing one plot would hide each
 * other's intervals.
 */
import { axisLabel, fitAxis } from './axis'
import { wrapText } from './exports'
import { formatShare } from './format'
import type { TrendRow } from './trends'

/** The marks of the group comparison on Explore, upright: a dot on a rounded bar for its 95% interval. The bar is wider than the dot, so even a short interval shows. */
export const BAR_WIDTH = 14
export const DOT_RADIUS = 4.5
export const TITLE_LINE = 18

/** A drawn point: its dot, the ends of its interval and the baseline of its value. */
export type TrendPoint = { row: TrendRow & { p: number; lo: number; hi: number }; x: number; y: number; top: number; bottom: number; labelY: number; value: string }
export type TrendPanel = {
  series: string
  left: number
  right: number
  top: number
  bottom: number
  /** The group's name over its plot, wrapped; nothing when there is only one plot. */
  title: string[]
  titleY: number
  points: TrendPoint[]
  /** SVG path data; a missing year breaks the line. */
  path: string
  /** The other groups' lines. */
  ghosts: string[]
  /** The scale's labels stand left of the first plot in each row. */
  showsScale: boolean
}
export type TrendLayout = {
  width: number
  height: number
  panels: TrendPanel[]
  /** The scale, the same in every plot: each label's distance above the plot's bottom edge. */
  ticks: { label: string; up: number }[]
  axis: { min: number; max: number }
  /** Year labels, as distances from a plot's left edge. */
  years: { year: number; across: number }[]
  /** Where a survey change took effect, between the year before and its year, as distances from a plot's left edge. */
  changes: number[]
  /** The one label naming that rule, over the first plot. */
  changeLabelY: number
}

type Options = { rows: TrendRow[]; series: string[]; years: readonly number[]; width: number; changes?: number[]; /** Taller, for the downloaded image. */ tall?: boolean }

const SCALE_WIDTH = 42
const GAP = { across: 22, down: 20 }
/** Average width of a character in a plot's 14 px semibold title. */
const TITLE_CHAR = 7.6
/** What a value needs above the highest interval; less where the scale already leaves room. */
const VALUE_ROOM = { most: 26, least: 10 }
const YEARS_ROOM = 24
const CHANGE_ROOM = 18

function drawn(row: TrendRow): row is TrendPoint['row'] {
  return row.p !== null && row.lo !== null && row.hi !== null
}

/** Plots in a row: all of them where there is room, else two by two for an even number, else one under the other. */
function columnsFor(count: number, width: number): number {
  if (width >= count * 200 + SCALE_WIDTH) return count
  return width >= 420 && count % 2 === 0 ? 2 : 1
}

function plotHeight(count: number, columns: number, tall: boolean): number {
  if (count === 1) return tall ? 300 : 260
  if (columns === count) return 230
  return columns === 1 && count === 2 ? 190 : 140
}

export function trendLayout({ rows, series, years, width, changes = [], tall = false }: Options): TrendLayout {
  const shown = rows.filter(drawn)
  const columns = columnsFor(series.length, width)
  const height = plotHeight(series.length, columns, tall)
  const plotWidth = (width - SCALE_WIDTH - (columns - 1) * GAP.across) / columns
  const axis = fitAxis(shown.map((r) => r.lo), shown.map((r) => r.hi), 6)
  const perPoint = height / (axis.max - axis.min)
  const headroom = (axis.max - 100 * Math.max(0, ...shown.map((r) => r.hi))) * perPoint
  const valueRoom = Math.max(VALUE_ROOM.least, VALUE_ROOM.most - headroom)
  const changeRoom = changes.length ? CHANGE_ROOM : 0

  const inset = Math.min(44, plotWidth * 0.12)
  const step = (plotWidth - 2 * inset) / Math.max(1, years.length - 1)
  const across = (year: number) => (years.length < 2 ? plotWidth / 2 : inset + years.indexOf(year) * step)

  const titles = series.map((s) => (series.length > 1 ? wrapText(s, Math.floor(plotWidth / TITLE_CHAR)) : []))
  const panels: TrendPanel[] = []
  let y = 0
  for (let start = 0; start < series.length; start += columns) {
    const inRow = series.slice(start, start + columns)
    const top = y + Math.max(...inRow.map((_, k) => titles[start + k].length)) * TITLE_LINE + changeRoom + valueRoom
    const bottom = top + height
    const up = (p: number) => bottom - (p * 100 - axis.min) * perPoint
    inRow.forEach((name, k) => {
      const left = SCALE_WIDTH + k * (plotWidth + GAP.across)
      const lineOf = (s: string) => {
        const points: TrendPoint[] = []
        let path = ''
        let open = false
        for (const row of rows.filter((r) => r.series === s)) {
          if (drawn(row)) {
            const [px, py] = [left + across(row.year), up(row.p)]
            path += `${open ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`
            points.push({ row, x: px, y: py, top: up(row.hi), bottom: up(row.lo), labelY: up(row.hi) - 9, value: formatShare(row.p) })
          }
          open = drawn(row)
        }
        return { points, path }
      }
      panels.push({
        series: name,
        left,
        right: left + plotWidth,
        top,
        bottom,
        title: titles[start + k],
        titleY: y + 14,
        ...lineOf(name),
        ghosts: series.filter((s) => s !== name).map((s) => lineOf(s).path).filter(Boolean),
        showsScale: k === 0,
      })
    })
    y = bottom + YEARS_ROOM + GAP.down
  }

  return {
    width,
    height: y - GAP.down + 2,
    panels,
    ticks: axis.ticks.map((t) => ({ label: axisLabel(t, axis), up: (t - axis.min) * perPoint })),
    axis: { min: axis.min, max: axis.max },
    // A narrow plot names the first and last year only.
    years: years.filter((_, i) => step >= 38 || i === 0 || i === years.length - 1).map((year) => ({ year, across: across(year) })),
    changes: changes.map((year) => (years.includes(year - 1) ? (across(year - 1) + across(year)) / 2 : across(year))),
    changeLabelY: panels[0].top - valueRoom - 4,
  }
}
