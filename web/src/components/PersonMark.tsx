type Props = {
  /** The middle of the figure's top edge. */
  x: number
  y: number
  /** 1 is 16 wide and 38 high. */
  scale?: number
  filled: boolean
}

/** The site's little person, solid or faint: the picture of 100 people is made of these, and so are the figures on Methods. */
export function PersonMark({ x, y, scale = 1, filled }: Props) {
  return (
    <g transform={`translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}`} fill="var(--data)" fillOpacity={filled ? 1 : 0.2} data-filled={filled ? 'true' : undefined}>
      <circle cx={0} cy={5.5} r={5.5} />
      <path d="M-8 21a8 8 0 0 1 16 0v14a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3z" />
    </g>
  )
}
