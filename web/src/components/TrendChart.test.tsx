import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { SURVEY_YEARS } from '../lib/catalog'
import type { TrendRow } from '../lib/trends'
import { TrendChart } from './TrendChart'

function rowsOf(name: string, values: (number | null)[]): TrendRow[] {
  return SURVEY_YEARS.map((year, i) => {
    const p = values[i]
    return p === null ? { year, series: name, p, lo: null, hi: null, suppressed: true } : { year, series: name, p, lo: p - 0.01, hi: p + 0.01, suppressed: false }
  })
}

const all = rowsOf('All teens', [0.205, 0.19, null, 0.148])
const bySex = [...rowsOf('Male', [0.12, 0.11, 0.09, 0.082]), ...rowsOf('Female', [0.3, 0.28, 0.28, 0.22])]

function renderChart(props: Partial<ComponentProps<typeof TrendChart>> = {}) {
  render(<TrendChart title="Teens ages 12–17, 2021–2024" measure="Depression" rows={all} series={['All teens']} years={SURVEY_YEARS} download={{ filename: 'depression', frame: { title: 'Depression' } }} {...props} />)
  return screen.getByRole('img', { name: `Depression: ${props.title ?? 'Teens ages 12–17, 2021–2024'}` })
}

describe('TrendChart', () => {
  it('draws a dot with its value and an interval for every year, with a gap where one is missing', () => {
    const svg = renderChart({ notes: ['All teens: not shown for 2023.'] })
    expect([...svg.querySelectorAll('[data-value]')].map((t) => `${t.getAttribute('data-value')} ${t.textContent}`)).toEqual(['2021 21%', '2022 19%', '2024 15%'])
    expect(svg.querySelectorAll('circle')).toHaveLength(3)
    expect(svg.querySelectorAll('[data-interval]')).toHaveLength(3)
    expect(svg.querySelector('[data-line]')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
    expect(screen.getByText('All teens: not shown for 2023.')).toBeInTheDocument()
  })
  it('has one button, which downloads the chart, and no caption', () => {
    renderChart()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Download chart (PNG)'])
    expect(screen.queryByText(/Shaded bands|Larger dots|Share of/)).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Key' })).toHaveTextContent(/^95% CI$/)
  })
  it('gives each group its own plot, with the others as pale lines', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'] })
    const plots = [...svg.querySelectorAll('[data-panel]')]
    expect(plots.map((p) => p.querySelector('[data-panel-title]')?.textContent)).toEqual(['Male', 'Female'])
    expect(plots.map((p) => p.querySelectorAll('[data-ghost]').length)).toEqual([1, 1])
    expect(plots.map((p) => p.querySelectorAll('[data-value]').length)).toEqual([4, 4])
    expect(screen.getByRole('list', { name: 'Key' })).toHaveTextContent('Other group')
  })
  it('says "Not shown" in the plot of a group without any estimate', () => {
    const svg = renderChart({ title: 'By sex', rows: [...bySex.slice(0, 4), ...rowsOf('Female', [null, null, null, null])], series: ['Male', 'Female'] })
    expect(svg.querySelector('[data-panel="Female"]')).toHaveTextContent('Not shown')
    expect(svg.querySelector('[data-panel="Male"]')).not.toHaveTextContent('Not shown')
  })
  it('draws a survey change as a dashed rule in every plot, named once and explained under the chart', () => {
    const svg = renderChart({ title: 'By sex', rows: bySex, series: ['Male', 'Female'], annotations: [{ year: 2022, label: 'Questions moved in 2022.' }] })
    expect(svg.querySelectorAll('[data-survey-change][stroke-dasharray="4 3"]')).toHaveLength(2)
    expect(svg.textContent?.match(/Survey change/g)).toHaveLength(1)
    expect(screen.getByText(/Questions moved in 2022\./)).toHaveTextContent(/^Survey change:/)
  })
  it('gives the exact estimate and interval on pointing at a dot, until the pointer leaves', () => {
    const svg = renderChart()
    const dot = svg.querySelector('circle')!
    const at = { clientX: Number(dot.getAttribute('cx')), clientY: Number(dot.getAttribute('cy')), pointerType: 'mouse' }
    fireEvent.pointerMove(svg, at)
    expect(screen.getByTestId('trend-tip')).toHaveTextContent('2021: 20.5%95% CI 19.5% to 21.5%')
    fireEvent.pointerLeave(svg.parentElement!, { pointerType: 'mouse' })
    expect(screen.queryByTestId('trend-tip')).not.toBeInTheDocument()
  })
  it('has the same numbers as a table for screen readers', () => {
    renderChart({ title: 'By sex', rows: [...bySex.slice(0, 4), ...rowsOf('Female', [0.3, null, 0.28, 0.22])], series: ['Male', 'Female'] })
    const table = screen.getByRole('table', { name: 'Depression: By sex' })
    expect(table.parentElement).toHaveClass('sr-only')
    expect(within(table).getByRole('row', { name: /^2021/ })).toHaveTextContent('12.0% (95% confidence interval 11.0% to 13.0%)')
    expect(within(table).getByRole('row', { name: /^2022/ })).toHaveTextContent('Not shown')
  })
})
