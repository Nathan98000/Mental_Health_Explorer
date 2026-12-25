import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('color roles', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')
  const token = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1] as string
  it('draws data in teal with enough contrast for text on the card surface', () => {
    expect(token('data')).toBe('#0e6e6d')
    expect(contrast(token('data'), token('surface'))).toBeGreaterThanOrEqual(4.5)
  })
  it('keeps the soft data color for interval bars visible as a graphic on the card surface', () => {
    expect(contrast(token('data-soft'), token('surface'))).toBeGreaterThanOrEqual(3)
  })
})
