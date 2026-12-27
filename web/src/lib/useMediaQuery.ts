import { useEffect, useState } from 'react'

/** Room for a page's controls to stand open: wider than a phone, and taller than one on its side. */
export const ROOMY = '(min-width: 640px) and (min-height: 480px)'

/** A mouse or trackpad does the pointing, so there is a pointer to rest on something. A finger has only the tap. */
export const MOUSE = '(pointer: fine)'

/** Whether a media query matches; true where matchMedia is unavailable (tests), so the full layout renders. */
export function useMediaQuery(query: string): boolean {
  const read = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : true)
  const [matches, setMatches] = useState(read)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return matches
}
