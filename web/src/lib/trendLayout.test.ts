import { spread, trendLayout, type TrendLayout } from './trendLayout'
import type { TrendRow } from './trends'

const YEARS = [2021, 2022, 2023, 2024]

function rowsOf(name: string, values: (number | null)[]): TrendRow[] {
  return YEARS.map((year, i) => ({ year, series: name, p: values[i], suppressed: values[i] === null }))
}

const NAMES = ['Less than $20,000', '$20,000–$49,999', '$50,000–$74,999', '$75,000 or more']
/** Four groups that end close together. */
const four = NAMES.flatMap((n, i) => rowsOf(n, [0.2 + i / 50, 0.19, 0.18, 0.15 + i / 200]))
const layoutAt = (width: number, series = NAMES, rows = four): TrendLayout => trendLayout({ rows, series, years: YEARS, width })
const apart = [...rowsOf('Male', [0.12, 0.11, 0.09, 0.08]), ...rowsOf('Female', [0.3, 0.28, 0.28, 0.22])]

describe('trendLayout', () => {
  it('draws every group on the years, inside the plot, on any width', () => {
    for (const width of [960, 744, 600, 311]) {
      const { groups, years, left, right, top, bottom, dot } = layoutAt(width)
      for (const g of groups) {
        expect(g.points.map((p) => p.x)).toEqual(years.map((y) => y.x))
        for (const p of g.points) {
          expect(p.x - dot).toBeGreaterThan(left)
          expect(p.x + dot).toBeLessThanOrEqual(right + 0.01)
          expect(p.y).toBeGreaterThanOrEqual(top)
          expect(p.y).toBeLessThanOrEqual(bottom)
        }
      }
    }
  })
  it('keeps a small change small: it takes up less than half the height', () => {
    const { groups, top, bottom } = layoutAt(744, ['A'], rowsOf('A', [0.38, 0.385, 0.37, 0.35]))
    expect(groups[0].points[3].y - groups[0].points[1].y).toBeLessThan((bottom - top) / 2)
  })
  it('writes every value without a split, and the first and last with one', () => {
    const one = layoutAt(744, ['All teens'], rowsOf('All teens', [0.21, 0.19, 0.18, 0.15])).groups[0]
    expect(one.values.map((v) => v.value)).toEqual(['21%', '19%', '18%', '15%'])
    one.values.forEach((v, i) => expect(v.y).toBeLessThan(one.points[i].y - 12))
    expect([one.start, one.end]).toEqual([null, null])
    const split = layoutAt(744, ['Male', 'Female'], apart)
    expect(split.groups.map((g) => [g.start?.value, g.end?.value, g.end?.name.join(' ')])).toEqual([['12%', '8.0%', 'Male'], ['30%', '22%', 'Female']])
    expect(split.groups.flatMap((g) => g.values)).toEqual([])
  })
  it('puts a value under its dot where the line comes down steeply on it', () => {
    const { groups, bottom } = layoutAt(311, ['A'], rowsOf('A', [0.4, 0.2, 0.4, 0.21]))
    const [first, valley, peak, last] = groups[0].values.map((v, i) => v.y - groups[0].points[i].y)
    expect([first, peak].every((d) => d < 0)).toBe(true)
    expect([valley, last].every((d) => d > 0)).toBe(true)
    expect(Math.max(...groups[0].values.map((v) => v.y))).toBeLessThan(bottom)
  })
  it('names the groups beside their lines where there is room, and leaves them to the key where there is not', () => {
    expect(layoutAt(744).named).toBe(true)
    const phone = layoutAt(311)
    expect(phone.named).toBe(false)
    expect(phone.groups.every((g) => g.end?.name.length === 0 && g.end.value)).toBe(true)
  })
  it('gives most of a phone to the lines: no first values there, except in the image, where nothing can be tapped', () => {
    for (const width of [326, 256]) {
      const { groups, years, height, left } = layoutAt(width)
      expect(groups.every((g) => g.start === null)).toBe(true)
      expect(years[3].x - years[0].x).toBeGreaterThan(width * 0.55)
      expect(years[1].x - years[0].x).toBeGreaterThanOrEqual(44)
      expect(years[0].x).toBeGreaterThan(left)
      expect(height).toBeLessThan(layoutAt(744).height)
    }
    const image = trendLayout({ rows: four, series: NAMES, years: YEARS, width: 440, image: true })
    expect(image.groups.map((g) => g.start?.value)).toEqual(['20%', '22%', '24%', '26%'])
  })
  it('orders the groups as their lines end, without those that have no estimate', () => {
    expect(layoutAt(326).order).toEqual([3, 2, 1, 0])
    expect(layoutAt(326, ['Male', 'Female'], [...rowsOf('Male', [null, null, null, null]), ...apart.slice(4)]).order).toEqual([1])
  })
  it('keeps the labels beside the lines apart and in the order of the lines', () => {
    for (const width of [744, 311]) {
      const { groups } = layoutAt(width)
      const last = [...groups].sort((a, b) => a.points[3].y - b.points[3].y).map((g) => g.end!.y)
      last.slice(1).forEach((y, i) => expect(y - last[i]).toBeGreaterThanOrEqual(17))
    }
  })
  it('gives no value for a last year that is not shown', () => {
    const [group] = layoutAt(744, ['Male', 'Female'], [...rowsOf('Male', [null, 0.11, 0.09, null]), ...apart.slice(4)]).groups
    expect([group.start, group.end?.value, group.end?.name]).toEqual([null, null, ['Male']])
  })
  it('breaks the line at a missing year', () => {
    const [group] = layoutAt(744, ['A'], rowsOf('A', [0.2, null, 0.18, 0.15])).groups
    expect(group.points.map((p) => p.row.year)).toEqual([2021, 2023, 2024])
    expect(group.path.match(/[ML]/g)).toEqual(['M', 'M', 'L'])
  })
  it('puts a survey change between the year before and its year, and names it above the plot', () => {
    const layout = trendLayout({ rows: four, series: NAMES, years: YEARS, width: 744, changes: [2022] })
    const [before, after] = layout.years
    expect(layout.changes).toEqual([(before.x + after.x) / 2])
    expect(layout.changeLabelY).toBeLessThan(layout.top)
  })
  it('copes with a measure asked in one year and with nothing to draw', () => {
    const single = trendLayout({ rows: rowsOf('A', [0.2, null, null, null]).slice(0, 1), series: ['A'], years: [2021], width: 500 })
    expect(single.groups[0].points[0].x).toBeCloseTo((single.left + single.right) / 2)
    const empty = layoutAt(500, ['A'], rowsOf('A', [null, null, null, null]))
    expect(empty.groups[0].points).toEqual([])
    expect(Number.isFinite(empty.height)).toBe(true)
  })
})

describe('spread', () => {
  it('leaves labels alone that do not touch, and moves the others just far enough', () => {
    expect(spread([20, 60], [16, 16], 0, 100)).toEqual([20, 60])
    expect(spread([50, 50], [16, 16], 0, 100)).toEqual([42, 58])
    expect(spread([20, 50, 54, 90], [16, 16, 16, 16], 0, 100)).toEqual([20, 44, 60, 90])
  })
  it('keeps them inside the plot, whatever their heights', () => {
    expect(spread([2, 4], [16, 32], 0, 100)).toEqual([8, 32])
    expect(spread([98, 99], [16, 16], 0, 100)).toEqual([76, 92])
  })
})
