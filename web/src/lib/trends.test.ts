import { makeShard, readCatalog, type CellSpec, type TrendSpec } from '../test/fixtures'
import { resolveTrends } from './routes'
import { trendData, trendImageTitle } from './trends'

const catalog = readCatalog()
const YEARS = [2021, 2022, 2023, 2024]

/** The image title for a measure and URL, from the given cells and trend tests. */
function title(indicator: string, search: string, cells: CellSpec[], trends: TrendSpec[]) {
  const { state } = resolveTrends(catalog, 'teen', indicator, new URLSearchParams(search))
  return trendImageTitle(catalog, makeShard('teen', indicator, YEARS, cells, trends), state)
}

describe('trendData', () => {
  /** Like teen vaping: not asked in 2021, and one later point suppressed. */
  const vaping = makeShard('teen', 'nicotine_vape_py', [2022, 2023, 2024], [
    { yearSet: '2022', p: 0.139 },
    { yearSet: '2023', p: null, reason: 'estimate is too imprecise' },
    { yearSet: '2024', p: 0.12 },
  ])
  it('runs over every year the measure was asked, and explains gaps and suppressed points', () => {
    const { state } = resolveTrends(catalog, 'teen', 'nicotine_vape_py', new URLSearchParams(''))
    const data = trendData(catalog, vaping, state)
    expect(data.series).toEqual(['All teens'])
    expect(data.rows.map((r) => [r.year, r.suppressed, r.p])).toEqual([
      [2022, false, 0.139],
      [2023, true, null],
      [2024, false, 0.12],
    ])
    expect(data.notes).toContain('Not available in 2021.')
    expect(data.notes).toContain('All teens: not shown for 2023 because there were not enough responses to report it reliably.')
    expect(data.notes).toContain('Nicotine vaping questions were added in 2022.')
    expect(data.annotations).toEqual([])
  })
  it('turns a caveat that names a collected year into a chart annotation', () => {
    const { state } = resolveTrends(catalog, 'teen', 'suicide_thoughts', new URLSearchParams('split=sex'))
    const cells = ['male', 'female'].flatMap((level) => YEARS.map((y) => ({ yearSet: String(y), group: 'sex', level, p: level === 'male' ? 0.08 : 0.17 })))
    const data = trendData(catalog, makeShard('teen', 'suicide_thoughts', YEARS, cells), state)
    expect(data.series).toEqual(['Male', 'Female'])
    expect(data.annotations.map((a) => a.year)).toEqual([2022])
    expect(data.notes).toHaveLength(1)
    expect(data.notes[0]).toMatch(/not sure/)
  })
})

describe('trendImageTitle', () => {
  const overall = [
    { yearSet: '2021', p: 0.20537 },
    { yearSet: '2024', p: 0.14837 },
  ]
  it('compares the first year with the latest, and says so only when the test does', () => {
    expect(title('mde_py', '', overall, [{ yearA: 2021, yearB: 2024, diff: -0.057, p: 0 }])).toBe('Major depressive episodes fell among teens from 21% in 2021 to 15% in 2024')
    expect(title('mde_py', '', overall, [{ yearA: 2021, yearB: 2024, diff: -0.057, p: 0.2 }])).toBe('No clear change in major depressive episodes among teens from 2021 to 2024')
    expect(title('mde_py', '', overall, [])).toBe('Major depressive episode in the past year')
  })
  it('names the two groups of a split by sex', () => {
    const cells = ['male', 'female'].flatMap((level) => [2021, 2024].map((y) => ({ yearSet: String(y), group: 'sex', level, p: 0.1 })))
    const trends = ['male', 'female'].map((level) => ({ group: 'sex', level, yearA: 2021, yearB: 2024, diff: -0.02, p: 0.01 }))
    expect(title('mde_py', 'split=sex', cells, trends)).toBe('Major depressive episodes fell among male and female teens from 2021 to 2024')
  })
})
