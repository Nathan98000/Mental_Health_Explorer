import { useState } from 'react'

export type ChartTheme = {
  surface: string
  ink: string
  ink2: string
  muted: string
  grid: string
  line: string
  primary: string
  /** Teal, for every chart. */
  data: string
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
