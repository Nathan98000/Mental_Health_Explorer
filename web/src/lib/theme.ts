import { useState } from 'react'

export type ChartTheme = {
  surface: string
  ink: string
  ink2: string
  muted: string
  grid: string
  line: string
  primary: string
  /** Teal, for every chart that does not compare groups by color. */
  data: string
  /** The groups of a split trend: a color for lines and dots, and a darker one for numbers. */
  groups: GroupColor[]
}

export type GroupColor = { mark: string; text: string }

const FALLBACK: ChartTheme = {
  surface: '#fffdf8',
  ink: '#1e2240',
  ink2: '#4b4f6b',
  muted: '#6b6f86',
  grid: '#ede6da',
  line: '#ede6da',
  primary: '#c2410c',
  data: '#0e6e6d',
  groups: [
    { mark: '#dd6f0c', text: '#a84f00' },
    { mark: '#109a86', text: '#0b7466' },
    { mark: '#2f7fd6', text: '#1f63b0' },
    { mark: '#6a3493', text: '#6a3493' },
  ],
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
    groups: FALLBACK.groups.map((c, i) => ({ mark: get(`--group-${i + 1}`, c.mark), text: get(`--group-${i + 1}-text`, c.text) })),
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

/** Which of the four group colors a split takes, as far apart as its number of groups allows and always light to dark, so ordered groups (age, income) read in order. */
const SLOTS: Record<number, number[]> = { 2: [1, 0], 3: [0, 1, 3], 4: [0, 1, 2, 3] }

/** One color per group, in their fixed order; without a split, the data color. */
export function groupColors(theme: ChartTheme, count: number): GroupColor[] {
  const slots = SLOTS[count]
  return Array.from({ length: count }, (_, i) => (slots ? theme.groups[slots[i]] : count === 1 ? { mark: theme.data, text: theme.data } : theme.groups[i % theme.groups.length]))
}
