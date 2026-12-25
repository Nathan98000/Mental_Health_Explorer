/**
 * Chart exports: CSV of the rows behind a view, SVG and PNG of a chart framed with a title,
 * subtitle, legend and source lines (every var(--token) resolved to a color first), and a citation.
 */
import { CRISIS_TEXT } from '../components/CrisisNote'
import { EARLY_PREVIEW, SITE_NAME } from './site'
import { symbolShape, type SymbolName } from './symbols'

export type CsvRow = {
  cohort: string
  /** Indicator id, e.g. "mde_py". */
  measure: string
  /** The measure's label from the catalog, e.g. "Major depressive episode in the past year". */
  measureLabel: string
  /** The year or span the row pools, e.g. "2024" or "2021–2024". */
  years: string
  population: string
  p: number | null
  lo: number | null
  hi: number | null
  n: number
  suppressed: boolean
  /** The analysis weight variable in the public use file. */
  weight: string
}

export const CSV_COLUMNS = ['cohort', 'measure', 'measure_label', 'years', 'population', 'estimate_pct', 'ci_low_pct', 'ci_high_pct', 'responses', 'suppressed', 'weight_variable'] as const

function csvField(value: string | number | boolean | null): string {
  if (value === null) return ''
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** A proportion as a percentage with one decimal, e.g. 0.14837 -> "14.8"; empty when missing. */
function pct(value: number | null): string {
  return value === null ? '' : (value * 100).toFixed(1)
}

/** CSV text with a byte-order mark first, so spreadsheet apps read the en dashes as UTF-8. */
export function toCsv(rows: CsvRow[]): string {
  const lines = rows.map((r) => [r.cohort, r.measure, r.measureLabel, r.years, r.population, pct(r.p), pct(r.lo), pct(r.hi), r.n, r.suppressed, r.weight].map(csvField).join(','))
  return '\ufeff' + [CSV_COLUMNS.join(','), ...lines].join('\n') + '\n'
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(filename: string, text: string, type: string): void {
  downloadBlob(filename, new Blob([text], { type }))
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const EXPORT_FONT = 'Inter Variable, Inter, system-ui, sans-serif'
/** The data source under every exported image, spelled out for readers who see only the image. */
export const EXPORT_SOURCE = 'Source: SAMHSA, National Survey on Drug Use and Health (NSDUH), 2021–2024 public use file.'

/** The tokens SVGs use, for when a computed style is unavailable (tests, detached documents). */
export const TOKEN_FALLBACKS: Record<string, string> = {
  '--page': '#fff8ee',
  '--surface': '#fffdf8',
  '--surface-tint': '#ffefe0',
  '--surface-cool': '#eef0ff',
  '--ink': '#1e2240',
  '--ink-2': '#4b4f6b',
  '--muted': '#6b6f86',
  '--line': '#ede6da',
  '--grid': '#ede6da',
  '--primary': '#c2410c',
  '--primary-ink': '#b83d0b',
  '--accent': '#0e6e6d',
  '--data': '#0e6e6d',
  '--data-context': '#8a8fa8',
  '--sun': '#ffc857',
  '--series-1': '#2a78d6',
  '--series-2': '#eb6834',
  '--series-3': '#15915f',
  '--series-4': '#b57a00',
  '--series-5': '#d9598c',
}

export type CssVarLookup = (name: string) => string | undefined

/** Look a token up on the document root, falling back to its light-mode value. */
export function rootCssVarLookup(): CssVarLookup {
  const css = typeof document !== 'undefined' && typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement) : null
  return (name) => css?.getPropertyValue(name).trim() || TOKEN_FALLBACKS[name]
}

const CSS_VAR = /var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g

/** Replace every var(--token[, fallback]) with its value: SVG attributes only carry var() while the page's stylesheet is around. */
export function resolveCssVars(text: string, lookup: CssVarLookup): string {
  let out = text
  for (let pass = 0; pass < 4 && out.includes('var('); pass++) {
    out = out.replace(CSS_VAR, (_, name: string, fallback?: string) => lookup(name) ?? fallback?.trim() ?? '#000000')
  }
  return out
}

/** A legend entry; `symbol` draws the series' dot shape on the swatch line. */
export type ExportLegendItem = { label: string; color: string; symbol?: SymbolName }

export type ExportFrame = {
  title: string
  /** What is measured and for whom, e.g. "Share of U.S. teens ages 12–17 who used marijuana in the past year, by sex". */
  subtitle?: string
  /** How to read the chart, in smaller type under the subtitle, e.g. "Shaded bands show 95% confidence intervals." */
  hint?: string
  /** Given when there are several series. */
  legend?: ExportLegendItem[]
  /** Sentences drawn between the chart and the source lines (survey changes, gaps). */
  notes?: string[]
  /** Suicide measures: the 988 note is the last note. */
  crisis?: boolean
  /** The page the chart is from, given under the source. */
  url?: string
  /** Text colors; the light theme by default. */
  ink?: string
  muted?: string
}

function svgEl(name: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const node = document.createElementNS(SVG_NS, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  if (text !== undefined) node.textContent = text
  return node
}

function chartSize(svg: SVGSVGElement): { width: number; height: number } {
  return { width: Number(svg.getAttribute('width')) || svg.clientWidth || 640, height: Number(svg.getAttribute('height')) || svg.clientHeight || 300 }
}

const PAD = 20
/** Space added on each side of the chart, so its axis labels line up with the text above and below. */
const CHART_PAD = 12
const CHAR_WIDTH = 6.5
const NOTE_LINE = 17
/** Wrapped lines of about the same length, so a title never leaves one word alone on its last line. */
export function balanceText(text: string, max: number): string[] {
  let lines = wrapText(text, max)
  for (let columns = max - 1; columns > 0; columns--) {
    const tighter = wrapText(text, columns)
    if (tighter.length > lines.length) break
    lines = tighter
  }
  return lines
}

/** Average character width as a share of the font size, bold and regular, for wrapping. */
const BOLD_CHAR = 0.53
const REGULAR_CHAR = 0.54
/** Title and subtitle sizes: larger on a wide image, so they stay readable when it is scaled down. */
function headingSizes(width: number): { title: number; subtitle: number } {
  if (width >= 800) return { title: 24, subtitle: 16 }
  return width >= 600 ? { title: 20, subtitle: 14 } : { title: 18, subtitle: 13 }
}

/** Upper-case the first letter, e.g. "teens ages 12–17 · 2024" -> "Teens ages 12–17 · 2024". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Break text into lines of at most `max` characters at spaces; a longer word (a URL) is split after a slash where it can be. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > max) {
      if (line) lines.push(line)
      const slash = word.lastIndexOf('/', max - 1)
      const cut = slash > 0 ? slash + 1 : max
      lines.push(word.slice(0, cut))
      word = word.slice(cut)
      line = ''
    }
    if (!line) line = word
    else if (line.length + 1 + word.length <= max) line += ` ${word}`
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

/** The lines under every exported image: the data source, then the site and the page's address (and, while the site is in preview, a note saying so). */
export function exportSource(url?: string): string[] {
  return [EXPORT_SOURCE, [`Chart: ${SITE_NAME}`, url?.replace(/^https?:\/\//, ''), EARLY_PREVIEW ? 'Early preview' : null].filter(Boolean).join(' · ')]
}

/** A stand-alone copy of the chart (var() resolved, explicit size), framed with a title, subtitle, legend and source lines. */
export function framedSvg(svg: SVGSVGElement, background: string, frame?: ExportFrame, lookup: CssVarLookup = rootCssVarLookup()): { markup: string; width: number; height: number } {
  const { width: chartWidth, height } = chartSize(svg)
  const width = frame ? chartWidth + 2 * CHART_PAD : chartWidth
  const chart = svg.cloneNode(true) as SVGSVGElement
  for (const node of [chart, ...chart.querySelectorAll('*')]) {
    for (const attr of [...node.attributes]) if (attr.value.includes('var(')) node.setAttribute(attr.name, resolveCssVars(attr.value, lookup))
  }
  chart.removeAttribute('class')
  chart.setAttribute('width', String(chartWidth))
  chart.setAttribute('height', String(height))
  chart.setAttribute('style', `background:${background};${resolveCssVars(svg.getAttribute('style') ?? '', lookup)}`)

  const root = svgEl('svg', { xmlns: SVG_NS, 'xmlns:xlink': 'http://www.w3.org/1999/xlink', width, style: `background:${background};font-family:${EXPORT_FONT}` }) as SVGSVGElement
  const backdrop = svgEl('rect', { width: '100%', height: '100%', fill: background })
  root.append(backdrop)
  let chartTop = 0
  let total = height
  if (frame) {
    const ink = frame.ink ?? TOKEN_FALLBACKS['--ink']
    const muted = frame.muted ?? TOKEN_FALLBACKS['--muted']
    const size = headingSizes(width)
    const columns = (fontSize: number, share: number) => Math.max(12, Math.floor((width - 2 * PAD) / (fontSize * share)))
    let y = PAD
    balanceText(frame.title, columns(size.title, BOLD_CHAR)).forEach((text, i) => {
      y += Math.round(size.title * (i === 0 ? 1 : 1.25))
      root.append(svgEl('text', { x: PAD, y, fill: ink, 'font-size': size.title, 'font-weight': 700, 'data-export-title': '' }, text))
    })
    if (frame.subtitle) {
      balanceText(frame.subtitle, columns(size.subtitle, REGULAR_CHAR)).forEach((text, i) => {
        y += Math.round(size.subtitle * (i === 0 ? 1.65 : 1.35))
        root.append(svgEl('text', { x: PAD, y, fill: ink, 'font-size': size.subtitle, 'data-export-subtitle': '' }, text))
      })
    }
    if (frame.hint) {
      wrapText(frame.hint, columns(13, REGULAR_CHAR)).forEach((text, i) => {
        y += i === 0 ? 22 : 17
        root.append(svgEl('text', { x: PAD, y, fill: muted, 'font-size': 13, 'data-export-hint': '' }, text))
      })
    }
    if (frame.legend?.length) {
      y += 24
      let x = PAD
      for (const item of frame.legend) {
        const itemWidth = 24 + item.label.length * CHAR_WIDTH + 18
        if (x > PAD && x + itemWidth > width - PAD) {
          x = PAD
          y += 18
        }
        root.append(svgEl('line', { x1: x, y1: y - 4, x2: x + 18, y2: y - 4, stroke: item.color, 'stroke-width': 2.5 }))
        if (item.symbol) {
          const shape = symbolShape(item.symbol, x + 9, y - 4)
          root.append(svgEl(shape.tag, { ...shape.attrs, fill: item.color }))
        }
        root.append(svgEl('text', { x: x + 24, y, fill: ink, 'font-size': 12, 'data-export-legend': '' }, item.label))
        x += itemWidth
      }
    }
    chartTop = y + 12
    chart.setAttribute('x', String(CHART_PAD))
    chart.setAttribute('y', String(chartTop))
    root.append(chart)
    const line = TOKEN_FALLBACKS['--line']
    let bottom = chartTop + height + 4
    for (const note of [...(frame.notes ?? []), ...(frame.crisis ? [CRISIS_TEXT] : [])]) {
      for (const text of wrapText(note, columns(13, REGULAR_CHAR))) {
        bottom += NOTE_LINE
        root.append(svgEl('text', { x: PAD, y: bottom, fill: ink, 'font-size': 13, 'data-export-note': '' }, text))
      }
      bottom += 5
    }
    bottom += 8
    root.append(svgEl('line', { x1: PAD, x2: width - PAD, y1: bottom, y2: bottom, stroke: line, 'stroke-width': 1 }))
    bottom += 6
    for (const text of exportSource(frame.url).flatMap((s) => wrapText(s, columns(12, REGULAR_CHAR)))) {
      bottom += NOTE_LINE
      root.append(svgEl('text', { x: PAD, y: bottom, fill: muted, 'font-size': 12, 'data-export-source': '' }, text))
    }
    total = bottom + PAD
  } else {
    root.append(chart)
  }
  root.setAttribute('height', String(total))
  root.setAttribute('viewBox', `0 0 ${width} ${total}`)
  return { markup: new XMLSerializer().serializeToString(root), width, height: total }
}

/** Stand-alone SVG markup for a chart: namespaces, an explicit size, an opaque background and, with a frame, the title, legend and source lines. */
export function serializeSvg(svg: SVGSVGElement, background: string, frame?: ExportFrame, lookup?: CssVarLookup): string {
  return framedSvg(svg, background, frame, lookup).markup
}

export function downloadSvg(svg: SVGSVGElement, filename: string, background: string, frame: ExportFrame): void {
  downloadText(filename, serializeSvg(svg, background, frame), 'image/svg+xml')
}

export function downloadPng(svg: SVGSVGElement, filename: string, background: string, frame: ExportFrame, scale = 2): Promise<void> {
  return new Promise((resolve, reject) => {
    const { markup, width, height } = framedSvg(svg, background, frame)
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width * scale
      canvas.height = height * scale
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('Canvas is not available'))
      ctx.scale(scale, scale)
      ctx.drawImage(image, 0, 0, width, height)
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('Could not render the PNG'))
        downloadBlob(filename, blob)
        resolve()
      }, 'image/png')
    }
    image.onerror = () => reject(new Error('Could not render the chart'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  })
}

/** A citation for a chart or page, with the data source and access date. */
export function citation({ title, url, accessed = new Date() }: { title: string; url: string; accessed?: Date }): string {
  const date = accessed.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  return `${SITE_NAME}. “${title}.” Estimates computed from SAMHSA, National Survey on Drug Use and Health 2021–2024 public use file. ${url}. Accessed ${date}.`
}

export function safeFilename(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'chart'
}
