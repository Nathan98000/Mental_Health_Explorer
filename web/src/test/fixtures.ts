/** Test fixtures: the real web catalog and small shards in the committed column-wise format. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Catalog } from '../lib/catalog'
import type { Cohort, EstimateShard, GroupTest } from '../lib/data'

export function readCatalog(): Catalog {
  // Vitest runs from web/, so the committed catalog is one level up.
  return JSON.parse(readFileSync(resolve(process.cwd(), '../data/catalog.json'), 'utf8')) as Catalog
}

export type CellSpec = {
  year: number
  group?: string | null
  level?: string | null
  p: number | null
  lo?: number | null
  hi?: number | null
  reason?: string | null
}

export type TrendSpec = { yearA: number; yearB: number; diff: number | null; p: number | null }

export function makeShard(cohort: Cohort, indicator: string, years: number[], cells: CellSpec[], trends: TrendSpec[] = [], groupTests: GroupTest[] = []): EstimateShard {
  return {
    cohort,
    indicator,
    years: [...years].sort((a, b) => a - b),
    cells: {
      year: cells.map((c) => c.year),
      group: cells.map((c) => c.group ?? null),
      level: cells.map((c) => c.level ?? null),
      p: cells.map((c) => c.p),
      lo: cells.map((c) => (c.p === null ? null : (c.lo ?? c.p - 0.01))),
      hi: cells.map((c) => (c.p === null ? null : (c.hi ?? c.p + 0.01))),
      suppressed: cells.map((c) => c.p === null),
      reason: cells.map((c) => (c.p === null ? (c.reason ?? 'fewer than 50 respondents') : null)),
    },
    trend_tests: {
      year_a: trends.map((t) => t.yearA),
      year_b: trends.map((t) => t.yearB),
      diff: trends.map((t) => t.diff),
      p_value: trends.map((t) => t.p),
    },
    group_tests: groupTests,
  }
}

/** A four-year teen shard for mde_py with overall and sex cells, matching the committed values. */
export function teenMdeShard(): EstimateShard {
  const overall = [
    { year: 2021, p: 0.20537, lo: 0.19196, hi: 0.21948 },
    { year: 2022, p: 0.19322, lo: 0.18, hi: 0.2065 },
    { year: 2023, p: 0.17844, lo: 0.166, hi: 0.1912 },
    { year: 2024, p: 0.14837, lo: 0.13754, hi: 0.15991 },
  ]
  const female = [
    { year: 2021, p: 0.29752, lo: 0.27179, hi: 0.32461 },
    { year: 2022, p: 0.28198 },
    { year: 2023, p: 0.27533 },
    { year: 2024, p: 0.21777, lo: 0.20244, hi: 0.23392 },
  ].map((c) => ({ ...c, group: 'sex', level: 'female' }))
  const male = [
    { year: 2021, p: 0.117 },
    { year: 2022, p: 0.11 },
    { year: 2023, p: 0.088 },
    { year: 2024, p: 0.0821 },
  ].map((c) => ({ ...c, group: 'sex', level: 'male' }))
  const years = [2021, 2022, 2023, 2024]
  // A small race level suppressed in every year.
  const nhopi = years.map((year) => ({ year, group: 'race_ethnicity', level: 'nhopi', p: null }))
  const trends = [
    { yearA: 2021, yearB: 2024, diff: -0.057, p: 0 },
    { yearA: 2021, yearB: 2022, diff: -0.01215, p: 0.19261 },
    { yearA: 2021, yearB: 2023, diff: null, p: null },
  ]
  const groupTests: GroupTest[] = years.map((year) => ({
    year,
    group: 'sex',
    levels: ['male', 'female'],
    overall_significant: true,
    vs_overall: { diff: [-0.06627, 0.06939], p_value: [0, 0] },
  }))
  return makeShard('teen', 'mde_py', years, [...overall, ...female, ...male, ...nhopi], trends, groupTests)
}

/** A generic four-year shard whose overall series barely moves (not significant). */
export function flatShard(cohort: Cohort, indicator: string, years: number[] = [2021, 2022, 2023, 2024]): EstimateShard {
  const cells = years.map((y, i) => ({ year: y, p: 0.1 + i * 0.001 }))
  const first = Math.min(...years)
  const last = Math.max(...years)
  return makeShard(cohort, indicator, years, cells, [{ yearA: first, yearB: last, diff: 0.003, p: 0.6 }])
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Stub fetch: `files` maps a path under BASE_URL/data/ (e.g. "catalog.json") to its JSON body. */
export function mockData(files: Record<string, unknown>, onRequest?: (url: string) => void) {
  const prefix = `${import.meta.env.BASE_URL}data/`
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      onRequest?.(url)
      const name = url.startsWith(prefix) ? url.slice(prefix.length) : url
      return name in files ? jsonResponse(files[name]) : jsonResponse({ error: 'not found' }, 404)
    }),
  )
}
