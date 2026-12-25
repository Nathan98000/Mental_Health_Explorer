import { useRef, type Ref } from 'react'
import { formatShare } from '../lib/format'
import { describeSparkline, sparklineGeometry, type SparkPoint } from '../lib/sparkline'
import { useElementWidth } from '../lib/useElementWidth'

type Props = {
  points: SparkPoint[]
  /** Every year on the axis, so years that were not collected show as gaps. */
  years: readonly number[]
  /** Accessible description; defaults to the values by year. */
  label?: string
  width?: number
  height?: number
}

type TileProps = Pick<Props, 'points' | 'years'> & {
  /** What to write over the first and the latest value; the plain rounding rule by default. */
  ends?: [string, string]
}

const TILE_HEIGHT = 96

/** An overview tile's chart: as wide as its card, from zero, lightly filled, with the first and latest values and their years written on it. */
export function Sparkline({ points, years, ends }: TileProps) {
  const box = useRef<HTMLDivElement>(null)
  const width = useElementWidth(box, 300)
  const pad = { x: 22, top: 22, bottom: 20 }
  const { segments, dots } = sparklineGeometry(points, years, width, TILE_HEIGHT, pad)
  const baseline = TILE_HEIGHT - pad.bottom
  const first = dots[0]
  const last = dots[dots.length - 1]
  const labeled = first && last ? (first === last ? [{ ...last, text: ends?.[1] ?? formatShare(last.p) }] : [{ ...first, text: ends?.[0] ?? formatShare(first.p) }, { ...last, text: ends?.[1] ?? formatShare(last.p) }]) : []
  return (
    // Zero width plus a 100% minimum: the chart fills its card without its own drawn width holding the card open when the window narrows.
    <div ref={box} className="w-0 min-w-full overflow-hidden">
      <svg width={width} height={TILE_HEIGHT} viewBox={`0 0 ${width} ${TILE_HEIGHT}`} role="img" aria-label={describeSparkline(points, years)} className="block" fontFamily="Inter Variable, Inter, system-ui, sans-serif" fontSize={13}>
        {segments.map((d, i) => {
          const xs = d.split(' ').map((pair) => pair.split(',')[0])
          return <polygon key={i} points={`${xs[0]},${baseline} ${d} ${xs[xs.length - 1]},${baseline}`} fill="var(--data)" fillOpacity={0.1} />
        })}
        <line x1={0} y1={baseline} x2={width} y2={baseline} stroke="var(--line)" strokeWidth="1" />
        {segments.map((d, i) => (
          <polyline key={i} points={d} fill="none" stroke="var(--data)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {dots.map((d) => {
          const end = d === first || d === last
          return <circle key={d.year} cx={d.cx} cy={d.cy} r={end ? 4.5 : 3} fill="var(--data)" stroke="var(--surface)" strokeWidth={end ? 1.5 : 0} />
        })}
        {labeled.map((d) => (
          <g key={d.year} textAnchor="middle">
            <text x={d.cx} y={d.cy - 10} fill="var(--ink)" fontWeight={600}>{d.text}</text>
            <text x={d.cx} y={TILE_HEIGHT - 4} fill="var(--muted)">{d.year}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

type LabeledProps = Props & {
  /** The year being looked at: its dot is drawn larger. */
  highlightYear?: number
  /** Years pooled into the estimate being looked at: shaded behind the line when they are fewer than the years with a value. */
  shadeYears?: readonly number[]
  ref?: Ref<SVGSVGElement>
}

/** The explorer's "Over time" chart and its image download: a value over every point and every year under the axis. */
export function LabeledSparkline({ points, years, label, highlightYear, shadeYears = [], width = 320, height = 120, ref }: LabeledProps) {
  const pad = { x: 28, top: 26, bottom: 28 }
  const { segments, dots, x } = sparklineGeometry(points, years, width, height, pad)
  const baseline = height - pad.bottom
  const pooled = shadeYears.filter((y) => years.includes(y))
  const shaded = pooled.length < points.filter((d) => d.p !== null).length ? pooled : []
  const half = (width - 2 * pad.x) / Math.max(1, years.length - 1) / 2
  const left = shaded.length ? Math.max(0, x(Math.min(...shaded)) - half) : 0
  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label ?? describeSparkline(points, years)}
      className="h-auto w-full max-w-80"
      fontFamily="Inter Variable, Inter, system-ui, sans-serif"
      fontSize={13}
    >
      {shaded.length ? <rect data-shaded-years={shaded.join(' ')} x={left} y={4} width={Math.min(width, x(Math.max(...shaded)) + half) - left} height={height - 8} rx={8} fill="var(--surface-cool)" /> : null}
      <line x1={pad.x / 2} y1={baseline} x2={width - pad.x / 2} y2={baseline} stroke="var(--line)" strokeWidth="1" />
      {years.map((y) => (
        <text key={y} x={x(y)} y={baseline + 19} textAnchor="middle" fill="var(--muted)" fontWeight={y === highlightYear ? 700 : 400}>
          {y}
        </text>
      ))}
      {segments.map((d, i) => (
        <polyline key={i} points={d} fill="none" stroke="var(--data)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {dots.map((d) => (
        <g key={d.year}>
          <circle cx={d.cx} cy={d.cy} r={d.year === highlightYear ? 6 : 4} fill="var(--data)" stroke="var(--surface)" strokeWidth="2" data-highlighted={d.year === highlightYear ? 'true' : undefined} />
          <text x={d.cx} y={d.cy - 11} textAnchor="middle" fill="var(--ink)" fontWeight={600}>
            {formatShare(d.p)}
          </text>
        </g>
      ))}
    </svg>
  )
}
