import { startTransition, useOptimistic, useRef, useState, type CSSProperties } from 'react'
import { cohortInfo, EXPLORE_YEAR, groupsFor, levelsFor, universeClause, type Catalog, type Group, type Indicator } from '../lib/catalog'
import { findCell, vsOverall, type Cohort, type EstimateShard } from '../lib/data'
import { formatPct, formatShare } from '../lib/format'
import { fitAxis } from '../lib/axis'
import { labelColumnRem, reported, roundsAlike } from '../lib/groups'
import { vsOverallKind } from '../lib/takeaways'
import { ROOMY, useMediaQuery } from '../lib/useMediaQuery'
import { Choice } from './Choice'
import { GroupDotPlot, type LevelRow } from './GroupDotPlot'
import { PhoneDisclosure } from './PhoneDisclosure'

type Props = {
  catalog: Catalog
  cohort: Cohort
  indicator: Indicator
  shard: EstimateShard
  /** The groups to compare, one chart each, in catalog order. */
  compare: Group[]
  onChange: (compare: string[]) => void
}

/** The choice in one line for phones: "Age, Sex", or how many once the names would not fit. */
function chosenSummary(groups: Group[], chosen: string[]): string {
  const names = groups.filter((g) => chosen.includes(g.id)).map((g) => g.label)
  if (!names.length) return 'None chosen'
  return names.join(', ').length <= 36 ? names.join(', ') : `${names.length} of ${groups.length} chosen`
}

/**
 * "Compare groups": the visitor ticks the breakdowns they want, and each gets its own chart. The charts share one scale and
 * the same column widths, so the bars can be read across them, and one key. On wide screens the choices stand beside the
 * charts, which keeps the charts from stretching across the page. On phones they fold into a box above the charts, and the
 * key stays in view while the charts scroll under it.
 */
export function GroupComparison({ catalog, cohort, indicator, shard, compare, onChange }: Props) {
  const info = cohortInfo(catalog, cohort)
  const overall = findCell(shard, EXPLORE_YEAR)
  // A box changes the moment it is clicked; the charts follow once the address has changed.
  const [chosen, setChosen] = useOptimistic(compare.map((g) => g.id))
  // The chart added last: below the lg breakpoint it is usually off screen, so a button leads to it.
  const [added, setAdded] = useState<string | null>(null)
  const chartsRef = useRef<HTMLDivElement>(null)
  const toggle = (id: string) => {
    const adding = !chosen.includes(id)
    setAdded(adding ? id : null)
    startTransition(() => {
      const next = adding ? [...chosen, id] : chosen.filter((c) => c !== id)
      setChosen(next)
      onChange(next)
    })
  }
  const showChart = (id: string) => {
    const chart = chartsRef.current?.querySelector<HTMLElement>(`[data-comparison="${id}"]`)
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    chart?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    chart?.querySelector('h3')?.focus({ preventScroll: true })
  }
  // Beside the charts, from the lg breakpoint up, the choices take no height from them.
  const roomy = useMediaQuery(`${ROOMY}, (min-width: 1024px)`)
  const groups = groupsFor(catalog, cohort)
  const charts = compare.map((group) => ({
    group,
    rows: levelsFor(catalog, cohort, group).map((level): LevelRow => {
      const test = vsOverall(shard, EXPLORE_YEAR, group.id, level.id)
      return { level, cell: findCell(shard, EXPLORE_YEAR, group.id, level.id), kind: test ? vsOverallKind(test.overallSignificant, test.diff, test.pValue) : null }
    }),
  }))
  const rows = charts.flatMap((c) => c.rows)
  const drawn = [overall, ...rows.map((r) => r.cell)].filter(reported)
  const scale = fitAxis(drawn.map((c) => c.lo), drawn.map((c) => c.hi), 4)
  const precise = rows.some((r) => roundsAlike(r.cell, overall, r.kind))
  // A measure asked only of some people names them once, above the charts, instead of in every row.
  const everyone = indicator.universe_phrase ? 'Everyone in this measure' : `All ${info.people}`
  const addedGroup = compare.find((g) => g.id === added)
  const versus = indicator.universe_phrase ? 'everyone' : `all ${info.people}`
  const labelColumn = { '--label-col': `${labelColumnRem([everyone, ...rows.map((r) => r.level.label)])}rem` } as CSSProperties
  const choices = (
    <>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="p-0 text-sm font-semibold text-ink-2">Choose one or more</legend>
        <div className="mt-2 flex flex-wrap gap-2 lg:flex-col">
          {groups.map((g) => (
            <Choice key={g.id} type="checkbox" checked={chosen.includes(g.id)} onChange={() => toggle(g.id)} label={g.label} />
          ))}
        </div>
      </fieldset>
      <div role="status" className="lg:hidden">
        {addedGroup ? (
          <button type="button" onClick={() => showChart(addedGroup.id)} className="mt-2 min-h-11 cursor-pointer text-left text-sm font-semibold text-primary-ink underline underline-offset-4">
            Chart added below: {addedGroup.label.toLowerCase()} <span aria-hidden="true">↓</span>
          </button>
        ) : null}
      </div>
    </>
  )
  return (
    <section className="mt-10 border-t border-line pt-8 sm:mt-12" aria-labelledby="compare-groups">
      <h2 id="compare-groups" className="m-0 font-display text-h2 font-bold text-ink">Compare groups · {EXPLORE_YEAR}</h2>
      <div className="mt-3 grid gap-x-10 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        {roomy ? <div className="min-w-0 lg:sticky lg:top-6">{choices}</div> : (
          <PhoneDisclosure title="Choose groups" summary={chosenSummary(groups, chosen)} testId="groups-summary">
            {choices}
          </PhoneDisclosure>
        )}
        {charts.length ? (
          <div ref={chartsRef} className="min-w-0 max-w-[46rem] sideways:max-w-none lg:max-w-none" style={labelColumn}>
            {indicator.universe_phrase ? (
              <p className="m-0 mb-3 text-ink">Everyone in this measure {universeClause(indicator)}.</p>
            ) : null}
            <ul className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 text-sm text-ink max-sm:sticky max-sm:top-0 max-sm:z-20 max-sm:-mx-4 max-sm:border-b max-sm:border-line max-sm:bg-page max-sm:px-4 max-sm:py-2.5 sm:gap-x-7 sm:gap-y-2" aria-label="Key">
              <li className="flex items-center gap-1.5 sm:gap-2">
                <span className="size-3.5 shrink-0 rounded-full bg-data" aria-hidden="true" />
                Estimate
              </li>
              <li className="flex items-center gap-1.5 sm:gap-2">
                <span className="h-2.5 w-5 shrink-0 rounded-full bg-data-soft sm:w-9" aria-hidden="true" />
                95% CI
              </li>
              {reported(overall) ? (
                <li className="flex items-center gap-1.5 sm:gap-2">
                  <span className="h-4 w-0.5 shrink-0 bg-ink-2" aria-hidden="true" />
                  <span>{indicator.universe_phrase ? <>Everyone<span className="max-sm:sr-only"> in this measure</span></> : everyone}, {precise ? formatPct(overall.p, 1) : formatShare(overall.p)}</span>
                </li>
              ) : null}
            </ul>
            {/* On phones, and wherever a finger does the choosing: a mouse finds the rows by itself. */}
            <p className="m-0 mt-3 text-sm text-ink-2 sm:not-pointer-coarse:hidden">Higher, Lower and Similar compare each group with {versus}. Tap a row for exact numbers.</p>
            <div className="mt-4 space-y-4">
              {charts.map(({ group, rows: levels }, i) => (
                <GroupDotPlot key={group.id} group={group} rows={levels} overall={overall} everyone={everyone} versus={versus} scale={scale} precise={precise} first={i === 0} />
              ))}
            </div>
          </div>
        ) : (
          <p className="m-0 text-ink-2" role="status">Choose a group to see how it compares.</p>
        )}
      </div>
    </section>
  )
}
