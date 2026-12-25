import { sparklineGeometry } from './sparkline'

const YEARS = [2021, 2022, 2023, 2024]
const pad = { x: 20, top: 20, bottom: 30 }
/** The heights of the dots on a tile 100 px high, 50 of them for the data. */
const heights = (values: (number | null)[]) => sparklineGeometry(values.map((p, i) => ({ year: YEARS[i], p })), YEARS, 300, 100, pad).dots.map((d) => Math.round(d.cy))

describe('sparklineGeometry', () => {
  it('fills the height with a large change', () => {
    expect(heights([0.2, 0.15, 0.12, 0.1])).toEqual([20, 45, 60, 70])
  })
  it('keeps a small change small, in the middle', () => {
    const [first, , , last] = heights([0.071, 0.07, 0.066, 0.065])
    expect(last - first).toBeLessThan(15)
    expect((first + last) / 2).toBeCloseTo(45, 0)
  })
  it('draws an unchanged share as a flat line and leaves out missing years', () => {
    expect(heights([null, 0.12, 0.12, 0.12])).toEqual([45, 45, 45])
  })
})
