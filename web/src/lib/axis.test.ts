import { axisLabel, fitAxis } from './axis'

describe('fitAxis', () => {
  it('starts near the lowest bound instead of at zero', () => {
    expect(fitAxis([0.138, 0.192], [0.16, 0.22], 6)).toEqual({ min: 12, max: 24, ticks: [12, 16, 20, 24] })
    expect(fitAxis([0.07], [0.324], 6)).toEqual({ min: 5, max: 35, ticks: [5, 10, 15, 20, 25, 30, 35] })
    expect(fitAxis([0.76], [0.91], 4)).toEqual({ min: 75, max: 95, ticks: [75, 80, 85, 90, 95] })
  })
  it('does not let a small change fill the chart', () => {
    const { min, max } = fitAxis([0.47], [0.49], 5)
    expect(max - min).toBeGreaterThanOrEqual(12)
    const wider = fitAxis([0.47], [0.49], 5, 0.4)
    expect(wider.max - wider.min).toBeGreaterThanOrEqual(0.4 * 49)
  })
  it('holds every bound, never leaves 0 to 100, and has two to maxSteps even steps', () => {
    for (let lo = 0; lo < 100; lo += 1.7) {
      for (let hi = lo + 0.1; hi <= 100; hi += 2.3) {
        for (const steps of [4, 6]) {
          const { min, max, ticks } = fitAxis([lo / 100], [hi / 100], steps)
          expect(min).toBeLessThanOrEqual(lo + 1e-6)
          expect(max).toBeGreaterThanOrEqual(hi - 1e-6)
          expect(min).toBeGreaterThanOrEqual(0)
          expect(max).toBeLessThanOrEqual(100)
          expect(ticks.length).toBeGreaterThanOrEqual(3)
          expect(ticks.length).toBeLessThanOrEqual(steps + 1)
          expect([ticks[0], ticks[ticks.length - 1]]).toEqual([min, max])
        }
      }
    }
  })
  it('has an axis even with nothing to draw', () => {
    expect(fitAxis([], [], 5).ticks).toEqual([0, 1, 2, 3, 4])
  })
})

describe('axisLabel', () => {
  it('writes whole percents, or one decimal throughout for half points', () => {
    const whole = fitAxis([0.138], [0.22], 5)
    expect(whole.ticks.map((t) => axisLabel(t, whole))).toEqual(['12%', '16%', '20%', '24%'])
    const half = fitAxis([0.011], [0.024], 5)
    expect(half.ticks.map((t) => axisLabel(t, half))).toEqual(['1.0%', '1.5%', '2.0%', '2.5%'])
  })
})
