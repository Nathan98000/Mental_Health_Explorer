import { CrisisNote } from './CrisisNote'

type Props = {
  /** Left out on pages that already show the 988 note above their chart. */
  crisisNote?: boolean
  /** The data line and the link to the code; left out on Explore, Trends and Methods. */
  source?: boolean
}

/** Site footer. With nothing to show there is no footer, only the space a page leaves for one. */
export function Footer({ crisisNote = true, source = true }: Props) {
  if (!crisisNote && !source) return <div className="mt-20" />
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-2 sm:px-6">
        {crisisNote ? <CrisisNote inFooter /> : null}
        {source ? (
          <>
            <p className="m-0">
              Data: Substance Abuse and Mental Health Services Administration (SAMHSA), National Survey on Drug Use and
              Health, 2021–2024 public use file.
            </p>
            <p className="m-0">
              <a className="text-primary-ink underline" href="https://github.com/Nathan98000/Mental_Health_Explorer">Source code on GitHub</a>
            </p>
          </>
        ) : null}
      </div>
    </footer>
  )
}
