import type { Ref } from 'react'
import type { ChartTheme } from '../lib/theme'
import { BAR_WIDTH, DOT_RADIUS, TITLE_LINE, type TrendLayout, type TrendPoint } from '../lib/trendLayout'

type Props = {
  layout: TrendLayout
  /** The chart's accessible name. */
  label: string
  theme: ChartTheme
  /** The point under the pointer, drawn larger. */
  active?: TrendPoint | null
  ref?: Ref<SVGSVGElement>
}

/** Text over lines and bars keeps a rim in the surface color, so it stays readable. */
const RIM = { paintOrder: 'stroke', strokeWidth: 4, strokeLinejoin: 'round' } as const

/**
 * The drawing itself: every estimate as a dot with its value, on a rounded bar for its 95% interval, joined by a line. Used
 * on the page and, at a fixed size, for the downloaded image, so colors are values and not CSS variables.
 */
export function TrendPlot({ layout, label, theme, active, ref }: Props) {
  const { width, height, panels, ticks, axis, years, changes, changeLabelY } = layout
  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      data-axis={`${axis.min}-${axis.max}`}
      className="block"
      fontFamily="Inter Variable, Inter, system-ui, sans-serif"
      fontSize={13}
    >
      {panels.map((panel, i) => (
        <g key={panel.series} data-panel={panel.series}>
          {panel.title.map((text, n) => (
            <text key={text} data-panel-title="" x={panel.left} y={panel.titleY + n * TITLE_LINE} fontSize={14} fontWeight={600} fill={theme.ink}>{text}</text>
          ))}
          {ticks.map((t) => (
            <g key={t.label}>
              <line x1={panel.left} x2={panel.right} y1={panel.bottom - t.up} y2={panel.bottom - t.up} stroke={theme.grid} />
              {panel.showsScale ? <text x={panel.left - 8} y={panel.bottom - t.up} dy="0.35em" textAnchor="end" fill={theme.muted}>{t.label}</text> : null}
            </g>
          ))}
          {changes.map((across) => (
            <g key={across}>
              <line data-survey-change="" x1={panel.left + across} x2={panel.left + across} y1={panel.top - 8} y2={panel.bottom} stroke={theme.muted} strokeDasharray="4 3" />
              {i === 0 ? <text x={panel.left + across} y={changeLabelY} fontSize={12} textAnchor="middle" fill={theme.ink2}>Survey change</text> : null}
            </g>
          ))}
          {panel.ghosts.map((d) => (
            <path key={d} data-ghost="" d={d} fill="none" stroke={theme.muted} strokeOpacity={0.35} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          <g fill={theme.data} fillOpacity={0.28}>
            {panel.points.map((p) => (
              <rect key={p.row.year} data-interval="" x={p.x - BAR_WIDTH / 2} y={p.top} width={BAR_WIDTH} height={Math.max(p.bottom - p.top, 1)} rx={Math.min(5, (p.bottom - p.top) / 2)} />
            ))}
          </g>
          <path data-line="" d={panel.path} fill="none" stroke={theme.data} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          <g fill={theme.data} stroke={theme.surface} strokeWidth={1.5}>
            {panel.points.map((p) => (
              <circle key={p.row.year} cx={p.x} cy={p.y} r={p === active ? DOT_RADIUS + 1.5 : DOT_RADIUS} />
            ))}
          </g>
          <g fill={theme.data} stroke={theme.surface} fontSize={14} fontWeight={700} textAnchor="middle" style={RIM}>
            {panel.points.map((p) => (
              <text key={p.row.year} data-value={p.row.year} x={p.x} y={p.labelY}>{p.value}</text>
            ))}
          </g>
          {panel.points.length ? null : (
            <text x={(panel.left + panel.right) / 2} y={(panel.top + panel.bottom) / 2} textAnchor="middle" fill={theme.ink2} stroke={theme.surface} style={RIM}>Not shown</text>
          )}
          {years.map(({ year, across }) => (
            <text key={year} x={panel.left + across} y={panel.bottom + 18} textAnchor="middle" fill={theme.ink2}>{year}</text>
          ))}
        </g>
      ))}
    </svg>
  )
}
