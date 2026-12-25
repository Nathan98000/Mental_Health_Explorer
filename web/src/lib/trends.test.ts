import { makeShard, readCatalog } from '../test/fixtures'
import { resolveTrends } from './routes'
import { trendData } from './trends'

const catalog = readCatalog()
const YEARS = [2021, 2022, 2023, 2024]

describe('trendData', () => {
  /** Like teen vaping: not asked in 2021, and one later point suppressed. */
  const vaping = makeShard('teen', 'nicotine_vape_py', [2022, 2023, 2024], [
    { year: 2022, p: 0.139 },
    { year: 2023, p: null, reason: 'estimate is too imprecise' },
    { year: 2024, p: 0.12 },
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
    expect(data.notes).toContain('All teens: not shown for 2023 because the estimate is too imprecise to report reliably.')
    expect(data.notes.join(' ')).not.toContain('were added in 2022')
    expect(data.annotations).toEqual([])
  })
  it('gives each hidden point\'s own reason, once per group and reason', () => {
    const { state } = resolveTrends(catalog, 'teen', 'mde_py', new URLSearchParams('split=sex'))
    const reasons = [['male', 'estimate is too imprecise'], ['male', 'estimate is too imprecise'], ['male', 'fewer than 50 respondents'], ['female', 'estimate is 0% or 100%']] as const
    const cells = reasons.map(([level, reason], i) => ({ year: YEARS[i], group: 'sex', level, p: null, reason }))
    expect(trendData(catalog, makeShard('teen', 'mde_py', YEARS, cells), state).notes).toEqual([
      'Male: not shown for 2021 and 2022 because the estimates are too imprecise to report reliably.',
      'Male: not shown for 2023 because there were not enough responses to report it reliably.',
      'Female: not shown for 2024 because everyone surveyed gave the same answer.',
    ])
  })
  it('leaves who was asked to the heading, and what the measure means to "About this measure"', () => {
    for (const [cohort, id] of [['teen', 'liked_school'], ['teen', 'mde_any_treatment'], ['young_adult', 'mde_any_treatment'], ['young_adult', 'ami_py']] as const) {
      const { state } = resolveTrends(catalog, cohort, id, new URLSearchParams())
      const data = trendData(catalog, makeShard(cohort, id, YEARS, YEARS.map((y) => ({ year: y, p: 0.4 }))), state)
      expect([...data.notes, ...data.annotations], id).toEqual([])
    }
  })
  it('turns a note that names a collected year into a chart annotation', () => {
    const { state } = resolveTrends(catalog, 'teen', 'suicide_thoughts', new URLSearchParams('split=sex'))
    const cells = ['male', 'female'].flatMap((level) => YEARS.map((y) => ({ year: y, group: 'sex', level, p: level === 'male' ? 0.08 : 0.17 })))
    const data = trendData(catalog, makeShard('teen', 'suicide_thoughts', YEARS, cells), state)
    expect(data.series).toEqual(['Male', 'Female'])
    expect(data.annotations.map((a) => a.year)).toEqual([2022])
    // How "I'm not sure" is counted is on Methods only.
    expect(data.notes).toEqual([])
  })
})
