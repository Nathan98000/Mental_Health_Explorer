import { trendLayout, type TrendLayout } from './trendLayout'
import type { TrendRow } from './trends'

const YEARS = [2021, 2022, 2023, 2024]

function rowsOf(name: string, values: (number | null)[], margin = 0.01): TrendRow[] {
  return YEARS.map((year, i) => {
    const p = values[i]
    return p === null ? { year, series: name, p, lo: null, hi: null, suppressed: true } : { year, series: name, p, lo: p - margin, hi: p + margin, suppressed: false }
  })
}

const NAMES = ['Less than $20,000', '$20,000–$49,999', '$50,000–$74,999', '$75,000 or more']
const four = NAMES.flatMap((n, i) => rowsOf(n, [0.2 + i / 50, 0.19, 0.18, 0.15]))
const layoutAt = (width: number, series = NAMES, rows = four): TrendLayout => trendLayout({ rows, series, years: YEARS, width })
const columns = (layout: TrendLayout) => new Set(layout.panels.map((p) => p.left)).size

describe('trendLayout', () => {
  it('gives every group its own plot: four side by side, two by two, or one under the other', () => {
    expect([960, 744, 311].map((w) => columns(layoutAt(w)))).toEqual([4, 2, 1])
    expect(columns(layoutAt(744, NAMES.slice(0, 3)))).toBe(3)
    for (const width of [960, 744, 311]) {
      const layout = layoutAt(width)
      expect(layout.panels.map((p) => p.series)).toEqual(NAMES)
      expect(Math.max(...layout.panels.map((p) => p.right))).toBeCloseTo(width, 5)
      // Every plot is the same height, on the same scale, and shows the three others as pale lines.
      expect(new Set(layout.panels.map((p) => Math.round(p.bottom - p.top))).size).toBe(1)
      expect(layout.panels.every((p) => p.ghosts.length === 3)).toBe(true)
      expect(layout.panels.filter((p) => p.showsScale)).toHaveLength(4 / columns(layout))
    }
  })
  it('has one untitled plot without a split', () => {
    const [panel, ...rest] = layoutAt(744, ['All teens'], rowsOf('All teens', [0.21, 0.19, 0.18, 0.15])).panels
    expect(rest).toEqual([])
    expect(panel.title).toEqual([])
    expect(panel.ghosts).toEqual([])
    expect(panel.points.map((p) => p.value)).toEqual(['21%', '19%', '18%', '15%'])
  })
  it('keeps every value above its interval and inside the picture', () => {
    for (const width of [960, 744, 311]) {
      const layout = layoutAt(width)
      for (const panel of layout.panels) {
        const titleBottom = panel.titleY + (panel.title.length - 1) * 18
        for (const p of panel.points) {
          expect(p.labelY).toBeLessThan(p.top)
          expect(p.labelY - 12).toBeGreaterThan(titleBottom)
          expect(p.bottom).toBeLessThanOrEqual(panel.bottom)
        }
      }
    }
  })
  it('breaks the line at a missing year', () => {
    const [panel] = layoutAt(744, ['A'], rowsOf('A', [0.2, null, 0.18, 0.15])).panels
    expect(panel.points.map((p) => p.row.year)).toEqual([2021, 2023, 2024])
    expect(panel.path.match(/[ML]/g)).toEqual(['M', 'M', 'L'])
  })
  it('puts a survey change between the year before and its year, and names it above the plot', () => {
    const layout = trendLayout({ rows: four, series: NAMES, years: YEARS, width: 744, changes: [2022] })
    const [before, after] = layout.years
    expect(layout.changes).toEqual([(before.across + after.across) / 2])
    expect(layout.changeLabelY).toBeLessThan(layout.panels[0].top)
    expect(layout.changeLabelY).toBeGreaterThan(layout.panels[0].titleY)
  })
  it('copes with a measure asked in one year and with nothing to draw', () => {
    const single = trendLayout({ rows: rowsOf('A', [0.2, null, null, null]).slice(0, 1), series: ['A'], years: [2021], width: 500 })
    expect(single.panels[0].points[0].x).toBeCloseTo((single.panels[0].left + single.panels[0].right) / 2)
    const empty = layoutAt(500, ['A'], rowsOf('A', [null, null, null, null]))
    expect(empty.panels[0].points).toEqual([])
    expect(Number.isFinite(empty.height)).toBe(true)
  })
})
