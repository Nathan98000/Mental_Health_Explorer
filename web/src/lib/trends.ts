/** Rows, notes and the finding for the trends page (pure). */
import { cohortInfo, firstYear, latestYear, levelsFor, SURVEY_YEARS, type Catalog } from './catalog'
import { findCell, gapYears, trendTest, type Cell, type EstimateShard } from './data'
import type { TrendsState } from './routes'
import { TITLE_SUBJECTS } from './headlines'
import { changeKind, findingTitle } from './takeaways'

/** One point per series and year the measure was asked; a null `p` is a gap in the line (`suppressed`: too few or too uneven answers to report). */
export type TrendRow = { year: number; series: string; p: number | null; lo: number | null; hi: number | null; suppressed: boolean }

/** A change to the survey taking effect in `year`, drawn as a rule just before that year. */
export type Annotation = { year: number; label: string }

export type TrendSeries = { label: string; group: string | null; level: string | null }

export type TrendData = { series: string[]; rows: TrendRow[]; notes: string[]; annotations: Annotation[] }

export function trendSeries(catalog: Catalog, state: TrendsState): TrendSeries[] {
  const { cohort, split } = state
  const info = cohortInfo(catalog, cohort)
  if (!split) return [{ label: `All ${info.people}`, group: null, level: null }]
  return levelsFor(catalog, cohort, split).map((level) => ({ label: level.label, group: split.id, level: level.id }))
}

const YEAR_IN_TEXT = /\b(20\d\d)\b/

function joinYears(years: number[]): string {
  return years.length <= 1 ? String(years[0]) : `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`
}

export function trendData(catalog: Catalog, shard: EstimateShard, state: TrendsState): TrendData {
  const { indicator } = state
  const series = trendSeries(catalog, state)
  const rows: TrendRow[] = []
  const suppressedBy = new Map<string, number[]>()
  for (const s of series) {
    for (const year of indicator.years) {
      const cell = findCell(shard, String(year), s.group, s.level)
      const shown = cell && !cell.suppressed && cell.p !== null
      rows.push({ year, series: s.label, p: shown ? cell.p : null, lo: shown ? cell.lo : null, hi: shown ? cell.hi : null, suppressed: !!cell && !shown })
      if (cell && !shown) suppressedBy.set(s.label, [...(suppressedBy.get(s.label) ?? []), year])
    }
  }
  const notes: string[] = []
  const gaps = gapYears(indicator.years)
  if (gaps.length) notes.push(`Not available in ${joinYears(gaps)}.`)
  for (const [label, years] of suppressedBy) notes.push(`${label}: not shown for ${joinYears(years)} because there were not enough responses to report it reliably.`)
  const annotations: Annotation[] = []
  for (const caveat of indicator.caveats) {
    const year = Number(YEAR_IN_TEXT.exec(caveat)?.[1])
    if (SURVEY_YEARS.includes(year) && indicator.years.includes(year) && !gaps.length) annotations.push({ year, label: caveat })
    else notes.push(caveat)
  }
  return { series: series.map((s) => s.label), rows, notes, annotations }
}

/** The downloaded image's title: what changed from the first year to the latest, in one line where it can be (wording in takeaways.ts). */
export function trendImageTitle(catalog: Catalog, shard: EstimateShard, state: TrendsState): string {
  const { indicator, split } = state
  const [yearA, yearB] = [firstYear(indicator), latestYear(indicator)]
  const shownP = (cell: Cell | undefined) => (cell && !cell.suppressed ? cell.p : null)
  return findingTitle({
    subject: TITLE_SUBJECTS[indicator.id] ?? null,
    label: indicator.label,
    people: cohortInfo(catalog, state.cohort).people,
    yearA,
    yearB,
    series: trendSeries(catalog, state).map((s) => {
      const test = trendTest(shard, s.group, s.level, yearA, yearB)
      return {
        kind: test ? changeKind(test.diff, test.pValue) : null,
        a: shownP(findCell(shard, String(yearA), s.group, s.level)),
        b: shownP(findCell(shard, String(yearB), s.group, s.level)),
        noun: split?.id === 'sex' ? s.label.toLowerCase() : null,
      }
    }),
    split: !!split,
  })
}

/** The downloaded image's subtitle: what the percentages are of, naming the country, e.g. "Share of U.S. teens ages 12–17 who used marijuana in the past year, by sex". */
export function imageSubtitle(indicator: Pick<TrendsState['indicator'], 'phrase' | 'universe_phrase'>, population: string, by?: string | null): string {
  const tail = by ? `, by ${by.toLowerCase()}` : ''
  return indicator.universe_phrase ? `Among U.S. ${population} ${indicator.universe_phrase}, the share who ${indicator.phrase}${tail}` : `Share of U.S. ${population} who ${indicator.phrase}${tail}`
}
