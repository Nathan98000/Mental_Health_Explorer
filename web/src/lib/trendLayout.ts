/** Where everything goes on a trend chart, in pixels (pure; drawn by components/TrendPlot.tsx). All groups share one plot, so they can be compared. */
import { axisLabel, fitAxis } from './axis'
import { balanceText } from './exports'
import { formatShare } from './format'
import type { TrendRow } from './trends'

/** From this width up, a split chart names each group beside the end of its line; a narrower one leaves the names, and every value but the last, to the key. */
const NAMES_FROM = 560
export const NAME_LINE = 17

export type TrendPoint = { row: TrendRow & { p: number }; x: number; y: number }
export type TrendLabel = {
  x: number
  /** The middle of its first line. */
  y: number
  value: string
}
export type TrendEnd = Omit<TrendLabel, 'value'> & {
  /** Null when there is no estimate for the last year. */
  value: string | null
  /** The group's name, wrapped; nothing on a narrow chart. */
  name: string[]
  nameX: number
}
export type TrendGroup = {
  series: string
  points: TrendPoint[]
  /** SVG path data; a missing year breaks the line. */
  path: string
  /** Every value, without a split. */
  values: TrendLabel[]
  /** With a split, only the first and last values are written out, beside the ends of the line; on a narrow chart on the page only the last. */
  start: TrendLabel | null
  end: TrendEnd | null
}
export type TrendLayout = {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
  groups: TrendGroup[]
  /** The groups with an estimate, as indexes into `groups`, from top to bottom as their lines end. */
  order: number[]
  wide: boolean
  /** Whether the group names stand beside the lines. */
  named: boolean
  dot: number
  ticks: { label: string; y: number }[]
  axis: { min: number; max: number }
  years: { year: number; x: number }[]
  /** Where a survey change took effect, between the year before and its year, and the height of the label naming it. */
  changes: number[]
  changeLabelY: number
}

type Options = { rows: TrendRow[]; series: string[]; years: readonly number[]; width: number; changes?: number[]; /** For the downloaded image: taller, and with the first values on any width, because nothing in it can be tapped. */ image?: boolean }

const YEARS_ROOM = 26
const CHANGE_ROOM = 20
/** Above the scale, for half a line of its top label, and what a value over a dot needs; less where the scale already leaves room. */
const TOP_ROOM = 10
const VALUE_ROOM = 28
/** From a dot to the middle of the value over or under it, and half a value's width. */
const VALUE_OFF = 18
const VALUE_HALF = 18
/** How far a line may rise over half a value's width before it runs into the value. */
const STEEP = 9
/** The widest value, "8.8%" or "100%", at 15 px bold. */
const VALUE_WIDTH = 45
/** Characters on a line of a group's name, and the average width of one at 13 px. */
const NAME = { columns: 22, char: 7.5 }
/** The plot's height on the page: in step with its width, so a drop looks about as steep on a phone as on a computer. */
const HEIGHT = { share: 0.6, min: 180, max: 280 }
const IMAGE_HEIGHT = { wide: 320, narrow: 280 }
/** The least the scale spans, as a share of the highest value, so a small change stays small. */
const MIN_SPAN = 0.4

const lastPoint = (g: TrendGroup) => g.points[g.points.length - 1]

function drawn(row: TrendRow): row is TrendPoint['row'] {
  return row.p !== null
}

/** Labels moved just far enough not to touch, each as near its own dot as that allows. `at` holds middles from top to bottom. */
export function spread(at: number[], heights: number[], from: number, to: number): number[] {
  type Block = { items: number[]; top: number; height: number }
  const settle = (items: number[]): Block => {
    let height = 0
    let sum = 0
    for (const i of items) {
      sum += at[i] - height - heights[i] / 2
      height += heights[i]
    }
    return { items, height, top: Math.max(from, Math.min(sum / items.length, to - height)) }
  }
  const blocks: Block[] = []
  at.forEach((_, i) => {
    let block = settle([i])
    while (blocks.length && blocks[blocks.length - 1].top + blocks[blocks.length - 1].height > block.top) block = settle([...(blocks.pop() as Block).items, ...block.items])
    blocks.push(block)
  })
  return blocks.flatMap((b) => {
    let y = b.top
    return b.items.map((i) => (y += heights[i]) - heights[i] / 2)
  })
}

/** The middle of a dot's value: over it, or under it where the line comes down steeply on it and there is room below. */
function valueY(run: TrendPoint[], i: number, bottom: number): number {
  const { x, y } = run[i]
  const near = [run[i - 1], run[i + 1]].filter(Boolean)
  // How far the line rises, or falls, across the half of the value on each side.
  const reach = (direction: 1 | -1) => Math.max(0, ...near.map((q) => (direction * (y - q.y) * VALUE_HALF) / Math.abs(q.x - x)))
  const [rise, fall] = [reach(1), reach(-1)]
  if (rise > STEEP && fall < STEEP && y + VALUE_OFF + 10 <= bottom) return y + VALUE_OFF
  return y - VALUE_OFF - Math.max(0, rise - STEEP)
}

export function trendLayout({ rows, series, years, width, changes = [], image = false }: Options): TrendLayout {
  const shares = rows.filter(drawn).map((r) => r.p)
  const split = series.length > 1
  const wide = width >= NAMES_FROM
  const named = split && wide
  const dot = wide ? 6 : 5
  const labelGap = wide ? 16 : 12
  const height = image ? IMAGE_HEIGHT[wide ? 'wide' : 'narrow'] : Math.round(Math.min(HEIGHT.max, Math.max(HEIGHT.min, width * HEIGHT.share)))
  const starts = split && (wide || image)
  const axis = fitAxis(shares, shares, 6, MIN_SPAN)
  const perPoint = height / (axis.max - axis.min)
  const headroom = (axis.max - 100 * Math.max(0, ...shares)) * perPoint
  const top = (changes.length ? CHANGE_ROOM : 0) + (split ? TOP_ROOM : Math.max(TOP_ROOM, VALUE_ROOM - headroom))
  const bottom = top + height
  const up = (p: number) => bottom - (p * 100 - axis.min) * perPoint

  const ticks = axis.ticks.map((t) => ({ label: axisLabel(t, axis), y: bottom - (t - axis.min) * perPoint }))
  const names = series.map((s) => (named ? balanceText(s, NAME.columns) : []))
  const nameWidth = Math.max(0, ...names.flat().map((line) => 6 + line.length * NAME.char))
  const left = 13 + 9 * Math.max(...ticks.map((t) => t.label.length))
  const right = width - (split ? labelGap + VALUE_WIDTH + nameWidth : 0)
  const side = Math.min(52, (right - left) * 0.12)
  const [from, to] = split ? [left + (starts ? VALUE_WIDTH + 10 : 5) + dot, right - dot] : [left + side, right - side]
  const across = (year: number) => (years.length < 2 ? (from + to) / 2 : from + (years.indexOf(year) * (to - from)) / (years.length - 1))

  const groups: TrendGroup[] = series.map((name) => {
    const runs: TrendPoint[][] = []
    let open = false
    for (const row of rows.filter((r) => r.series === name)) {
      if (drawn(row)) {
        const point = { row, x: across(row.year), y: up(row.p) }
        if (open) runs[runs.length - 1].push(point)
        else runs.push([point])
      }
      open = drawn(row)
    }
    return {
      series: name,
      points: runs.flat(),
      path: runs.map((run) => `M${run.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}`).join(''),
      values: split ? [] : runs.flatMap((run) => run.map((p, i) => ({ x: p.x, y: valueY(run, i, bottom), value: formatShare(p.row.p) }))),
      start: null,
      end: null,
    }
  })

  const order = groups.flatMap((g, i) => (g.points.length ? [i] : [])).sort((a, b) => lastPoint(groups[a]).y - lastPoint(groups[b]).y)

  if (split) {
    const shown = order.map((i) => ({ g: groups[i], name: names[i] }))
    const firsts = starts ? shown.map(({ g }) => ({ g, p: g.points[0] })).filter(({ p }) => p.row.year === years[0]).sort((a, b) => a.p.y - b.p.y) : []
    const startY = spread(firsts.map(({ p }) => p.y), firsts.map(() => NAME_LINE), top - 8, bottom + 8)
    firsts.forEach(({ g, p }, i) => (g.start = { x: p.x - dot - 7, y: startY[i], value: formatShare(p.row.p) }))

    const ends = shown.map(({ g, name }) => ({ g, name, p: lastPoint(g) }))
    const heights = ends.map(({ name }) => Math.max(1, name.length) * NAME_LINE + (named ? 5 : 1))
    const endY = spread(ends.map(({ p }) => p.y), heights, top - 8, bottom + 8)
    ends.forEach(({ g, name, p }, i) => {
      const last = p.row.year === years[years.length - 1]
      const x = right + labelGap
      // The value is level with the first line of a wrapped name.
      g.end = { x, y: endY[i] - ((Math.max(1, name.length) - 1) * NAME_LINE) / 2, value: last ? formatShare(p.row.p) : null, name, nameX: x + (last ? VALUE_WIDTH : 0) }
    })
  }

  return {
    width,
    height: bottom + YEARS_ROOM,
    left,
    right,
    top,
    bottom,
    groups,
    order,
    wide,
    named,
    dot,
    ticks,
    axis: { min: axis.min, max: axis.max },
    years: years.map((year) => ({ year, x: across(year) })),
    changes: changes.map((year) => (years.includes(year - 1) ? (across(year - 1) + across(year)) / 2 : across(year))),
    changeLabelY: 12,
  }
}
