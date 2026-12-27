import type { ComponentProps } from 'react'

type Props = Omit<ComponentProps<'input'>, 'className'> & { type: 'checkbox' | 'radio'; checked: boolean; label: string }

/** One choice in the list beside the charts: a checkbox or radio button in a pill, marked when it is on. Taller below the lg breakpoint, for fingers. */
export function Choice({ label, ...input }: Props) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold leading-5 ring-1 lg:min-h-9 lg:rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${input.checked ? 'bg-surface-cool text-ink ring-ink-2' : 'bg-surface text-ink-2 ring-line hover:text-ink hover:ring-ink-2'}`}
    >
      <input {...input} className="m-0 size-4 shrink-0 cursor-pointer accent-ink outline-none" />
      {label}
    </label>
  )
}
