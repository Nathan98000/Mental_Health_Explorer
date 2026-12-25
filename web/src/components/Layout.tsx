import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { showsCrisisNote, showsSource } from '../lib/cards'
import { EARLY_PREVIEW } from '../lib/site'
import { Footer } from './Footer'
import { Header } from './Header'

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      {EARLY_PREVIEW ? (
        <p role="note" className="m-0 bg-surface-cool px-4 py-2 text-center text-sm text-ink">
          Early preview. This site is still being built; a final review happens before launch.
        </p>
      ) : null}
      <Header />
      {/* A full screen high while anything loads, so the footer does not jump; then only as high as the page. */}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 has-data-variant:min-h-screen sm:px-6">
        {children}
      </main>
      <Footer crisisNote={!showsCrisisNote(pathname)} source={showsSource(pathname)} />
    </div>
  )
}
