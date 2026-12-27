import type { ReactNode } from 'react'
import { ROOMY, useMediaQuery } from '../lib/useMediaQuery'
import { PhoneDisclosure } from './PhoneDisclosure'

type Props = {
  /** What is currently shown, for the collapsed summary on phones, e.g. "Teens · Substance use". */
  summary: string
  /** Names what is on the page: the collapsed box closes again when it changes. */
  resetKey: string
  children: ReactNode
}

/** The page's controls: a card where there is room for one, a collapsed <details> naming the current choice on phones, held either way. */
export function Filters({ summary, resetKey, children }: Props) {
  const roomy = useMediaQuery(ROOMY)
  const form = (
    <form className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-x-6" onSubmit={(e) => e.preventDefault()} aria-label="Choose what to show">
      {children}
    </form>
  )
  if (roomy) return <div className="mt-6 rounded-3xl bg-surface p-5 ring-1 ring-line">{form}</div>
  return (
    <PhoneDisclosure key={resetKey} title="Change measure or age group" summary={summary} testId="filters-summary" className="mt-5">
      {form}
    </PhoneDisclosure>
  )
}
