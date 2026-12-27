import type { ReactNode } from 'react'

type Props = {
  /** What opening it lets the visitor do, e.g. "Change measure or age group". */
  title: string
  /** The current choice, e.g. "Teens · Substance use". */
  summary: string
  testId: string
  className?: string
  children: ReactNode
}

/** Controls folded into a box that names the current choice, for phones. */
export function PhoneDisclosure({ title, summary, testId, className = '', children }: Props) {
  return (
    <details className={`group rounded-3xl bg-surface ring-1 ring-line ${className}`}>
      <summary data-testid={testId} className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-semibold text-primary-ink">{title}</span>
          <span className="block text-sm text-ink-2">{summary}</span>
        </span>
        <svg className="shrink-0 text-primary-ink transition group-open:rotate-180" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  )
}
