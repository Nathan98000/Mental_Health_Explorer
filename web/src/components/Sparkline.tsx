import { useId, useRef } from 'react'
import { formatShare } from '../lib/format'
import { describeSparkline, sparklineGeometry, type SparkPoint } from '../lib/sparkline'
import { SVG_FONT } from '../lib/theme'
import { useElementWidth } from '../lib/useElementWidth'

type Props = {
  points: SparkPoint[]
  /** Every year on the axis, so years that were not collected show as gaps. */
  years: readonly number[]
  /** What to write over the first and the latest value; the plain rounding rule by default. */
  ends?: [string, string]
}

const TILE_HEIGHT = 96

/** An overview tile's chart: as wide as its card, with the first and latest values and their years written on it. The fill fades out downward, because the scale does not start at zero. */
export function Sparkline({ points, years, ends }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const width = useElementWidth(box, 300)
  const fade = useId()
  const pad = { x: 22, top: 24, bottom: 30 }
  const { segments, dots } = sparklineGeometry(points, years, width, TILE_HEIGHT, pad)
  const baseline = TILE_HEIGHT - 18
  const first = dots[0]
  const last = dots[dots.length - 1]
  const labeled = first && last ? (first === last ? [{ ...last, text: ends?.[1] ?? formatShare(last.p) }] : [{ ...first, text: ends?.[0] ?? formatShare(first.p) }, { ...last, text: ends?.[1] ?? formatShare(last.p) }]) : []
  return (
    // Zero width plus a 100% minimum: the chart fills its card without its own drawn width holding the card open when the window narrows.
    <div ref={box} className="w-0 min-w-full overflow-hidden">
      <svg width={width} height={TILE_HEIGHT} viewBox={`0 0 ${width} ${TILE_HEIGHT}`} role="img" aria-label={describeSparkline(points, years)} className="block" fontFamily={SVG_FONT} fontSize={13}>
        <defs>
          <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1={0} y1={pad.top} x2={0} y2={baseline}>
            <stop offset="0" stopColor="var(--data)" stopOpacity={0.18} />
            <stop offset="1" stopColor="var(--data)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {segments.map((d, i) => {
          const xs = d.split(' ').map((pair) => pair.split(',')[0])
          return <polygon key={i} points={`${xs[0]},${baseline} ${d} ${xs[xs.length - 1]},${baseline}`} fill={`url(#${fade})`} />
        })}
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
