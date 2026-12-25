import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  InShort,
  IntervalFigure,
  PublicFileFigure,
  RespondentsFigure,
  ResponseFigure,
  SignificanceFigure,
  SuicideAnswersFigure,
  SuppressionFigure,
  SymptomsFigure,
  ValidationFigure,
  WeightingFigure,
} from '../components/MethodFigures'
import { ScrollTable } from '../components/ScrollTable'
import { Loading, LoadError } from '../components/Status'
import { cohortInfo, onExplore, SURVEY_YEARS, type Catalog, type Indicator } from '../lib/catalog'
import { loadAvailability, loadEstimates, loadManifest, type Availability, type Cohort, type Manifest } from '../lib/data'
import { citation } from '../lib/exports'
import { formatCount } from '../lib/format'
import { CHECKED_TOTAL, RESPONDENT_TOTAL } from '../lib/methods'
import { explorePath, trendsPath } from '../lib/routes'
import { useCatalog } from '../lib/useCatalog'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useResource } from '../lib/useResource'

const REPORT_URL = 'https://github.com/Nathan98000/Mental_Health_Explorer/blob/main/validation/REPORT.md'
const REPO_URL = 'https://github.com/Nathan98000/Mental_Health_Explorer'

/** The page's sections, in order; the jump links at the top follow this list. */
const SECTIONS = {
  'key-terms': 'Key terms',
  'how-to-cite': 'How to cite',
  'data-source': 'Data source',
  'how-computed': 'How the estimates are computed',
  suppression: 'When a number is not shown',
  'teen-suicide': 'How teen suicide questions are counted',
  differences: 'Why numbers can differ from SAMHSA’s reports',
  limitations: 'Limitations',
  validation: 'Validation',
  dictionary: 'Data dictionary',
  availability: 'Which years each measure is available',
  groups: 'Population groups',
} as const

/** Plain definitions of the terms that need no picture. */
const KEY_TERMS: [string, string][] = [
  ['Percentage', 'The weighted share of the people in a group. Some measures are out of a smaller group, such as teens who had a major depressive episode; the line under each number says which.'],
  ['Survey weight', 'How many people in the population a respondent stands for. It adjusts for each person’s chance of being selected and for who took part.'],
  ['Not shown', 'The estimate is too unreliable to publish. Tap or hover over “Not shown” to see why.'],
  ['Not available', 'The measure is not in the data for that year.'],
  ['Past year, past month', 'The 12 months, or the 30 days, before the interview.'],
  ['DSM', 'The Diagnostic and Statistical Manual of Mental Disorders, which clinicians in the U.S. use to diagnose mental health conditions.'],
]

/** What a reader should keep in mind; each is a short heading and a sentence. */
const LIMITATIONS: [string, string][] = [
  ['It can’t show causes', 'The survey shows how common things are and which go together. Each year has a new sample, so no one is followed over time.'],
  ['Answers are self-reported', 'People may forget, misunderstand or hold back. Confidence intervals do not account for this, or for differences between people who took part and people who did not.'],
  ['Some people are not covered', 'The survey leaves out people in jails, hospitals and other institutions, active-duty military, and people who are homeless and not in a shelter.'],
  ['Teens and adults get some different questions', 'Teen and young adult estimates are not always directly comparable.'],
  ['Some years can’t be compared', 'Survey methods changed, so estimates from 2021 on are not comparable with earlier years. SAMHSA also advises against comparing 2024 mental health treatment and inhalant data with earlier years.'],
  ['Some topics are missing', 'The public use file has no state, sexual orientation or gender identity, and no question to teens about suicide attempts.'],
]

type SectionId = keyof typeof SECTIONS

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  return (
    <section className="mt-10 scroll-mt-6 border-t border-line pt-8" aria-labelledby={id}>
      <h2 id={id} className="m-0 font-display text-h2 font-bold text-ink">{SECTIONS[id]}</h2>
      <div className="mt-4 flex flex-col gap-5 text-ink">{children}</div>
    </section>
  )
}

/** Running text, kept to a comfortable line length. */
function Prose({ children }: { children: ReactNode }) {
  return <p className="m-0 max-w-[68ch] text-pretty">{children}</p>
}

/** A light panel that sets a picture apart from the text around it. */
function Panel({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-7">{children}</div>
}

/** A term with its picture beside it. */
function IllustratedTerm({ term, figure, children }: { term: string; figure: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-center gap-x-12 gap-y-5 border-t border-line py-7 first:border-0 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="min-w-0">
        <h3 className="m-0 font-display text-h3 font-bold text-ink">{term}</h3>
        <div className="mt-1.5 flex flex-col gap-2 text-pretty text-base text-ink-2">{children}</div>
      </div>
      <div className="min-w-0">{figure}</div>
    </div>
  )
}

/** The exact method, for readers who want it. */
function Details({ summary, items }: { summary: string; items: [string, ReactNode][] }) {
  return (
    <details>
      <summary className="min-h-6 w-fit cursor-pointer font-semibold text-ink">{summary}</summary>
      <dl className="m-0 mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
        {items.map(([term, text]) => (
          <div key={term} className="contents">
            <dt className="text-base font-semibold text-ink">{term}</dt>
            <dd className="m-0 -mt-3 max-w-[62ch] text-base text-ink-2 sm:mt-0">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

/** What the metro levels mean, under "Where they live". */
const METRO_NOTE = 'Large metro: counties in metropolitan areas of 1 million people or more. Small metro: counties in metropolitan areas of fewer than 1 million. Nonmetro: counties outside metropolitan areas.'

function yearsText(years: number[]): string {
  const sorted = [...years].sort((a, b) => a - b)
  const contiguous = sorted.every((y, i) => i === 0 || y === sorted[i - 1] + 1)
  return contiguous && sorted.length > 1 ? `${sorted[0]}–${sorted[sorted.length - 1]}` : sorted.join(', ')
}

/** Everything to know about a measure's data, in one paragraph. */
const notes = (i: Indicator) => [...i.caveats, i.method_note].filter(Boolean).join(' ')

function Dictionary({ catalog }: { catalog: Catalog }) {
  const [query, setQuery] = useState('')
  const id = useId()
  const q = query.trim().toLowerCase()
  const rows = catalog.indicators.filter((i) => !q || [i.label, i.definition, i.source, cohortInfo(catalog, i.cohort).label].some((t) => t.toLowerCase().includes(q)))
  const th = 'border-b border-line py-2 pr-4 text-left font-semibold'
  const td = 'border-b border-line py-2 pr-4 align-top'
  // A measure that is not available for Explore's year has only a Trends page to go to.
  const measureName = (i: Indicator) => (
    <>
      <span className="font-medium text-ink">{i.label}</span>{' '}
      <Link to={onExplore(i) ? explorePath(i.cohort, i.id) : trendsPath(i.cohort, i.id)} className="inline-flex min-h-6 items-center whitespace-nowrap text-xs font-semibold text-primary-ink underline">
        {onExplore(i) ? 'Explore' : 'Trends'} <span aria-hidden="true">→</span>
        <span className="sr-only"> {i.label}</span>
      </Link>
    </>
  )
  const cohorts: Cohort[] = ['teen', 'young_adult']
  return (
    <>
      <div className="max-w-md">
        <label htmlFor={id} className="mb-1 block text-sm font-semibold text-ink-2">Search the dictionary</label>
        <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. depression, vaping, YMDEYR" className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-base text-ink" />
      </div>
      <p className="m-0 text-sm text-ink-2" role="status">
        {rows.length ? `${rows.length} of ${catalog.indicators.length} measures shown.` : `No measures match “${query.trim()}”.`}
      </p>
      {cohorts.map((cohort) => {
        const mine = rows.filter((i) => i.cohort === cohort)
        const info = cohortInfo(catalog, cohort)
        if (!mine.length) return null
        // A search opens both lists; otherwise they start closed.
        return (
          <details key={cohort} open={q ? true : undefined} className="border-t border-line pt-3" data-cohort={cohort}>
            <summary className="min-h-6 cursor-pointer font-display text-h3 font-bold text-ink">
              {info.label} ages {info.ages} <span className="font-sans text-sm font-normal text-ink-2">({mine.length})</span>
            </summary>
            {/* Phones: one entry per measure. */}
            <ul className="m-0 mt-2 list-none p-0 sm:hidden">
              {mine.map((i) => (
                <li key={i.id} className="border-b border-line py-3">
                  <p className="m-0">{measureName(i)}</p>
                  <p className="m-0 mt-1 text-sm text-ink-2">{yearsText(i.years)} · <code>{i.source}</code></p>
                  <p className="m-0 mt-2 text-sm text-ink">{i.definition}</p>
                  {notes(i) ? <p className="m-0 mt-1 text-xs text-muted">{notes(i)}</p> : null}
                </li>
              ))}
            </ul>
            <div className="mt-2 hidden sm:block">
              <ScrollTable label={`Data dictionary, ${info.label.toLowerCase()}`}>
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">Data dictionary, {info.label.toLowerCase()} ages {info.ages}</caption>
                  <thead>
                    <tr className="text-ink-2">
                      <th scope="col" className={th}>Measure</th>
                      <th scope="col" className={th}>Age group</th>
                      <th scope="col" className={th}>Definition</th>
                      <th scope="col" className={th}>Source variable</th>
                      <th scope="col" className={th}>Years</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.map((i) => (
                      <tr key={i.id}>
                        <th scope="row" className={`${td} text-left font-normal`}>{measureName(i)}</th>
                        <td className={td}>{info.label}</td>
                        <td className={`${td} min-w-72`}>
                          {i.definition}
                          {notes(i) ? <span className="block text-xs text-muted">{notes(i)}</span> : null}
                        </td>
                        <td className={td}><code>{i.source}</code></td>
                        <td className={`${td} whitespace-nowrap`}>{yearsText(i.years)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollTable>
            </div>
          </details>
        )
      })}
    </>
  )
}

function AvailabilityMatrix({ catalog, availability }: { catalog: Catalog; availability: Availability }) {
  const th = 'border-b border-line py-2 pr-4 text-left font-semibold'
  const cohorts: Cohort[] = ['teen', 'young_adult']
  const cell = (indicator: Indicator, year: number) => {
    const entry = availability[indicator.cohort]?.[indicator.id]?.[String(year)]
    const yes = !!entry?.collected
    return (
      <span title={yes ? `${formatCount(entry.n_valid)} respondents` : undefined}>
        <span className={`mx-auto block size-3.5 rounded-full ${yes ? 'bg-data' : 'ring-[1.5px] ring-inset ring-muted/50'}`} aria-hidden="true" />
        <span className="sr-only">{yes ? 'Available' : 'Not available'}</span>
      </span>
    )
  }
  return (
    <ScrollTable label="Years each measure is available, as a table">
      <table className="tabular w-full border-collapse text-sm">
        <caption className="sr-only">Years each measure is available</caption>
        <thead>
          <tr className="text-ink-2">
            <th scope="col" className={th}>Measure</th>
            <th scope="col" className="border-b border-line py-2 pr-2 text-left font-semibold sm:pr-4">Age group</th>
            {SURVEY_YEARS.map((y) => (
              <th key={y} scope="col" className="border-b border-line px-1 py-2 text-center font-semibold sm:px-3">{y}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.flatMap((cohort) =>
            catalog.indicators
              .filter((i) => i.cohort === cohort)
              .map((i) => (
                <tr key={`${cohort}-${i.id}`}>
                  <th scope="row" className="border-b border-line py-2 pr-4 text-left font-medium">{i.label}</th>
                  <td className="border-b border-line py-2 pr-2 sm:pr-4">{cohortInfo(catalog, cohort).label}</td>
                  {SURVEY_YEARS.map((y) => (
                    <td key={y} className="border-b border-line px-1 py-2 sm:px-3">{cell(i, y)}</td>
                  ))}
                </tr>
              )),
          )}
        </tbody>
      </table>
    </ScrollTable>
  )
}

function Groups({ catalog }: { catalog: Catalog }) {
  const cohorts = catalog.cohorts.length
  return (
    <dl className="m-0 grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {catalog.groups
        .filter((g) => !g.crosses_only)
        .map((g) => (
          <div key={g.id} className="min-w-0">
            <dt className="text-base font-bold text-ink">
              {g.label}
              {g.cohorts.length < cohorts ? <span className="font-normal text-ink-2"> ({g.cohorts.map((c) => cohortInfo(catalog, c).label.toLowerCase()).join(' and ')} only)</span> : null}
            </dt>
            <dd className="m-0 mt-2">
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {g.levels.map((l) => <li key={l.id} className="rounded-full bg-surface px-3 py-1 text-sm text-ink ring-1 ring-line">{l.label}</li>)}
              </ul>
              {g.id === 'metro' ? <p className="m-0 mt-2 text-sm text-ink-2">{METRO_NOTE}</p> : null}
            </dd>
          </div>
        ))}
    </dl>
  )
}

function Generated({ manifest }: { manifest: Manifest }) {
  return (
    <p className="m-0 text-sm text-ink-2">
      The data files were generated on {manifest.generated}
      {manifest.pipeline_sha ? <> from pipeline commit <code>{manifest.pipeline_sha.slice(0, 12)}</code></> : null}.
    </p>
  )
}

export default function Methods() {
  useDocumentTitle('Methods and data dictionary')
  const catalog = useCatalog()
  const availability = useResource('availability', loadAvailability)
  const manifest = useResource('manifest', loadManifest)
  // The pictures use a real measure, so their numbers always match the rest of the site.
  const example = useResource('estimates/teen/mde_py', () => loadEstimates('teen', 'mde_py'))
  const shard = example.status === 'ready' ? example.data : null
  const cite = citation({ title: 'Methods and data dictionary', url: window.location.href })
  const link = 'text-primary-ink underline'
  return (
    <>
      <h1 className="m-0 font-display text-h1 font-extrabold tracking-tight text-ink">Methods and data dictionary</h1>
      <InShort shard={shard} />
      {/* From 1024 px the jump links sit in a sticky right column; on smaller screens they come first. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_12rem] lg:gap-x-12">
        <nav aria-label="On this page" className="mt-8 lg:col-start-2 lg:row-start-1 lg:mt-10">
          <div className="lg:sticky lg:top-6">
            <p className="m-0 text-sm font-semibold text-ink-2">On this page</p>
            <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm lg:flex-col lg:gap-y-2">
              {Object.entries(SECTIONS).map(([id, title]) => (
                <li key={id}>
                  <a href={`#${id}`} className={link}>{title}</a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <Section id="key-terms">
            <Panel>
              <IllustratedTerm term="95% confidence interval (95% CI)" figure={<IntervalFigure />}>
                <p className="m-0">A range that shows how precise an estimate is. If the survey were repeated many times, about 95% of the intervals calculated this way would contain the true value.</p>
                <p className="m-0">A wider interval means a less precise estimate, usually because fewer people answered.</p>
              </IllustratedTerm>
              <IllustratedTerm term="Statistically significant" figure={shard ? <SignificanceFigure shard={shard} /> : <div className="min-h-64" />}>
                <p className="m-0">If there were no real difference in the population, a gap at least this large would turn up in fewer than 5% of samples (p&nbsp;&lt;&nbsp;0.05). Only then do we say a number fell, rose, or is higher or lower.</p>
                <p className="m-0">&ldquo;About the same&rdquo; or &ldquo;similar&rdquo; means the test found no clear difference, not that there is none. Significant doesn&rsquo;t mean large, and it doesn&rsquo;t say why.</p>
              </IllustratedTerm>
              <IllustratedTerm term="Major depressive episode" figure={<SymptomsFigure />}>
                <p className="m-0">Five or more of nine symptoms during the same two weeks or longer, based on DSM criteria.</p>
                <p className="m-0">It is determined from survey answers, not by a clinician.</p>
              </IllustratedTerm>
            </Panel>
            <dl className="m-0 grid gap-x-10 gap-y-5 pt-2 sm:grid-cols-2">
              {KEY_TERMS.map(([term, text]) => (
                <div key={term}>
                  <dt className="text-base font-bold">{term}</dt>
                  <dd className="m-0 mt-0.5 text-base text-ink-2">{text}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="how-to-cite">
            <Panel>
              <p className="m-0 wrap-anywhere text-base">{cite}</p>
            </Panel>
            <p className="m-0 max-w-[75ch] text-sm text-ink-2">
              Data: Substance Abuse and Mental Health Services Administration, Center for Behavioral Health Statistics and Quality. National Survey
              on Drug Use and Health 2021–2024 public use file. SAMHSA&rsquo;s data may be used only for statistical purposes.
            </p>
            {manifest.status === 'ready' ? <Generated manifest={manifest.data} /> : null}
          </Section>

          <Section id="data-source">
            <Prose>
              All estimates come from the National Survey on Drug Use and Health (NSDUH), run every year by the Substance Abuse and Mental Health
              Services Administration (SAMHSA). It covers civilians living in households and in places such as college dorms and shelters. The
              2021–2024 public use file has {formatCount(RESPONDENT_TOTAL)} respondents:
            </Prose>
            <RespondentsFigure />
            <div className="pt-3"><ResponseFigure /></div>
            <Prose>
              Both are weighted response rates. The survey weights adjust for who took part, but with rates this low, the people who answered may
              still differ from those who didn&rsquo;t in ways the weights can&rsquo;t correct.
            </Prose>
          </Section>

          <Section id="how-computed">
            <Prose>Each estimate is a weighted percentage: every respondent counts for as many people as they stand for.</Prose>
            <Panel><WeightingFigure /></Panel>
            <Details
              summary="Technical details"
              items={[
                ['Estimates', 'Weighted proportions for single years, using the file’s one-year analysis weight. The weights account for selection probabilities and nonresponse and are adjusted to population totals. They represent the civilian, noninstitutionalized population.'],
                ['Missing answers', 'For some measures, including substance use, SAMHSA replaces missing answers with statistically imputed ones. For the others, people without an answer are left out.'],
                ['Standard errors', 'Taylor series linearization with the file’s variance strata and primary sampling units. Groups are analyzed as domains of the full sample.'],
                ['Confidence intervals', '95% intervals calculated on the logit scale, with critical values from the t distribution with 50 degrees of freedom. They are not symmetric around the estimate.'],
                ['Change between years', 'A two-sided t test of the difference between the two estimates, with 50 degrees of freedom. We report a change when p < 0.05.'],
                ['Differences between groups', 'First, an adjusted Wald F test of whether all the groups’ percentages are equal. Then a two-sided t test of each group against everyone, which accounts for the overlap between them. We call a group higher or lower only when p < 0.05 in both.'],
                ['Multiple comparisons', 'There is no further adjustment. Where nothing truly differs, up to about 1 test in 20 will still come out significant by chance.'],
              ]}
            />
          </Section>

          <Section id="suppression">
            <Prose>An estimate appears as &ldquo;Not shown&rdquo; for any of three reasons, following SAMHSA&rsquo;s 2024 rules.</Prose>
            <SuppressionFigure />
            <Details
              summary="The exact rule"
              items={[
                ['Sample size', 'Fewer than 50 respondents in the denominator, unweighted.'],
                ['Precision', <>For an estimate p of 50% or less, the relative standard error of &minus;ln(p) is above 0.175. Above 50%, 1 &minus; p takes the place of p.</>],
                ['No variation', 'The estimate is exactly 0% or 100%.'],
                ['Source', 'Table 11.1 of the 2024 NSDUH public use file users’ guide.'],
              ]}
            />
          </Section>

          <Section id="teen-suicide">
            <Prose>
              Teens can answer the questions on suicidal thoughts and plans in four ways. Like SAMHSA&rsquo;s published estimates, ours count only
              &ldquo;Yes&rdquo; as yes.
            </Prose>
            <SuicideAnswersFigure />
            <Prose>Some teens who were unsure or didn&rsquo;t want to answer may have had these thoughts, so the true percentages may be higher.</Prose>
          </Section>

          <Section id="differences">
            <div className="grid items-center gap-x-12 gap-y-5 sm:grid-cols-2">
              <Prose>
                To protect privacy, the public use file is a random subset of the interviews, with some values replaced or grouped. SAMHSA&rsquo;s
                reports use the full, restricted file, so its published figures can differ slightly from the estimates here.
              </Prose>
              <PublicFileFigure />
            </div>
          </Section>

          <Section id="limitations">
            <dl className="m-0 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {LIMITATIONS.map(([term, text]) => (
                <div key={term}>
                  <dt className="text-base font-bold">{term}</dt>
                  <dd className="m-0 mt-0.5 text-base text-ink-2">{text}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="validation">
            <Prose>
              We recalculated all {CHECKED_TOTAL} figures in four of SAMHSA&rsquo;s codebook tables (4a, 4b, 5a and 5b) from the raw file. Every one matched as printed.
            </Prose>
            <ValidationFigure />
            <Prose>
              The R <code>survey</code> package gave the same results for a random selection of estimates, standard errors and tests. See the{' '}
              <a className={link} href={REPORT_URL}>validation report</a> and the <a className={link} href={REPO_URL}>source code</a> on GitHub.
            </Prose>
          </Section>

          <Section id="dictionary">
            {catalog.status === 'ready' ? <Dictionary catalog={catalog.data} /> : catalog.status === 'error' ? <LoadError what="The dictionary" /> : <Loading what="the dictionary" />}
          </Section>

          <Section id="availability">
            {catalog.status === 'ready' && availability.status === 'ready' ? (
              <details>
                <summary className="min-h-6 w-fit cursor-pointer font-semibold text-ink">Show the table</summary>
                <div className="mt-3">
                  <AvailabilityMatrix catalog={catalog.data} availability={availability.data} />
                </div>
              </details>
            ) : catalog.status === 'error' || availability.status === 'error' ? (
              <LoadError what="The availability table" />
            ) : (
              <Loading what="the availability table" />
            )}
          </Section>

          <Section id="groups">
            {catalog.status === 'ready' ? <Groups catalog={catalog.data} /> : null}
          </Section>
        </div>
      </div>
    </>
  )
}
