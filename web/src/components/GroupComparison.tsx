import { startTransition, useOptimistic, type CSSProperties } from 'react'
import { cohortInfo, EXPLORE_YEAR, groupsFor, levelsFor, withUniverse, type Catalog, type Group, type Indicator } from '../lib/catalog'
import { findCell, vsOverall, type Cohort, type EstimateShard } from '../lib/data'
import { formatPct, formatShare } from '../lib/format'
import { fitAxis } from '../lib/axis'
import { labelColumnRem, reported, roundsAlike } from '../lib/groups'
import { vsOverallKind } from '../lib/takeaways'
import { GroupDotPlot, type LevelRow } from './GroupDotPlot'

type Props = {
  catalog: Catalog
  cohort: Cohort
  indicator: Indicator
  shard: EstimateShard
  /** The groups to compare, one chart each, in catalog order. */
  compare: Group[]
  onChange: (compare: string[]) => void
}

/**
 * "Compare groups": the visitor ticks the breakdowns they want, and each gets its own chart. The charts share one scale and
 * the same column widths, so the bars can be read across them, and one key. On wide screens the choices stand beside the
 * charts, which keeps the charts from stretching across the page.
 */
export function GroupComparison({ catalog, cohort, indicator, shard, compare, onChange }: Props) {
  const info = cohortInfo(catalog, cohort)
  const yearSet = String(EXPLORE_YEAR)
  const overall = findCell(shard, yearSet)
  // A box changes the moment it is clicked; the charts follow once the address has changed.
  const [chosen, setChosen] = useOptimistic(compare.map((g) => g.id))
  const toggle = (id: string) =>
    startTransition(() => {
      const next = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id]
      setChosen(next)
      onChange(next)
    })
  const charts = compare.map((group) => ({
    group,
    rows: levelsFor(catalog, cohort, group).map((level): LevelRow => {
      const test = vsOverall(shard, yearSet, group.id, level.id)
      return { level, cell: findCell(shard, yearSet, group.id, level.id), kind: test ? vsOverallKind(test.overallSignificant, test.diff, test.pValue) : null }
    }),
  }))
  const rows = charts.flatMap((c) => c.rows)
  const drawn = [overall, ...rows.map((r) => r.cell)].filter(reported)
  const scale = fitAxis(drawn.map((c) => c.lo), drawn.map((c) => c.hi), 4)
  const precise = rows.some((r) => roundsAlike(r.cell, overall, r.kind))
  // A measure asked only of some people names them once, above the charts, instead of in every row.
  const everyone = indicator.universe_phrase ? 'Everyone in this measure' : `All ${info.people}`
  const versus = indicator.universe_phrase ? 'everyone' : `all ${info.people}`
  const labelColumn = { '--label-col': `${labelColumnRem([everyone, ...rows.map((r) => r.level.label)])}rem` } as CSSProperties
  return (
    <section className="mt-10 border-t border-line pt-8 sm:mt-12" aria-labelledby="compare-groups">
      <h2 id="compare-groups" className="m-0 font-display text-h2 font-bold text-ink">Compare groups · {EXPLORE_YEAR}</h2>
      <div className="mt-3 grid gap-x-10 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <fieldset className="m-0 min-w-0 border-0 p-0 lg:sticky lg:top-6">
          <legend className="p-0 text-sm font-semibold text-ink-2">Choose one or more</legend>
          <div className="mt-2 flex flex-wrap gap-2 lg:flex-col">
            {groupsFor(catalog, cohort).map((g) => {
              const on = chosen.includes(g.id)
              return (
                <label
                  key={g.id}
                  className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold leading-5 ring-1 lg:rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${on ? 'bg-surface-cool text-ink ring-ink-2' : 'bg-surface text-ink-2 ring-line hover:text-ink hover:ring-ink-2'}`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(g.id)} className="m-0 size-4 shrink-0 cursor-pointer accent-ink outline-none" />
                  {g.label}
                </label>
              )
            })}
          </div>
        </fieldset>
        {charts.length ? (
          <div className="min-w-0 max-w-[46rem] lg:max-w-none" style={labelColumn}>
            {indicator.universe_phrase ? (
              <p className="m-0 mb-3 text-ink">Everyone in this measure means {withUniverse(info.phrase, indicator)}.</p>
            ) : null}
            <ul className="m-0 flex list-none flex-wrap items-center gap-x-7 gap-y-2 p-0 text-sm text-ink" aria-label="Key">
              <li className="flex items-center gap-2">
                <span className="size-3.5 shrink-0 rounded-full bg-data" aria-hidden="true" />
                Estimate
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2.5 w-9 shrink-0 rounded-full bg-data/35" aria-hidden="true" />
                95% CI
              </li>
              {reported(overall) ? (
                <li className="flex items-center gap-2">
                  <span className="h-4 w-0.5 shrink-0 bg-ink-2" aria-hidden="true" />
                  {everyone}, {precise ? formatPct(overall.p, 1) : formatShare(overall.p)}
                </li>
              ) : null}
            </ul>
            <div className="mt-4 space-y-4">
              {charts.map(({ group, rows: levels }) => (
                <GroupDotPlot key={group.id} group={group} rows={levels} overall={overall} everyone={everyone} versus={versus} scale={scale} precise={precise} />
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
