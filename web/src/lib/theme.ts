import { useState } from 'react'
import type { Group } from './catalog'

export type ChartTheme = {
  surface: string
  ink: string
  ink2: string
  muted: string
  grid: string
  line: string
  primary: string
  /** Teal for single-series charts, sparklines and the selected group. */
  data: string
  /** Blue-grey for the other groups beside a selected one. */
  dataContext: string
  /** Categorical slots for unordered groups (sex, insurance, where they live…). */
  series: string[]
  /** Single-hue ramp, light to dark, for ordered groups (age, income…). */
  sequential: string[]
}

const FALLBACK: ChartTheme = {
  surface: '#fffdf8',
  ink: '#1e2240',
  ink2: '#4b4f6b',
  muted: '#6b6f86',
  grid: '#ede6da',
  line: '#ede6da',
  primary: '#c2410c',
  data: '#0e6e6d',
  dataContext: '#8a8fa8',
  series: ['#2a78d6', '#eb6834', '#15915f', '#b57a00', '#d9598c'],
  sequential: ['#4a90e2', '#2a78d6', '#1d5fb0', '#164a8a', '#0f3563'],
}

function readTheme(): ChartTheme {
  if (typeof window === 'undefined' || typeof getComputedStyle === 'undefined') return FALLBACK
  const css = getComputedStyle(document.documentElement)
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    surface: get('--surface', FALLBACK.surface),
    ink: get('--ink', FALLBACK.ink),
    ink2: get('--ink-2', FALLBACK.ink2),
    muted: get('--muted', FALLBACK.muted),
    grid: get('--grid', FALLBACK.grid),
    line: get('--line', FALLBACK.line),
    primary: get('--primary', FALLBACK.primary),
    data: get('--data', FALLBACK.data),
    dataContext: get('--data-context', FALLBACK.dataContext),
    series: FALLBACK.series.map((c, i) => get(`--series-${i + 1}`, c)),
    sequential: FALLBACK.sequential.map((c, i) => get(`--seq-${i + 1}`, c)),
  }
}

/**
 * Chart colors resolved from the CSS tokens, read once per chart. SVG attributes cannot use var(),
 * so charts take the computed values; the site has one color scheme, so they never change.
 */
export function useChartTheme(): ChartTheme {
  const [theme] = useState<ChartTheme>(readTheme)
  return theme
}

/** Groups whose levels run from lowest to highest, drawn with the sequential ramp. */
export const ORDERED_GROUPS: readonly string[] = ['age_band', 'poverty', 'family_income', 'education']

export type PaletteKind = 'single' | 'categorical' | 'sequential'

/** Which palette a trend split takes: the data color alone, the ramp for ordered groups, the categorical slots otherwise. */
export function paletteKind(split: Pick<Group, 'id'> | null | undefined): PaletteKind {
  if (!split) return 'single'
  return ORDERED_GROUPS.includes(split.id) ? 'sequential' : 'categorical'
}

/** One color per series: the data color, evenly spaced steps of the ramp (light to dark), or the categorical slots. */
export function seriesColors(theme: ChartTheme, count: number, kind: PaletteKind): string[] {
  if (kind === 'single') return Array.from({ length: count }, () => theme.data)
  if (kind === 'sequential') {
    const ramp = theme.sequential
    const last = ramp.length - 1
    return Array.from({ length: count }, (_, i) => ramp[count === 1 ? last : Math.round((i * last) / (count - 1))])
  }
  return Array.from({ length: count }, (_, i) => theme.series[i % theme.series.length])
}

type Rgb = [number, number, number]

function parseHex(color: string): Rgb | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null
}

/** WCAG contrast ratio between two colors. */
function contrast(a: Rgb, b: Rgb): number {
  const luminance = (rgb: Rgb) => {
    const [r, g, bl] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** A series color for text: darkened toward the ink only as far as 4.5:1 on the surface needs (lines and dots need just 3:1). */
export function labelColor(theme: Pick<ChartTheme, 'surface' | 'ink'>, color: string): string {
  const [from, ink, surface] = [parseHex(color), parseHex(theme.ink), parseHex(theme.surface)]
  if (!from || !ink || !surface) return theme.ink
  for (let step = 0; step <= 10; step++) {
    const mixed = from.map((v, i) => Math.round(v + ((ink[i] - v) * step) / 10)) as Rgb
    if (contrast(mixed, surface) >= 4.5) return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`
  }
  return theme.ink
}
