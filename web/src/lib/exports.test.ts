import { CRISIS_TEXT } from '../components/CrisisNote'
import { balanceText, EXPORT_SOURCE, resolveCssVars, serializeSvg, wrapText } from './exports'

const SVG_NS = 'http://www.w3.org/2000/svg'
const tokens: Record<string, string> = { '--primary': '#c2410c', '--line': '#ede6da', '--ink': '#1e2240' }
const lookup = (name: string) => tokens[name]

/** A sparkline-like chart whose colors are all CSS variables. */
function chart(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement
  svg.setAttribute('width', '240')
  svg.setAttribute('height', '72')
  svg.setAttribute('class', 'shrink-0')
  const line = document.createElementNS(SVG_NS, 'line')
  line.setAttribute('stroke', 'var(--line)')
  line.setAttribute('style', 'fill: none; stroke-width: var(--w, 2px)')
  const dot = document.createElementNS(SVG_NS, 'circle')
  dot.setAttribute('fill', 'var(--primary, red)')
  const text = document.createElementNS(SVG_NS, 'text')
  text.setAttribute('fill', 'var(--missing, var(--ink))')
  text.textContent = '15%'
  svg.append(line, dot, text)
  return svg
}

describe('resolveCssVars', () => {
  it('replaces tokens, uses fallbacks for unknown ones and handles nesting', () => {
    expect(resolveCssVars('fill: var(--primary)', lookup)).toBe('fill: #c2410c')
    expect(resolveCssVars('var(--nope, #123456)', lookup)).toBe('#123456')
    expect(resolveCssVars('var(--nope, var(--ink))', lookup)).toBe('#1e2240')
    expect(resolveCssVars('var(--nope)', lookup)).toBe('#000000')
  })
})

describe('serializeSvg', () => {
  it('leaves no var() in attributes or inline styles', () => {
    const out = serializeSvg(chart(), '#fffdf8', undefined, lookup)
    expect(out).not.toContain('var(')
    expect(out).toContain('stroke="#ede6da"')
    expect(out).toContain('fill="#c2410c"')
    expect(out).toContain('fill="#1e2240"')
    expect(out).toContain('stroke-width: 2px')
    expect(out).toContain('background:#fffdf8')
  })
  it('frames the chart with a title, subtitle, reading hint and the source lines', () => {
    const out = serializeSvg(
      chart(),
      '#fffdf8',
      { title: 'Major depressive episode in the past year', subtitle: 'Share of U.S. teens ages 12–17', hint: 'Bars show 95% confidence intervals.' },
      lookup,
    )
    expect(out).not.toContain('var(')
    // A 240-px chart wraps the title; its lines read back as the whole title.
    expect(exportText(out, 'title')).toBe('Major depressive episode in the past year')
    expect(exportText(out, 'subtitle')).toBe('Share of U.S. teens ages 12–17')
    expect(exportText(out, 'hint')).toBe('Bars show 95% confidence intervals.')
    expect(out).not.toContain('stroke-dasharray')
    for (const line of EXPORT_SOURCE) expect(exportText(out, 'source')).toContain(line)
    // The chart keeps its own size and sits below the header.
    expect(out).toMatch(/<svg[^>]*width="240"[^>]*height="72"[^>]*y="\d+"/)
    expect(Number(/<svg[^>]*\sheight="(\d+)"/.exec(out)?.[1])).toBeGreaterThan(72)
  })
})

describe('export header', () => {
  it('wraps a long title on a narrow chart', () => {
    const narrow = chart()
    narrow.setAttribute('width', '300')
    const title = 'Major depressive episode in the past year, by family income.'
    expect(title).toHaveLength(60)
    const out = serializeSvg(narrow, '#fffdf8', { title }, lookup)
    expect(out.match(/data-export-title=""/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})

/** The text of an export's title, subtitle, notes or source lines, its wrapped lines joined back together. */
function exportText(markup: string, kind: 'title' | 'subtitle' | 'hint' | 'note' | 'source'): string {
  return [...markup.matchAll(new RegExp(`<text[^>]*data-export-${kind}="[^"]*"[^>]*>([^<]*)</text>`, 'g'))].map((m) => m[1].replace(/&amp;/g, '&')).join(' ')
}

describe('export notes', () => {
  const notes = ['Not available in 2021.', 'Survey change: Beginning in 2022, the questions were asked of every teen.']
  it('draws every note under the chart', () => {
    const out = serializeSvg(chart(), '#fffdf8', { title: 'T', notes }, lookup)
    for (const note of notes) expect(exportText(out, 'note')).toContain(note)
    expect(out).not.toContain(CRISIS_TEXT.slice(0, 30))
  })
  it('ends with the 988 note only for suicide measures', () => {
    const out = serializeSvg(chart(), '#fffdf8', { title: 'T', notes, crisis: true }, lookup)
    expect(exportText(out, 'note')).toMatch(/988lifeline\.org to reach the 988 Suicide & Crisis Lifeline, any time\.$/)
  })
  it('ends with the source and the credit, and no address or site name', () => {
    const wide = chart()
    wide.setAttribute('width', '600')
    const out = serializeSvg(wide, '#fffdf8', { title: 'T' }, lookup)
    expect(exportText(out, 'source')).toBe('Source: SAMHSA, National Survey on Drug Use and Health (NSDUH) Chart by Nathan Nguyen, X: @NathanDNguyen')
    expect(out).not.toMatch(/github|Mental Health Explorer/i)
  })
  it('balances a title over its lines', () => {
    expect(balanceText('one two three four five six', 22)).toEqual(['one two three', 'four five six'])
    expect(balanceText('short', 22)).toEqual(['short'])
  })
  it('wraps at spaces and breaks a long URL after a slash', () => {
    expect(wrapText('one two three four', 9)).toEqual(['one two', 'three', 'four'])
    expect(wrapText('see https://example.org/trends/teen', 20)).toEqual(['see', 'https://example.org/', 'trends/teen'])
  })
})
