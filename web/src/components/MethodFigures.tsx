/**
 * The pictures on Methods. Text that has to be read is HTML beside or under the drawing, so it keeps its size on phones;
 * the drawings are decoration for screen readers wherever the text next to them says the same.
 */
import type { ReactNode } from 'react'
import { seriesByYear, trendTest, type EstimateShard, type YearPoint } from '../lib/data'
import { formatCount, formatShare, formatSharePair } from '../lib/format'
import { CHECKED, FILES, RESPONDENTS, RESPONSE_RATES } from '../lib/methods'
import { changeKind, type ChangeKind } from '../lib/takeaways'
import { PersonMark } from './PersonMark'

const NOTE = 'm-0 text-sm text-ink-2'

/* ------------------------------------------------------------------ from a sample to an estimate */

/** Which of the crowd's figures are drawn into the sample: spread out, in no pattern. */
const CROWD = { columns: 17, rows: 5 }
const SAMPLED = new Set([3, 12, 21, 32, 39, 50, 58, 64, 77])

function SampleDrawing() {
  return (
    <svg viewBox="0 0 272 100" className="block h-auto w-full max-w-[17rem]" aria-hidden="true">
      {Array.from({ length: CROWD.columns * CROWD.rows }, (_, i) => (
        <PersonMark key={i} x={8 + (i % CROWD.columns) * 16} y={2 + Math.floor(i / CROWD.columns) * 20} scale={0.44} filled={SAMPLED.has(i)} />
      ))}
    </svg>
  )
}

/** How many faint figures stand behind each solid one. */
const STANDS_FOR = [5, 11, 3, 8]

function WeightDrawing() {
  return (
    <svg viewBox="0 0 272 100" className="block h-auto w-full max-w-[17rem]" aria-hidden="true">
      {STANDS_FOR.map((count, i) => {
        const left = 6 + i * 70
        return (
          <g key={i}>
            <rect x={left} y={2} width={56} height={96} rx={12} fill="var(--surface)" />
            <PersonMark x={left + 14} y={31} filled />
            {Array.from({ length: count }, (_, k) => (
              <PersonMark key={k} x={left + 31 + Math.floor(k / 4) * 9} y={12 + (k % 4) * 20} scale={0.42} filled={false} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}

function EstimateDrawing({ point }: { point: YearPoint }) {
  const { p, lo, hi } = point.cell
  if (p === null || lo === null || hi === null) return null
  const from = Math.floor(lo * 100) - 2
  const to = Math.ceil(hi * 100) + 2
  const x = (v: number) => 12 + ((v * 100 - from) / (to - from)) * 248
  return (
    <svg viewBox="0 0 272 100" className="block h-auto w-full max-w-[17rem]" aria-hidden="true" fontFamily="Inter Variable, Inter, system-ui, sans-serif">
      <text x={x(p)} y={36} textAnchor="middle" fontSize={34} fontWeight={800} fill="var(--data)" fontFamily="Nunito Variable, Inter Variable, sans-serif">{formatShare(p)}</text>
      <line x1={12} x2={260} y1={76} y2={76} stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={1.5} />
      {Array.from({ length: to - from + 1 }, (_, i) => (
        <line key={i} x1={x((from + i) / 100)} x2={x((from + i) / 100)} y1={76} y2={83} stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={1.5} />
      ))}
      <line x1={x(lo)} x2={x(hi)} y1={60} y2={60} stroke="var(--data-soft)" strokeWidth={9} strokeOpacity={0.55} strokeLinecap="round" />
      <circle cx={x(p)} cy={60} r={7.5} fill="var(--data)" stroke="var(--surface-cool)" strokeWidth={2} />
    </svg>
  )
}

/** The page's opening picture: a sample, what weighting does, and the estimate that comes out. */
export function InShort({ shard }: { shard: EstimateShard | null }) {
  const latest = shard ? seriesByYear(shard).filter((d) => !d.cell.suppressed).at(-1) : undefined
  const steps: { title: string; text: string; drawing: ReactNode }[] = [
    { title: 'Ask a random sample', text: 'Each year, SAMHSA surveys randomly selected people across the U.S.', drawing: <SampleDrawing /> },
    { title: 'Weight the answers', text: 'Each person stands for a number of others, so that the sample represents the whole population.', drawing: <WeightDrawing /> },
    { title: 'Estimate the percentage', text: 'Every number here is an estimate. Its confidence interval shows how precise it is.', drawing: latest ? <EstimateDrawing point={latest} /> : null },
  ]
  return (
    <div className="mt-6 rounded-3xl bg-surface-cool p-5 text-ink sm:p-8" role="note" aria-label="In short">
      <ol className="m-0 grid list-none gap-x-10 gap-y-8 p-0 md:grid-cols-3">
        {steps.map((step) => (
          <li key={step.title}>
            <div className="flex h-28 items-center">{step.drawing}</div>
            <p className="m-0 mt-3 font-display text-h3 font-bold">{step.title}</p>
            <p className="m-0 mt-1 max-w-[34ch] text-pretty text-base text-ink-2">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------------ key terms */

/** Twenty made-up samples: how far each estimate lands from the true value, in standard errors. One is more than two away. */
const DRAWS = [-0.4, 1.1, 0.3, -1.5, 0.8, -0.2, 1.7, -0.9, 0.1, -1.2, 0.6, 2.6, -0.6, 0.9, -1.8, 0.4, -0.1, 1.3, -0.7, 0.2]
const SPREAD = [1, 0.92, 1.08, 1, 0.95, 1.1, 0.98, 1.05, 0.9, 1.02, 1.06, 0.94, 1, 1.08, 1.03, 0.92, 1.05, 0.97, 1, 1.1]

/** What "95%" means: 20 samples, 20 intervals, and 19 of them contain the true value. */
export function IntervalFigure() {
  const step = 18
  const unit = 17
  const middle = 84
  return (
    <figure className="m-0">
      <svg viewBox="0 0 372 160" className="block h-auto w-full" role="img" aria-label="Illustration: 20 samples each give an estimate with a 95% confidence interval. The intervals of 19 contain the true value; one misses it.">
        <line x1={0} x2={372} y1={middle} y2={middle} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="5 4" />
        {DRAWS.map((draw, i) => {
          const y = middle - draw * unit
          const half = 2 * unit * SPREAD[i]
          const misses = Math.abs(draw) > 2 * SPREAD[i]
          const x = 15 + i * step
          return (
            <g key={i} data-misses={misses ? 'true' : undefined}>
              <line x1={x} x2={x} y1={y - half} y2={y + half} stroke={misses ? 'var(--ink)' : 'var(--data-soft)'} strokeOpacity={misses ? 1 : 0.55} strokeWidth={6} strokeLinecap="round" />
              <circle cx={x} cy={y} r={4} fill={misses ? 'var(--ink)' : 'var(--data)'} stroke="var(--surface)" strokeWidth={1.5} />
            </g>
          )
        })}
      </svg>
      <figcaption className={`${NOTE} mt-2`}>Illustration: 20 samples, 20 intervals. The dashed line is the true value; one interval misses it.</figcaption>
    </figure>
  )
}

const VERDICT: Record<ChangeKind, string> = { fell: 'Fell', rose: 'Rose', same: 'About the same' }

function pText(p: number): string {
  return p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(p < 0.1 ? 3 : 2)}`
}

function Comparison({ a, b, pValue, diff, scale }: { a: YearPoint; b: YearPoint; pValue: number; diff: number; scale: (p: number) => number }) {
  const kind = changeKind(diff, pValue)
  if (!kind) return null
  const [ta, tb] = formatSharePair(a.cell.p as number, b.cell.p as number)
  const points = [
    { x: 18, d: a, text: ta },
    { x: 122, d: b, text: tb },
  ]
  return (
    <div>
      <svg viewBox="0 0 150 150" className="block h-auto w-full max-w-[12rem]" aria-hidden="true" fontFamily="Inter Variable, Inter, system-ui, sans-serif" fontSize={14}>
        <line x1={18} x2={122} y1={scale(a.cell.p as number)} y2={scale(b.cell.p as number)} stroke="var(--data)" strokeWidth={2.5} strokeDasharray={kind === 'same' ? '2 5' : undefined} strokeLinecap="round" />
        {points.map(({ x, d, text }) => (
          <g key={d.year}>
            <line x1={x} x2={x} y1={scale(d.cell.lo as number)} y2={scale(d.cell.hi as number)} stroke="var(--data-soft)" strokeOpacity={0.55} strokeWidth={8} strokeLinecap="round" />
            <circle cx={x} cy={scale(d.cell.p as number)} r={5.5} fill="var(--data)" stroke="var(--surface)" strokeWidth={2} />
            <text x={x} y={scale(d.cell.hi as number) - 11} textAnchor="middle" fill="var(--ink)" fontWeight={650}>{text}</text>
            <text x={x} y={146} textAnchor="middle" fill="var(--muted)">{d.year}</text>
          </g>
        ))}
      </svg>
      <p className="m-0 mt-1 text-base font-semibold text-ink">{VERDICT[kind]}</p>
      <p className={NOTE}>{pText(pValue)}</p>
    </div>
  )
}

/** Two real comparisons of the same measure, one the test supports and one it does not. */
export function SignificanceFigure({ shard }: { shard: EstimateShard }) {
  const shown = seriesByYear(shard).filter((d) => !d.cell.suppressed && d.cell.lo !== null && d.cell.hi !== null)
  if (shown.length < 3) return null
  const first = shown[0]
  const pairs = [shown[1], shown[shown.length - 1]].flatMap((b) => {
    const test = trendTest(shard, null, null, first.year, b.year)
    return test ? [{ b, test }] : []
  })
  const values = [first, ...pairs.map((d) => d.b)]
  const lo = Math.min(...values.map((d) => d.cell.lo as number))
  const hi = Math.max(...values.map((d) => d.cell.hi as number))
  const scale = (p: number) => 28 + ((hi - p) / (hi - lo)) * 92
  return (
    <figure className="m-0">
      <div className="grid grid-cols-2 gap-6">
        {pairs.map(({ b, test }) => (
          <Comparison key={b.year} a={first} b={b} pValue={test.pValue} diff={test.diff} scale={scale} />
        ))}
      </div>
      <figcaption className={`${NOTE} mt-3`}>Teens with a major depressive episode in the past year. The bars are 95% confidence intervals.</figcaption>
    </figure>
  )
}

const CORE_SYMPTOMS = ['Depressed mood', 'Loss of interest or pleasure']
const OTHER_SYMPTOMS = ['Appetite or weight changes', 'Sleep problems', 'Restless or slowed down', 'Tired', 'Feeling worthless', 'Trouble concentrating', 'Thoughts of suicide']

/** The nine symptoms, of which at least five are needed. */
export function SymptomsFigure() {
  const chip = 'rounded-full px-3 py-1 text-sm font-medium'
  return (
    <div>
      <p className={NOTE}>At least one of these</p>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
        {CORE_SYMPTOMS.map((s) => <li key={s} className={`${chip} bg-data text-surface`}>{s}</li>)}
      </ul>
      <p className={`${NOTE} mt-4`}>At least five of all nine</p>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
        {OTHER_SYMPTOMS.map((s) => <li key={s} className={`${chip} bg-data/12 text-ink`}>{s}</li>)}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------------ the data */

/** Teens, young adults and, faint, the adults this site leaves out. */
const SHADES = ['bg-data', 'bg-data-soft', 'bg-data/15']

export function RespondentsFigure() {
  return (
    <figure className="m-0">
      <div className="flex h-12 gap-0.5 overflow-hidden rounded-xl" aria-hidden="true">
        {RESPONDENTS.map((r, i) => <div key={r.label} className={SHADES[i]} style={{ flexGrow: r.n, flexBasis: 0 }} />)}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-8 gap-y-2 p-0">
        {RESPONDENTS.map((r, i) => (
          <li key={r.label} className="flex items-baseline gap-2 text-sm text-ink-2">
            <span className={`size-3 shrink-0 translate-y-px rounded-full ${SHADES[i]}`} aria-hidden="true" />
            <span><strong className="tabular text-base font-bold text-ink">{formatCount(r.n)}</strong> {r.label}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

function HouseMark({ x, y, filled }: { x: number; y: number; filled: boolean }) {
  return <path transform={`translate(${x} ${y}) scale(0.84)`} d="M0 0 10.5 9.2a1.4 1.4 0 0 1-.9 2.5H8V21a2 2 0 0 1-2 2H2.5v-7h-5v7H-6a2 2 0 0 1-2-2v-9.3h-1.6a1.4 1.4 0 0 1-.9-2.5z" fill="var(--data)" fillOpacity={filled ? 1 : 0.2} />
}

/** 100 houses or people, twenty to a row. */
function Hundred({ of, filled }: { of: 'house' | 'person'; filled: number }) {
  const row = 34
  return (
    <svg viewBox={`0 0 492 ${4 * row + 28}`} className="block h-auto w-full" aria-hidden="true">
      {Array.from({ length: 100 }, (_, i) => {
        const column = i % 20
        const x = column * 24 + 12 + (column >= 10 ? 12 : 0)
        const y = Math.floor(i / 20) * row
        return of === 'house' ? <HouseMark key={i} x={x} y={y + 7} filled={i < filled} /> : <PersonMark key={i} x={x} y={y} scale={0.72} filled={i < filled} />
      })}
    </svg>
  )
}

/** The 2024 weighted response rates, as 100 houses and 100 people. */
export function ResponseFigure() {
  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      <figure className="m-0 flex flex-col">
        <Hundred of="house" filled={RESPONSE_RATES.screening} />
        <figcaption className="mt-3 text-base text-ink"><strong className="font-bold">{RESPONSE_RATES.screening}%</strong> of the households sampled in 2024 completed the screening.</figcaption>
      </figure>
      <figure className="m-0 flex flex-col justify-between">
        <Hundred of="person" filled={RESPONSE_RATES.interview} />
        <figcaption className="mt-3 text-base text-ink"><strong className="font-bold">{RESPONSE_RATES.interview}%</strong> of the people then selected completed the interview.</figcaption>
      </figure>
    </div>
  )
}

/* ------------------------------------------------------------------ weighting */

/** Five made-up respondents: what they said, and how many people each stands for. */
const WEIGHTED = [
  { yes: true, weight: 1 },
  { yes: false, weight: 4 },
  { yes: true, weight: 2 },
  { yes: false, weight: 5 },
  { yes: false, weight: 3 },
]

/** Why weights matter: the same five answers give 40% counted once each and 20% weighted. */
export function WeightingFigure() {
  const yes = WEIGHTED.filter((r) => r.yes)
  const people = WEIGHTED.reduce((sum, r) => sum + r.weight, 0)
  const yesPeople = yes.reduce((sum, r) => sum + r.weight, 0)
  const percent = (a: number, b: number) => `${Math.round((100 * a) / b)}%`
  const rowHeight = 27
  const bottom = 5 * rowHeight
  return (
    <figure className="m-0 grid items-center gap-x-10 gap-y-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <svg viewBox={`0 0 330 ${bottom + 26}`} className="block h-auto w-full" role="img" aria-label="Illustration: five respondents stand for 1, 4, 2, 5 and 3 people. The first and third said yes." fontFamily="Inter Variable, Inter, system-ui, sans-serif" fontSize={14}>
          {WEIGHTED.map((r, i) => {
            const x = 33 + i * 66
            return (
              <g key={i}>
                {Array.from({ length: r.weight }, (_, k) => <PersonMark key={k} x={x} y={bottom - (k + 1) * rowHeight + 1} scale={0.64} filled={r.yes} />)}
                <line x1={x - 22} x2={x + 22} y1={bottom + 2} y2={bottom + 2} stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={1.5} />
                <text x={x} y={bottom + 20} textAnchor="middle" fill="var(--ink)" fontWeight={r.yes ? 700 : 400}>{r.yes ? 'Yes' : 'No'}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption className="text-base text-ink">
        <p className="m-0"><strong className="font-bold">Unweighted: {percent(yes.length, WEIGHTED.length)}.</strong> {yes.length} of the {WEIGHTED.length} respondents said yes.</p>
        <p className="m-0 mt-2"><strong className="font-bold">Weighted: {percent(yesPeople, people)}.</strong> They stand for {yesPeople} of the {people} people the sample represents.</p>
        <p className={`${NOTE} mt-2`}>Made-up numbers.</p>
      </figcaption>
    </figure>
  )
}

/* ------------------------------------------------------------------ suppression, suicide answers, file sizes, validation */

function Few() {
  return <>{[0, 1, 2].map((i) => <PersonMark key={i} x={9 + i * 28} y={14} filled />)}</>
}

function Wide() {
  return (
    <>
      <line x1={1} x2={193} y1={52} y2={52} stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={1.5} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={1 + i * 24} x2={1 + i * 24} y1={52} y2={58} stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={1.5} />)}
      <line x1={13} x2={177} y1={34} y2={34} stroke="var(--data-soft)" strokeOpacity={0.55} strokeWidth={9} strokeLinecap="round" />
      <circle cx={65} cy={34} r={7.5} fill="var(--data)" stroke="var(--surface)" strokeWidth={2} />
    </>
  )
}

function AllAlike() {
  return <>{Array.from({ length: 16 }, (_, i) => <PersonMark key={i} x={7 + (i % 8) * 22} y={6 + Math.floor(i / 8) * 29} scale={0.66} filled={false} />)}</>
}

/** The three reasons a number is left out. */
export function SuppressionFigure() {
  const reasons = [
    { title: 'Too few people', text: 'Fewer than 50 people in the group answered.', drawing: <Few /> },
    { title: 'Too imprecise', text: 'The standard error is too large for the size of the estimate.', drawing: <Wide /> },
    { title: 'Exactly 0% or 100%', text: 'Everyone in the group gave the same answer.', drawing: <AllAlike /> },
  ]
  return (
    <ul className="m-0 grid list-none gap-x-10 gap-y-6 p-0 sm:grid-cols-3">
      {reasons.map((r) => (
        <li key={r.title}>
          <svg viewBox="0 0 220 66" className="block h-auto w-full max-w-[14rem]" aria-hidden="true">{r.drawing}</svg>
          <h3 className="m-0 mt-3 text-base font-bold text-ink">{r.title}</h3>
          <p className="m-0 mt-0.5 text-base text-ink-2">{r.text}</p>
        </li>
      ))}
    </ul>
  )
}

/** Which of the four answers to the teen suicide questions count as yes. */
export function SuicideAnswersFigure() {
  const chip = 'rounded-full px-3.5 py-1.5 text-base font-medium'
  return (
    <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="rounded-2xl bg-data/12 p-4">
        <p className="m-0 text-sm font-semibold text-ink-2">Counted as yes</p>
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0"><li className={`${chip} bg-data text-surface`}>Yes</li></ul>
      </div>
      <div className="rounded-2xl bg-surface p-4 ring-1 ring-line">
        <p className="m-0 text-sm font-semibold text-ink-2">Counted as no</p>
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
          {['No', 'I’m not sure', 'I don’t want to answer'].map((a) => <li key={a} className={`${chip} bg-page text-ink ring-1 ring-line`}>{a}</li>)}
        </ul>
      </div>
    </div>
  )
}

export function PublicFileFigure() {
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {FILES.map((f, i) => (
        <li key={f.label}>
          <div className={`h-6 rounded-lg ${i === 0 ? 'bg-data/25' : 'bg-data'}`} style={{ width: `${(100 * f.n) / FILES[0].n}%` }} aria-hidden="true" />
          <p className="m-0 mt-1 text-sm text-ink-2"><strong className="tabular text-base font-bold text-ink">{formatCount(f.n)}</strong> {f.label}</p>
        </li>
      ))}
    </ul>
  )
}

export function ValidationFigure() {
  return (
    <ul className="m-0 grid list-none gap-x-8 gap-y-5 p-0 sm:grid-cols-3">
      {CHECKED.map((c) => (
        <li key={c.label}>
          <svg viewBox="0 0 252 72" className="block h-auto w-full max-w-[16rem]" aria-hidden="true">
            {Array.from({ length: c.n }, (_, i) => <circle key={i} cx={6 + (i % 21) * 12} cy={12 + Math.floor(i / 21) * 16} r={4.5} fill="var(--data)" />)}
          </svg>
          <p className="m-0 mt-1 text-base text-ink"><strong className="font-bold">{c.n} of {c.n}</strong> {c.label} matched</p>
        </li>
      ))}
    </ul>
  )
}
