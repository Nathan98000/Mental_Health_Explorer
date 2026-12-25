/**
 * The pictures on Methods. Text that has to be read is HTML beside or under the drawing, so it keeps its size on phones;
 * the drawings are decoration for screen readers wherever the text next to them says the same.
 */
import type { ReactNode } from 'react'
import { seriesByYear, type EstimateShard, type YearPoint } from '../lib/data'
import { formatCount, formatShare } from '../lib/format'
import { CHECKED, FILES, RESPONDENTS, RESPONSE_RATES } from '../lib/methods'
import { SVG_FONT } from '../lib/theme'
import { PersonMark } from './PersonMark'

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
    <svg viewBox="0 0 272 100" className="block h-auto w-full max-w-[17rem]" aria-hidden="true" fontFamily={SVG_FONT}>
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
