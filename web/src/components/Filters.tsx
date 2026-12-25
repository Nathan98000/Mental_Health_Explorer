import type { ReactNode } from 'react'
import { useMediaQuery } from '../lib/useMediaQuery'

type Props = {
  /** What is currently shown, for the collapsed summary on phones, e.g. "Teens · Substance use". */
  summary: string
  /** What the collapsed box offers on phones, e.g. "Change measure or age group". */
  label: string
  /** Names what is on the page: the collapsed box closes again when it changes. */
  resetKey?: string
  /** Extra grid classes for the form, e.g. one row of columns on wide screens. */
  className?: string
  children: ReactNode
}

/** The page's controls: a card from the sm breakpoint up, a collapsed <details> naming the current choice on phones. */
export function Filters({ summary, label, resetKey, className = '', children }: Props) {
  const wide = useMediaQuery('(min-width: 640px)')
  const form = (
    <form className={`grid gap-4 ${className}`} onSubmit={(e) => e.preventDefault()} aria-label="Choose what to show">
      {children}
    </form>
  )
  if (wide) return <div className="mt-6 rounded-3xl bg-surface p-5 ring-1 ring-line">{form}</div>
  return (
    <details key={resetKey} className="group mt-5 rounded-3xl bg-surface ring-1 ring-line">
      <summary data-testid="filters-summary" className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-semibold text-primary-ink">{label}</span>
          <span className="block text-sm text-ink-2">{summary}</span>
        </span>
        <svg className="shrink-0 text-primary-ink transition group-open:rotate-180" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-5 pb-5">{form}</div>
    </details>
  )
}
