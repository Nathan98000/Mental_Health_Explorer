import { CrisisNote } from './CrisisNote'

/** Site footer: the 988 note, at the bottom of every page. */
export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <CrisisNote />
      </div>
    </footer>
  )
}
