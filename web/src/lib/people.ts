/** How many of 100 figures to color in for a share: whole figures, never none for a share above zero or all for one below 100%. */
export function figuresOutOf100(p: number): number {
  const n = Math.round(p * 100)
  if (p > 0 && n === 0) return 1
  if (p < 1 && n === 100) return 99
  return n
}
