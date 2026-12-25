import { jsonResponse, makeShard, teenMdeShard } from '../test/fixtures'
import { clearCache, findCell, gapYears, loadJson, seriesByYear, trendTest, vsOverall } from './data'

const shard = teenMdeShard()

afterEach(() => {
  vi.unstubAllGlobals()
  clearCache()
})

describe('findCell', () => {
  it('finds the cell for everyone and for one level of a group', () => {
    expect(findCell(shard, 2024)?.p).toBe(0.14837)
    expect(findCell(shard, 2024, 'sex', 'female')).toEqual({ p: 0.21777, lo: 0.20244, hi: 0.23392, suppressed: false, reason: null })
  })
  it('returns the suppressed cell with its reason', () => {
    expect(findCell(shard, 2024, 'race_ethnicity', 'nhopi')).toMatchObject({ p: null, suppressed: true, reason: 'fewer than 50 respondents' })
  })
  it('is undefined for a year or level that is not in the shard', () => {
    expect(findCell(shard, 2020)).toBeUndefined()
    expect(findCell(shard, 2024, 'sex', 'other')).toBeUndefined()
  })
})

describe('series and gaps', () => {
  it('lists every year with everyone\'s cell, suppressed ones included', () => {
    const partial = makeShard('teen', 'x', [2024, 2022, 2023], [{ year: 2024, p: 0.2 }, { year: 2022, p: 0.1 }, { year: 2023, p: null }])
    expect(seriesByYear(partial).map((d) => [d.year, d.cell.suppressed])).toEqual([[2022, false], [2023, true], [2024, false]])
  })
  it('names the survey years an indicator was not asked in', () => {
    expect(gapYears([2022, 2023, 2024])).toEqual([2021])
    expect(gapYears([2021, 2022, 2023, 2024])).toEqual([])
    expect(gapYears([2022, 2023])).toEqual([2021, 2024])
  })
})

describe('tests', () => {
  it('finds the test between two years, and nothing where there was none', () => {
    expect(trendTest(shard, 2021, 2024)).toEqual({ diff: -0.057, pValue: 0 })
    expect(trendTest(shard, 2021, 2023)).toBeNull()
    expect(trendTest(shard, 2022, 2024)).toBeNull()
  })
  it('reads a level\'s comparison with everyone by its position in the group test', () => {
    expect(vsOverall(shard, 2024, 'sex', 'female')).toEqual({ overallSignificant: true, diff: 0.06939, pValue: 0 })
    expect(vsOverall(shard, 2024, 'sex', 'male')?.diff).toBe(-0.06627)
    expect(vsOverall(shard, 2024, 'sex', 'other')).toBeNull()
    expect(vsOverall(shard, 2024, 'metro', 'nonmetro')).toBeNull()
  })
})

describe('loadJson cache', () => {
  it('fetches each file once and keeps it in memory', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadJson('/a.json')).resolves.toEqual({ ok: true })
    await expect(loadJson('/a.json')).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('forgets a failed fetch so it can be retried', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ error: 1 }, 500)).mockResolvedValueOnce(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadJson('/b.json')).rejects.toThrow(/500/)
    await expect(loadJson('/b.json')).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
