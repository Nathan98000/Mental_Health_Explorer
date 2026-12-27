import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { SURVEY_YEARS } from '../lib/catalog'
import type { TrendRow } from '../lib/trends'
import { TrendChart } from './TrendChart'

function rowsOf(name: string, values: (number | null)[]): TrendRow[] {
  return SURVEY_YEARS.map((year, i) => ({ year, series: name, p: values[i], suppressed: values[i] === null }))
}

const all = rowsOf('All teens', [0.205, 0.19, null, 0.148])
const bySex = [...rowsOf('Male', [0.12, 0.11, 0.09, 0.082]), ...rowsOf('Female', [0.3, 0.28, 0.28, 0.22])]

function renderChart(props: Partial<ComponentProps<typeof TrendChart>> = {}) {
  render(<TrendChart title="Teens ages 12–17, 2021–2024" measure="Depression" rows={all} series={['All teens']} years={SURVEY_YEARS} download={{ filename: 'depression' }} {...props} />)
  return screen.getByRole('img', { name: `Depression: ${props.title ?? 'Teens ages 12–17, 2021–2024'}` })
}

describe('TrendChart', () => {
  it('draws a dot with its value for every year, with a gap where one is missing', () => {
    const svg = renderChart({ notes: ['All teens: not shown for 2023.'] })
    expect([...svg.querySelectorAll('[data-value]')].map((t) => t.textContent)).toEqual(['21%', '19%', '15%'])
    expect(svg.querySelectorAll('circle')).toHaveLength(3)
    expect(svg.querySelector('[data-line]')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
    expect(screen.getByText('All teens: not shown for 2023.')).toBeInTheDocument()
  })
  it('has one button, which downloads the chart, and no caption', () => {
    renderChart()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Download chart (PNG)'])
    expect(screen.queryByText(/Shaded bands|Larger dots|Share of/)).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Key' })).not.toBeInTheDocument()
  })
  it('shows no confidence intervals, not even in the pop-up or the table', () => {
    const svg = renderChart()
    const dot = svg.querySelector('circle')!
    fireEvent.pointerMove(svg, { clientX: Number(dot.getAttribute('cx')), clientY: Number(dot.getAttribute('cy')), pointerType: 'mouse' })
    expect(screen.getByRole('figure')).not.toHaveTextContent(/95%|confidence|CI/)
    expect(svg.querySelectorAll('rect')).toHaveLength(0)
  })
  it('draws every group in one plot, each in its own color and named beside its line', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'] })
    const groups = [...svg.querySelectorAll('[data-group]')]
    expect(groups.map((g) => [...g.querySelectorAll('text')].map((t) => t.textContent))).toEqual([['12%', '8.2%', 'Male'], ['30%', '22%', 'Female']])
    const colors = groups.map((g) => g.querySelector('[data-line]')?.getAttribute('stroke'))
    expect(new Set(colors).size).toBe(2)
    expect(svg.querySelectorAll('circle')).toHaveLength(8)
    // The names are on the lines, so there is no key to repeat them.
    expect(screen.queryByRole('list', { name: 'Key' })).not.toBeInTheDocument()
  })
  it('leaves out a group without any estimate, and says "Not shown" when there is nothing at all', () => {
    const nothing = rowsOf('Female', [null, null, null, null])
    const svg = renderChart({ title: 'By sex', rows: [...bySex.slice(0, 4), ...nothing], series: ['Male', 'Female'] })
    expect(svg).toHaveTextContent('Male')
    expect(svg).not.toHaveTextContent(/Female|Not shown/)
    expect(renderChart({ title: 'Nothing', rows: nothing, series: ['Female'] })).toHaveTextContent('Not shown')
  })
  it('draws a survey change as one dashed rule, named on the chart and explained under it', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'], annotations: [{ year: 2022, label: 'Questions moved in 2022.' }] })
    expect(svg.querySelectorAll('[data-survey-change][stroke-dasharray="4 3"]')).toHaveLength(1)
    expect(svg.textContent?.match(/Survey change/g)).toHaveLength(1)
    expect(screen.getByText(/Questions moved in 2022\./)).toHaveTextContent(/^Survey change:/)
  })
  it('fades the other groups while one is pointed at, by its dot or its name', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'] })
    const strength = () => [...svg.querySelectorAll('[data-group]')].map((g) => Number(g.getAttribute('opacity')))
    expect(strength()).toEqual([1, 1])
    const name = svg.querySelector('[data-group="Female"] [data-name]')!
    fireEvent.pointerMove(svg, { clientX: Number(name.getAttribute('x')) + 20, clientY: Number(name.getAttribute('y')), pointerType: 'mouse' })
    expect(strength()[1]).toBe(1)
    expect(strength()[0]).toBeLessThan(0.5)
    expect(screen.getByTestId('trend-tip')).toHaveTextContent('Female, 2024: 22.0%')
  })
  it('gives the exact estimate on pointing at a dot, until the pointer leaves', () => {
    const svg = renderChart()
    const dot = svg.querySelector('circle')!
    const at = { clientX: Number(dot.getAttribute('cx')), clientY: Number(dot.getAttribute('cy')), pointerType: 'mouse' }
    fireEvent.pointerMove(svg, at)
    expect(screen.getByTestId('trend-tip')).toHaveTextContent('2021: 20.5%')
    fireEvent.pointerLeave(svg.parentElement!, { pointerType: 'mouse' })
    expect(screen.queryByTestId('trend-tip')).not.toBeInTheDocument()
  })
  it('opens on a tap, and not when a finger only scrolls past', () => {
    const svg = renderChart()
    const dot = svg.querySelector('circle')!
    const at = { clientX: Number(dot.getAttribute('cx')), clientY: Number(dot.getAttribute('cy')), pointerType: 'touch' }
    fireEvent.pointerDown(svg, at)
    fireEvent.pointerMove(svg, at)
    fireEvent.pointerCancel(svg, at)
    expect(screen.queryByTestId('trend-tip')).not.toBeInTheDocument()
    fireEvent.click(svg, at)
    expect(screen.getByTestId('trend-tip')).toHaveTextContent('2021: 20.5%')
    fireEvent.pointerDown(document.body)
    expect(screen.queryByTestId('trend-tip')).not.toBeInTheDocument()
  })
  it('has the same numbers as a table for screen readers', () => {
    renderChart({ title: 'By sex', rows: [...bySex.slice(0, 4), ...rowsOf('Female', [0.3, null, 0.28, 0.22])], series: ['Male', 'Female'] })
    const table = screen.getByRole('table', { name: 'Depression: By sex' })
    expect(table.parentElement).toHaveClass('sr-only')
    expect(within(table).getByRole('row', { name: /^2021/ })).toHaveTextContent('12.0%')
    expect(within(table).getByRole('row', { name: /^2022/ })).toHaveTextContent('Not shown')
  })
})

describe('TrendChart on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe() {
        this.callback([{ contentRect: { width: 326 } } as ResizeObserverEntry], this as unknown as ResizeObserver)
      }
      disconnect() {}
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  const key = () => within(screen.getByRole('list', { name: 'Key' })).getAllByRole('listitem').map((li) => li.textContent)

  it('gives every group of the latest year in the key, in the order of the lines', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'] })
    expect(svg.querySelector('[data-name]')).toBeNull()
    expect(screen.getByRole('radio', { name: '2024' })).toBeChecked()
    expect(screen.getByTestId('key-year')).toHaveTextContent('2024')
    expect(key()).toEqual(['Female22.0%', 'Male8.2%'])
  })
  it('gives another year when it is chosen, by its button or by tapping above it, without a pop-up', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'] })
    fireEvent.click(screen.getByRole('radio', { name: '2021' }))
    expect(key()).toEqual(['Female30.0%', 'Male12.0%'])
    const second = svg.querySelector('circle[data-year="2022"]')!
    fireEvent.click(svg, { clientX: Number(second.getAttribute('cx')) + 9, clientY: 20 })
    expect(screen.getByRole('radio', { name: '2022' })).toBeChecked()
    expect(screen.getByTestId('key-year')).toHaveTextContent('2022')
    expect(key()).toEqual(['Female28.0%', 'Male11.0%'])
    expect(svg.querySelector('[data-picked]')).toHaveAttribute('data-picked', '2022')
    expect(screen.queryByTestId('trend-tip')).not.toBeInTheDocument()
  })
  it('says "Not shown" in the key for a year without an estimate', () => {
    renderChart({ title: 'By sex', rows: [...bySex.slice(0, 4), ...rowsOf('Female', [0.3, null, 0.28, 0.22])], series: ['Male', 'Female'] })
    fireEvent.click(screen.getByRole('radio', { name: '2022' }))
    expect(key()).toEqual(['FemaleNot shown', 'Male11.0%'])
  })
  it('has no years to choose without a split, where every value is written', () => {
    const svg = renderChart()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Key' })).not.toBeInTheDocument()
    expect(svg).toHaveTextContent('2021')
  })
})
