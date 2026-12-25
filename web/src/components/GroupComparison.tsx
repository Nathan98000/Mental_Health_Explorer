import { Link } from 'react-router'
import { cohortInfo, groupsFor, levelsFor, populationPhrase, withUniverse, type Catalog, type Group, type Indicator, type Level } from '../lib/catalog'
import { findCell, vsOverall, type Cohort, type EstimateShard } from '../lib/data'
import { formatPct, formatShare } from '../lib/format'
import { niceMaxPct, pooledWouldHelp, reported, roundsAlike } from '../lib/groups'
import { vsOverallKind } from '../lib/takeaways'
import { GroupDotPlot } from './GroupDotPlot'

type Props = {
  catalog: Catalog
  cohort: Cohort
  indicator: Indicator
  shard: EstimateShard
  yearSet: string
  /** e.g. "2024" or "2021–2024 combined". */
  when: string
  group: Group | null
  level: Level | null
  /** Where "Try all years combined" goes. */
  allYearsTo: string
}

/** Groups shown open when everyone is selected; the rest fold under "More groups". */
const OPEN_GROUPS = 3

/**
 * "Compared with other groups": every breakdown group in one list on one shared scale, with a key and a note on what the
 * words mean. With a level selected its group comes first and the rest fold under "Other groups"; with everyone, the first
 * few groups are open and the rest fold.
 */
export function GroupComparison({ catalog, cohort, indicator, shard, yearSet, when, group, level, allYearsTo }: Props) {
  const groups = groupsFor(catalog, cohort)
  const { people } = cohortInfo(catalog, cohort)
  const overall = findCell(shard, yearSet)
  const rows = groups.flatMap((g) =>
    levelsFor(catalog, cohort, g).map((l) => {
      const test = vsOverall(shard, yearSet, g.id, l.id)
      return { cell: findCell(shard, yearSet, g.id, l.id), kind: test ? vsOverallKind(test.overallSignificant, test.diff, test.pValue) : null }
    }),
  )
  const maxPct = niceMaxPct([overall, ...rows.map((r) => r.cell)].filter(reported).map((c) => c.hi))
  const precise = rows.some((r) => roundsAlike(r.cell, overall, r.kind))
  // A measure asked only of some people names them once, above the list, instead of in every heading.
  const everyone = indicator.universe_phrase ? 'Everyone in this measure' : `All ${people}`
  const versus = indicator.universe_phrase ? 'everyone' : `all ${people}`
  const card = (list: Group[]) => (
    <GroupDotPlot
      catalog={catalog}
      cohort={cohort}
      shard={shard}
      groups={list}
      selected={group && level ? { group, level } : null}
      yearSet={yearSet}
      everyone={everyone}
      versus={versus}
      maxPct={maxPct}
      precise={precise}
    />
  )
  const [open, folded] = group ? [[group], groups.filter((g) => g.id !== group.id)] : [groups.slice(0, OPEN_GROUPS), groups.slice(OPEN_GROUPS)]
  return (
    <section className="mt-10 border-t border-line pt-8 sm:mt-12" aria-labelledby="compare-groups">
      <h2 id="compare-groups" className="m-0 font-display text-h2 font-bold text-ink">Compared with other groups · {when}</h2>
      {indicator.universe_phrase ? (
        <p className="m-0 mt-2 max-w-3xl text-ink">Everyone in this measure means {withUniverse(populationPhrase(catalog, cohort), indicator)}.</p>
      ) : null}
      <ul className="m-0 mt-3 flex list-none flex-wrap items-center gap-x-7 gap-y-2 p-0 text-sm text-ink" aria-label="Key">
        <li className="flex items-center gap-2">
          <span className="flex shrink-0 justify-center max-sm:w-9" aria-hidden="true"><span className="size-3.5 rounded-full bg-data" /></span>
          Estimate
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-9 shrink-0 rounded-full bg-data/35" aria-hidden="true" />
          95% confidence interval: the likely range for the true number
        </li>
        {reported(overall) ? (
          <li className="flex items-center gap-2">
            <span className="flex shrink-0 justify-center max-sm:w-9" aria-hidden="true"><span className="h-4 w-0.5 bg-ink-2" /></span>
            {everyone}, {precise ? formatPct(overall.p, 1) : formatShare(overall.p)}
          </li>
        ) : null}
      </ul>
      <p className="m-0 mt-2 max-w-4xl text-sm text-ink-2" data-testid="comparison-note">
        <strong className="text-ink">Higher</strong> and <strong className="text-ink">Lower</strong> mean the difference from {versus} is statistically significant: too large to be explained by
        chance. <strong className="text-ink">Similar</strong> means no clear difference. The word comes from a test, so a wide bar can touch the line and still be Higher or Lower.
      </p>
      {pooledWouldHelp(catalog, cohort, shard, yearSet) ? (
        <p className="m-0 mt-2 max-w-3xl text-sm text-ink-2">
          Some groups have too few responses in {when}.{' '}
          <Link to={allYearsTo} className="font-semibold text-primary-ink underline">Try all years combined</Link>
        </p>
      ) : null}
      <div className="mt-4">{card(open)}</div>
      {folded.length > 0 ? (
        <details className="mt-6">
          <summary className="min-h-6 cursor-pointer font-display text-h3 font-bold text-ink">{group ? 'Other groups' : `More groups (${folded.length})`}</summary>
          <div className="mt-4">{card(folded)}</div>
        </details>
      ) : null}
    </section>
  )
}
