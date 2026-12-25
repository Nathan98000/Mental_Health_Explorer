import type { Cell } from './data'
import { makeShard, readCatalog } from '../test/fixtures'
import { axisTicks, niceMaxPct, pooledWouldHelp, roundsAlike } from './groups'

const catalog = readCatalog()

describe('niceMaxPct', () => {
  it('picks the first nice maximum at or above the largest value', () => {
    expect(niceMaxPct([0.031, 0.072])).toBe(8)
    expect(niceMaxPct([0.12])).toBe(12)
    expect(niceMaxPct([0.121, 0.05])).toBe(16)
    expect(niceMaxPct([0.81])).toBe(100)
    expect(niceMaxPct([])).toBe(2)
  })
})

describe('axisTicks', () => {
  it('divides every axis into whole, even steps', () => {
    expect(axisTicks(30)).toEqual([0, 10, 20, 30])
    expect(axisTicks(80)).toEqual([0, 20, 40, 60, 80])
    expect(axisTicks(50)).toEqual([0, 10, 20, 30, 40, 50])
    for (const max of [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100]) {
      const ticks = axisTicks(max)
      expect(ticks.every(Number.isInteger)).toBe(true)
      expect(ticks[ticks.length - 1]).toBe(max)
    }
  })
})

describe('roundsAlike', () => {
  const cell = (p: number): Cell => ({ yearSet: '2024', group: null, level: null, group2: null, level2: null, p, lo: p - 0.01, hi: p + 0.01, se: 0.005, n: 1000, pop: 1000, suppressed: false, reason: null })
  it('is true only for a real difference between numbers that round the same', () => {
    expect(roundsAlike(cell(0.484), cell(0.476), 'higher')).toBe(true)
    expect(roundsAlike(cell(0.484), cell(0.476), 'similar')).toBe(false)
    expect(roundsAlike(cell(0.49), cell(0.476), 'higher')).toBe(false)
    expect(roundsAlike(undefined, cell(0.476), 'higher')).toBe(false)
  })
})

describe('pooledWouldHelp', () => {
  const years = [2021, 2022, 2023, 2024]
  it('is false when the pooled cells are suppressed too', () => {
    const shard = makeShard('teen', 'mde_py', years, [
      { yearSet: '2024', group: 'race_ethnicity', level: 'nhopi', p: null },
      { yearSet: 'all', group: 'race_ethnicity', level: 'nhopi', p: null },
    ])
    expect(pooledWouldHelp(catalog, 'teen', shard, '2024')).toBe(false)
  })
  it('is true when one becomes reported, and never for all years combined', () => {
    const shard = makeShard('teen', 'mde_py', years, [
      { yearSet: '2024', group: 'race_ethnicity', level: 'nhopi', p: null },
      { yearSet: 'all', group: 'race_ethnicity', level: 'nhopi', p: 0.15 },
    ])
    expect(pooledWouldHelp(catalog, 'teen', shard, '2024')).toBe(true)
    expect(pooledWouldHelp(catalog, 'teen', shard, 'all')).toBe(false)
  })
})
