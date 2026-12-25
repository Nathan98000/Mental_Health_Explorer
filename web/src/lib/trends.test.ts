import { makeShard, readCatalog } from '../test/fixtures'
import { resolveTrends } from './routes'
import { trendData } from './trends'

const catalog = readCatalog()
const YEARS = [2021, 2022, 2023, 2024]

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
    expect(data.notes.join(' ')).not.toContain('were added in 2022')
    expect(data.annotations).toEqual([])
  })
  it('leaves who was asked to the heading, and what the measure means to "About this measure"', () => {
    for (const [cohort, id] of [['teen', 'liked_school'], ['teen', 'mde_any_treatment'], ['young_adult', 'mde_any_treatment'], ['young_adult', 'ami_py']] as const) {
      const { state } = resolveTrends(catalog, cohort, id, new URLSearchParams())
      const data = trendData(catalog, makeShard(cohort, id, YEARS, YEARS.map((y) => ({ yearSet: String(y), p: 0.4 }))), state)
      expect([...data.notes, ...data.annotations], id).toEqual([])
    }
  })
  it('turns a note that names a collected year into a chart annotation', () => {
    const { state } = resolveTrends(catalog, 'teen', 'suicide_thoughts', new URLSearchParams('split=sex'))
    const cells = ['male', 'female'].flatMap((level) => YEARS.map((y) => ({ yearSet: String(y), group: 'sex', level, p: level === 'male' ? 0.08 : 0.17 })))
    const data = trendData(catalog, makeShard('teen', 'suicide_thoughts', YEARS, cells), state)
    expect(data.series).toEqual(['Male', 'Female'])
    expect(data.annotations.map((a) => a.year)).toEqual([2022])
    // How "I'm not sure" is counted is on Methods only.
    expect(data.notes).toEqual([])
  })
})
