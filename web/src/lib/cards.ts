/** Class names for the overview's link cards (the headline tiles). */

/** The whole card is the link's target, with a hover and focus-visible ring. Its four rows (name, number, population, chart) line up with the cards beside it. */
export const LINK_CARD = 'group relative row-span-4 mb-4 grid grid-rows-subgrid rounded-3xl bg-surface p-5 ring-1 ring-line transition hover:ring-2 hover:ring-primary has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-primary'
/** The link itself stretches over the card through its ::after pseudo-element. */
export const LINK_STRETCH = 'text-ink no-underline after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary-ink'

/** Pages about a suicide measure show the 988 note themselves (see CrisisNote), so the footer leaves it out there. */
export function showsCrisisNote(pathname: string): boolean {
  return /^\/(?:explore|trends)\/[^/]+\/suicide_/.test(pathname)
}

/** Whether the footer names the data source and links to the code: not on Explore, Trends or Methods. */
export function showsSource(pathname: string): boolean {
  return !/^\/(?:explore|trends|methods)(?:\/|$)/.test(pathname)
}

/** The small rounded button under a chart. */
export const SMALL_BUTTON = 'rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-ink-2 hover:bg-surface-tint hover:text-ink'
