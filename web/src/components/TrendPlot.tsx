import type { Ref } from 'react'
import { groupColors, SVG_FONT, type ChartTheme } from '../lib/theme'
import { NAME_LINE, type TrendLayout, type TrendPoint } from '../lib/trendLayout'

type Props = {
  layout: TrendLayout
  /** The chart's accessible name. */
  label: string
  theme: ChartTheme
  /** The point under the pointer, drawn larger; the other groups step back. */
  active?: TrendPoint | null
  /** The year chosen under the chart: a rule through its dots, which are drawn larger. The page writes the years itself then, as the controls. */
  picked?: number
  ref?: Ref<SVGSVGElement>
}

/** Text over lines keeps a rim in the surface color, so it stays readable. */
const RIM = { paintOrder: 'stroke', strokeWidth: 4, strokeLinejoin: 'round' } as const

/**
 * The drawing itself: every estimate as a dot, joined by a line in the group's color. Used on the page and, at a fixed size,
 * for the downloaded image, so colors are values and not CSS variables.
 */
export function TrendPlot({ layout, label, theme, active, picked, ref }: Props) {
  const { width, height, left, right, top, bottom, groups, ticks, axis, years, changes, changeLabelY, dot } = layout
  const colors = groupColors(theme, groups.length)
  const faded = (series: string) => (active && active.row.series !== series ? 0.2 : 1)
  const empty = groups.every((g) => !g.points.length)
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
      fontFamily={SVG_FONT}
      fontSize={13}
    >
      {ticks.map((t) => (
        <g key={t.label}>
          <line x1={left} x2={right} y1={t.y} y2={t.y} stroke={theme.line} />
          <text x={left - 8} y={t.y} dy="0.35em" textAnchor="end" fill={theme.muted}>{t.label}</text>
        </g>
      ))}
      {years.map(({ year, x }) => {
        if (picked === undefined) return <text key={year} x={x} y={bottom + 20} textAnchor="middle" fill={theme.ink2}>{year}</text>
        return year === picked ? <line key={year} data-picked={year} x1={x} x2={x} y1={top} y2={bottom + 8} stroke={theme.muted} /> : null
      })}
      {changes.map((x) => (
        <g key={x}>
          <line data-survey-change="" x1={x} x2={x} y1={changeLabelY + 6} y2={bottom} stroke={theme.muted} strokeDasharray="4 3" />
          <text x={x} y={changeLabelY} fontSize={12} textAnchor="middle" fill={theme.ink2}>Survey change</text>
        </g>
      ))}
      {groups.map((g, i) => (
        <g key={g.series} data-group={g.series} className="transition-opacity" opacity={faded(g.series)}>
          <path data-line="" d={g.path} fill="none" stroke={colors[i].mark} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          <g fill={colors[i].mark} stroke={theme.surface} strokeWidth={2}>
            {g.points.map((p) => (
              <circle key={p.row.year} data-year={p.row.year} cx={p.x} cy={p.y} r={p === active || p.row.year === picked ? dot + 2 : dot} />
            ))}
          </g>
          <g fill={colors[i].text} stroke={theme.surface} fontSize={15} fontWeight={700} style={RIM}>
            {g.values.map((v) => <text key={v.x} data-value="" x={v.x} y={v.y} dy="0.35em" textAnchor="middle">{v.value}</text>)}
            {g.start ? <text data-value="" x={g.start.x} y={g.start.y} dy="0.35em" textAnchor="end">{g.start.value}</text> : null}
            {g.end?.value ? <text data-value="" x={g.end.x} y={g.end.y} dy="0.35em">{g.end.value}</text> : null}
          </g>
          {g.end?.name.map((line, n) => (
            <text key={line} data-name="" x={g.end?.nameX} y={(g.end?.y ?? 0) + n * NAME_LINE} dy="0.35em" fontWeight={500} fill={theme.ink}>{line}</text>
          ))}
        </g>
      ))}
      {empty ? <text x={(left + right) / 2} y={(top + bottom) / 2} textAnchor="middle" fill={theme.ink2} stroke={theme.surface} style={RIM}>Not shown</text> : null}
    </svg>
  )
}
