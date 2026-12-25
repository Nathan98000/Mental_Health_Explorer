import { useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { cohortFromLocation, DEFAULT_COHORT, DEFAULT_INDICATOR, explorePath, indicatorFromLocation, trendsPath } from '../lib/routes'
import { SITE_NAME } from '../lib/site'
import type { Cohort } from '../lib/data'

/** The main links carry the cohort and, on Explore and Trends, the measure the visitor is looking at, so switching pages keeps them. */
function nav(cohort: Cohort, indicator: string) {
  return [
    { to: cohort === DEFAULT_COHORT ? '/' : `/?cohort=${cohort}`, label: 'Overview', match: (path: string) => path === '/' },
    { to: explorePath(cohort, indicator), label: 'Explore', match: (path: string) => path.startsWith('/explore') },
    { to: trendsPath(cohort, indicator), label: 'Trends', match: (path: string) => path.startsWith('/trends') },
    { to: '/methods', label: 'Methods', match: (path: string) => path.startsWith('/methods') },
  ]
}

export function Header() {
  const { pathname, search } = useLocation()
  const cohort = cohortFromLocation(pathname, search)
  // A measure is carried only with the cohort it belongs to (an unknown one is normalized by the page it lands on).
  const NAV = nav(cohort ?? DEFAULT_COHORT, (cohort && indicatorFromLocation(pathname)) || DEFAULT_INDICATOR)
  // The menu remembers the path it was opened on, so it closes itself after navigation.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const open = openedOn === pathname
  const navId = useId()
  return (
    <header className="mx-auto w-full max-w-6xl px-4 py-5 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 text-ink no-underline sm:gap-3">
          <svg className="shrink-0" width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="18" fill="var(--primary)" />
            <path d="M18 43a14 14 0 0 1 28 0z" fill="var(--sun)" />
            <path d="M32 15v6M19 21l4 4M45 21l-4 4" stroke="var(--sun)" strokeWidth="4" strokeLinecap="round" />
            <path d="M12 43h40" stroke="var(--page)" strokeWidth="4" strokeLinecap="round" />
          </svg>
          {/* Smaller where there is less room, so the name stays on one line beside the menu. */}
          <span className="font-display text-[clamp(0.9rem,4.1vw,1.125rem)] leading-tight font-extrabold tracking-tight sm:text-[0.95rem] md:text-lg lg:text-xl">{SITE_NAME}</span>
        </Link>
        <button
          type="button"
          className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink sm:hidden"
          aria-expanded={open}
          aria-controls={navId}
          onClick={() => setOpenedOn(open ? null : pathname)}
        >
          Menu
        </button>
      </div>
      <nav id={navId} aria-label="Main" className={`${open ? 'block' : 'hidden'} mt-4 sm:mt-0 sm:block`}>
        <ul className="m-0 flex list-none flex-col gap-1 p-0 sm:flex-row sm:gap-0 md:gap-2">
          {NAV.map((item) => {
            const current = item.match(pathname)
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={current ? 'page' : undefined}
                  className={`block rounded-full px-4 py-2 text-sm sm:px-3 md:px-4 font-semibold no-underline ${current ? 'bg-primary text-on-primary' : 'text-ink-2 hover:bg-surface-tint hover:text-ink'}`}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}
