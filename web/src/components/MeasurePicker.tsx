import { useId, useState } from 'react'
import { Link } from 'react-router'
import { indicatorsByTopic, shortLabel, type Catalog, type Indicator } from '../lib/catalog'
import type { Cohort } from '../lib/data'

type Props = {
  catalog: Catalog
  cohort: Cohort
  /** The measure on the page. */
  indicator: Indicator
  hrefFor: (indicator: string) => string
  /** Whether the page can show a measure; the others are left out. Every measure by default. */
  shows?: (indicator: Indicator) => boolean
}

/**
 * The measure chooser on Explore and Trends, in two short steps instead of one long list: a row of topics, then links to that
 * topic's measures. Choosing a topic only opens its list; the page changes when a measure is chosen.
 */
export function MeasurePicker({ catalog, cohort, indicator, hrefFor, shows = () => true }: Props) {
  const ids = { topic: useId(), measure: useId() }
  const topics = indicatorsByTopic(catalog, cohort)
    .map((t) => ({ ...t, indicators: t.indicators.filter(shows) }))
    .filter((t) => t.indicators.length > 0)
  // The opened topic is remembered for the measure it was opened from, so the list follows the page after navigation.
  const here = `${cohort}/${indicator.id}`
  const [opened, setOpened] = useState<{ from: string; topic: string } | null>(null)
  const topicId = opened?.from === here ? opened.topic : indicator.topic
  const open = topics.find((t) => t.topic.id === topicId) ?? topics[0]
  return (
    <>
      <div className="min-w-0">
        <span id={ids.topic} className="block text-sm font-semibold text-ink-2">Topic</span>
        <div role="group" aria-labelledby={ids.topic} className="mt-0.5 flex flex-wrap gap-x-4">
          {topics.map(({ topic }) => {
            const current = topic === open.topic
            return (
              <button
                key={topic.id}
                type="button"
                aria-pressed={current}
                onClick={() => setOpened({ from: here, topic: topic.id })}
                className={`cursor-pointer border-b-[3px] px-0 py-1.5 text-sm font-semibold ${current ? 'border-primary text-ink' : 'border-transparent text-ink-2 hover:border-line hover:text-ink'}`}
              >
                {topic.label}
              </button>
            )
          })}
        </div>
      </div>
      <div className="min-w-0 lg:col-span-full">
        <span id={ids.measure} className="mb-1.5 block text-sm font-semibold text-ink-2">Measure</span>
        <ul aria-labelledby={ids.measure} className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {open.indicators.map((i) => {
            const current = i.id === indicator.id
            return (
              <li key={i.id} className="flex">
                <Link
                  to={hrefFor(i.id)}
                  aria-current={current ? 'page' : undefined}
                  className={`flex w-full items-center rounded-xl px-3 py-2 text-sm leading-5 no-underline ring-1 ${current ? 'bg-primary font-semibold text-on-primary ring-primary' : 'bg-surface text-ink ring-line hover:ring-2 hover:ring-primary'}`}
                >
                  {shortLabel(i)}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
