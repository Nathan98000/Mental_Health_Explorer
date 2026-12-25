import type { Ref } from 'react'
import { formatShare } from '../lib/format'
import { figuresOutOf100 } from '../lib/people'

const COLUMNS = 20
const ROWS = 5
const CELL = { width: 24, height: 46 }
/** A gap after the tenth column, so the figures can be counted by tens. */
const AISLE = 12
const FIGURE_HEIGHT = 38
const WIDTH = COLUMNS * CELL.width + AISLE
const HEIGHT = (ROWS - 1) * CELL.height + FIGURE_HEIGHT
/** The number above the figures in the image download, where the card's own number is missing. */
const NUMBER_HEIGHT = 72
/** Space around the image download's figures, which lines them up with the text of its frame. */
const MARGIN = { side: 4, bottom: 10 }

type Props = {
  /** The share to draw, 0–1. */
  p: number
  /** Who the 100 figures stand for, e.g. "teens ages 12–17". */
  population: string
  /** Write the percentage above the figures, for the image download. */
  withNumber?: boolean
  ref?: Ref<SVGSVGElement>
}

/** 100 figures in five rows of twenty, with the share colored in from the top left. */
export function PeopleChart({ p, population, withNumber = false, ref }: Props) {
  const filled = figuresOutOf100(p)
  const top = withNumber ? NUMBER_HEIGHT : 0
  const side = withNumber ? MARGIN.side : 0
  const width = WIDTH + 2 * side
  const height = top + HEIGHT + (withNumber ? MARGIN.bottom : 0)
  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`${-side} 0 ${width} ${height}`}
      role="img"
      aria-label={`Picture of 100 ${population}, with ${filled} colored in.`}
      className="block h-auto w-full"
      fontFamily="Inter Variable, Inter, system-ui, sans-serif"
    >
      {withNumber ? (
        <text x={4} y={50} fill="var(--data)" fontSize={56} fontWeight={800}>
          {formatShare(p)}
        </text>
      ) : null}
      {Array.from({ length: COLUMNS * ROWS }, (_, i) => {
        const column = i % COLUMNS
        const x = column * CELL.width + CELL.width / 2 + (column >= COLUMNS / 2 ? AISLE : 0)
        const y = top + Math.floor(i / COLUMNS) * CELL.height
        const on = i < filled
        return (
          <g key={i} transform={`translate(${x} ${y})`} fill="var(--data)" fillOpacity={on ? 1 : 0.2} data-filled={on ? 'true' : undefined}>
            <circle cx={0} cy={5.5} r={5.5} />
            <path d="M-8 21a8 8 0 0 1 16 0v14a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3z" />
          </g>
        )
      })}
    </svg>
  )
}
