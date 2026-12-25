import type { Cell } from './data'
import { labelColumnRem, roundsAlike } from './groups'

describe('roundsAlike', () => {
  const cell = (p: number): Cell => ({ yearSet: '2024', group: null, level: null, group2: null, level2: null, p, lo: p - 0.01, hi: p + 0.01, se: 0.005, n: 1000, pop: 1000, suppressed: false, reason: null })
  it('is true only for a real difference between numbers that round the same', () => {
    expect(roundsAlike(cell(0.484), cell(0.476), 'higher')).toBe(true)
    expect(roundsAlike(cell(0.484), cell(0.476), 'similar')).toBe(false)
    expect(roundsAlike(cell(0.49), cell(0.476), 'higher')).toBe(false)
    expect(roundsAlike(undefined, cell(0.476), 'higher')).toBe(false)
  })
})

describe('labelColumnRem', () => {
  it('fits the longest label, within limits', () => {
    expect(labelColumnRem(['All teens', '12–13', 'Male'])).toBe(6)
    expect(labelColumnRem(['All young adults', 'Male'])).toBe(8.75)
    expect(labelColumnRem(['All teens', 'Native Hawaiian or Pacific Islander (non-Hispanic)'])).toBe(12.75)
  })
})
