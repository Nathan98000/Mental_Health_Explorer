/**
 * Downloaded charts: a PNG of a chart framed with a title, subtitle, notes and source lines (every var(--token) resolved to
 * a color first). Also the citation on Methods.
 */
import { SITE_NAME } from './site'
import { SVG_FONT, type ChartTheme } from './theme'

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

const SVG_NS = 'http://www.w3.org/2000/svg'
/** The lines under every exported image, for readers who see only the image: the data source, then who made the chart. */
export const EXPORT_SOURCE = ['Source: SAMHSA, National Survey on Drug Use and Health (NSDUH)', 'Chart by Nathan Nguyen, X: @NathanDNguyen'] as const

export type CssVarLookup = (name: string) => string | undefined

/** Look a token up on the document root. */
function rootCssVarLookup(): CssVarLookup {
  const css = getComputedStyle(document.documentElement)
  return (name) => css.getPropertyValue(name).trim() || undefined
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

export type ExportFrame = {
  title: string
  /** Who and when, e.g. "Teens ages 12–17, by sex, 2021–2024". */
  subtitle?: string
  /** The groups' colors and names, over a chart that does not name them itself. */
  key?: { color: string; label: string }[]
  /** Sentences drawn between the chart and the source lines (survey changes, gaps). */
  notes?: string[]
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

/** Break text at spaces into lines of at most `max` characters, or of one longer word. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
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

/** A stand-alone copy of the chart (var() resolved, explicit size), framed with a title, subtitle, notes and source lines. */
export function framedSvg(svg: SVGSVGElement, frame: ExportFrame, theme: ChartTheme, lookup: CssVarLookup = rootCssVarLookup()): { markup: string; width: number; height: number } {
  const { width: chartWidth, height } = chartSize(svg)
  const width = chartWidth + 2 * CHART_PAD
  const chart = svg.cloneNode(true) as SVGSVGElement
  for (const node of [chart, ...chart.querySelectorAll('*')]) {
    for (const attr of [...node.attributes]) if (attr.value.includes('var(')) node.setAttribute(attr.name, resolveCssVars(attr.value, lookup))
  }
  chart.removeAttribute('class')
  chart.setAttribute('width', String(chartWidth))
  chart.setAttribute('height', String(height))

  const root = svgEl('svg', { xmlns: SVG_NS, width, style: `background:${theme.surface};font-family:${SVG_FONT}` })
  root.append(svgEl('rect', { width: '100%', height: '100%', fill: theme.surface }))
  const size = headingSizes(width)
  const columns = (fontSize: number, share: number) => Math.max(12, Math.floor((width - 2 * PAD) / (fontSize * share)))
  let y = PAD
  balanceText(frame.title, columns(size.title, BOLD_CHAR)).forEach((text, i) => {
    y += Math.round(size.title * (i === 0 ? 1 : 1.25))
    root.append(svgEl('text', { x: PAD, y, fill: theme.ink, 'font-size': size.title, 'font-weight': 700, 'data-export-title': '' }, text))
  })
  if (frame.subtitle) {
    balanceText(frame.subtitle, columns(size.subtitle, REGULAR_CHAR)).forEach((text, i) => {
      y += Math.round(size.subtitle * (i === 0 ? 1.65 : 1.35))
      root.append(svgEl('text', { x: PAD, y, fill: theme.ink, 'font-size': size.subtitle, 'data-export-subtitle': '' }, text))
    })
  }
  if (frame.key?.length) {
    y += 8
    for (const { color, label } of frame.key) {
      wrapText(label, columns(13, REGULAR_CHAR) - 3).forEach((text, i) => {
        y += i === 0 ? 20 : NOTE_LINE
        if (i === 0) root.append(svgEl('circle', { cx: PAD + 5, cy: y - 4.5, r: 5, fill: color }))
        root.append(svgEl('text', { x: PAD + 18, y, fill: theme.ink, 'font-size': 13, 'data-export-key': '' }, text))
      })
    }
  }
  y += 12
  chart.setAttribute('x', String(CHART_PAD))
  chart.setAttribute('y', String(y))
  root.append(chart)
  y += height + 4
  for (const note of frame.notes ?? []) {
    for (const text of wrapText(note, columns(13, REGULAR_CHAR))) {
      y += NOTE_LINE
      root.append(svgEl('text', { x: PAD, y, fill: theme.ink, 'font-size': 13, 'data-export-note': '' }, text))
    }
    y += 5
  }
  y += 8
  root.append(svgEl('line', { x1: PAD, x2: width - PAD, y1: y, y2: y, stroke: theme.line, 'stroke-width': 1 }))
  y += 6
  for (const text of EXPORT_SOURCE.flatMap((s) => wrapText(s, columns(12, REGULAR_CHAR)))) {
    y += NOTE_LINE
    root.append(svgEl('text', { x: PAD, y, fill: theme.muted, 'font-size': 12, 'data-export-source': '' }, text))
  }
  const total = y + PAD
  root.setAttribute('height', String(total))
  root.setAttribute('viewBox', `0 0 ${width} ${total}`)
  return { markup: new XMLSerializer().serializeToString(root), width, height: total }
}

/** Save the framed chart as an image, twice as sharp as its size on screen. */
export function downloadPng(svg: SVGSVGElement, filename: string, frame: ExportFrame, theme: ChartTheme): Promise<void> {
  const scale = 2
  return new Promise((resolve, reject) => {
    const { markup, width, height } = framedSvg(svg, frame, theme)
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

/** A citation for a page, with the data source and access date. */
export function citation({ title, url, accessed = new Date() }: { title: string; url: string; accessed?: Date }): string {
  const date = accessed.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  return `${SITE_NAME}. “${title}.” Estimates computed from SAMHSA, National Survey on Drug Use and Health 2021–2024 public use file. ${url}. Accessed ${date}.`
}

export function safeFilename(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'chart'
}
