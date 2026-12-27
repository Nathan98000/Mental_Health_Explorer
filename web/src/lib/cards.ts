/** Class names shared by the cards and buttons. */

/** An overview tile: the whole card is the link's target, with a hover and focus-visible ring. Its four rows (name, number, population, chart) line up with the cards beside it. */
export const LINK_CARD = 'group relative row-span-4 mb-4 grid grid-rows-subgrid rounded-3xl bg-surface p-5 ring-1 ring-line transition hover:ring-2 hover:ring-primary has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-primary'
/** The link itself stretches over the card through its ::after pseudo-element. */
export const LINK_STRETCH = 'text-ink no-underline after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary-ink'

/** The card a page's main chart stands on. */
export const RAISED_CARD = 'rounded-2xl bg-surface shadow-[0_2px_0_var(--line),0_12px_32px_-18px_rgba(30,34,64,0.35)] ring-1 ring-line'

/** The small rounded button under a chart. Taller below the lg breakpoint, for fingers. */
export const SMALL_BUTTON = 'rounded-full border border-line bg-surface px-3 py-1 max-lg:min-h-11 max-lg:px-4 text-sm font-medium text-ink-2 hover:bg-surface-tint hover:text-ink'
