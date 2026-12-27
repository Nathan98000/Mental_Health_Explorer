import { useId, useState, type CSSProperties } from 'react'
import { suppressedTakeaway } from '../lib/takeaways'

/** Space kept between the note and the edge of the screen, in px. */
const EDGE = 8

/**
 * A suppressed estimate: "Not shown", which gives the reason on hover, keyboard focus, or a click or tap; Escape closes it.
 * One in the right half of the screen anchors its note at its right edge, and the note never runs off screen.
 * On phones it can be tapped 10 px above and below the words, which makes it 44 px high.
 */
export function SuppressedValue({ reason }: { reason: string | null }) {
  const id = useId()
  // `open` is toggled by a click or tap; `dismissed` hides the note after Escape until the pointer or focus leaves.
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [place, setPlace] = useState<{ right: boolean; style?: CSSProperties }>({ right: false })
  const measure = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    const right = rect.left > window.innerWidth / 2
    const space = right ? rect.right - EDGE : window.innerWidth - rect.left - EDGE
    setPlace({ right, style: { maxWidth: `min(16rem, calc(100vw - 2rem), ${Math.max(0, Math.floor(space))}px)` } })
  }
  const shown = dismissed ? 'hidden' : open ? 'block' : 'hidden peer-hover:block peer-focus-visible:block'
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-expanded={open && !dismissed}
        aria-describedby={id}
        data-suppressed="true"
        className="peer relative inline-flex min-h-6 min-w-6 cursor-help items-center whitespace-nowrap rounded font-normal text-ink-2 underline decoration-dotted underline-offset-4 max-sm:before:absolute max-sm:before:-inset-x-3 max-sm:before:-inset-y-2.5 max-sm:before:content-['']"
        onClick={(e) => {
          measure(e.currentTarget)
          setOpen((v) => !v)
          setDismissed(false)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          setOpen(false)
          setDismissed(true)
        }}
        onFocus={(e) => measure(e.currentTarget)}
        onPointerEnter={(e) => measure(e.currentTarget)}
        onBlur={() => {
          setOpen(false)
          setDismissed(false)
        }}
        onPointerLeave={() => setDismissed(false)}
      >
        Not shown
      </button>
      <span
        id={id}
        role="tooltip"
        style={place.style}
        className={`absolute ${place.right ? 'right-0' : 'left-0'} top-full z-10 mt-1 w-max max-w-[min(16rem,calc(100vw-2rem))] rounded-xl bg-ink px-3 py-2 text-left font-sans text-sm font-normal normal-case leading-snug tracking-normal text-page ${shown}`}
      >
        {suppressedTakeaway(reason)}
      </span>
    </span>
  )
}
