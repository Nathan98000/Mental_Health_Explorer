import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App'
import { clearCache } from '../lib/data'
import { flatShard, mockData, readCatalog, teenMdeShard } from '../test/fixtures'

const catalog = readCatalog()

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockData({
    'catalog.json': catalog,
    'estimates/teen/mde_py.json': teenMdeShard(),
    'estimates/teen/mh_treatment.json': flatShard('teen', 'mh_treatment', [2022, 2023]),
    'estimates/teen/mde_any_treatment.json': flatShard('teen', 'mde_any_treatment', [2021, 2022, 2023, 2024]),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearCache()
})

describe('Trends page', () => {
  it('is the measure, its choices, the chart and what the measure means: no subtitle, headline, years, link to Explore or table', async () => {
    renderAt('/trends/teen/mde_py')
    expect(await screen.findByRole('img', { name: 'Major depressive episode in the past year: Teens ages 12–17, 2021–2024' })).toBeInTheDocument()
    const main = within(screen.getByRole('main'))
    expect(main.queryByText(/fell from|See the latest estimate|compared with|Compare from|Compare to|Shaded bands/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('figure')).getAllByRole('button').map((b) => b.textContent)).toEqual(['Download chart (PNG)'])
    // The definition is only in the section below the chart.
    const definition = main.getByText(catalog.indicators.find((i) => i.cohort === 'teen' && i.id === 'mde_py')!.definition)
    expect(definition.closest('section')).toBe(screen.getByRole('region', { name: 'About this measure' }))
  })
  it('says who a restricted measure is about over the chart, not in the page heading', async () => {
    renderAt('/trends/teen/mde_any_treatment')
    const figure = within(await screen.findByRole('figure'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Treatment or medication for depression$/)
    expect(figure.getByRole('heading', { level: 2 })).toHaveTextContent(/^Teens ages 12–17 who had a major depressive episode in the past year, 2021–2024$/)
    // The tab is seen without the page, so its title is the full one.
    expect(document.title).toMatch(/^Trends: Treatment or medication for depression \(teens with a past-year major depressive episode\)/)
  })
  it('offers measures by topic instead of one long list, those without 2024 included', async () => {
    renderAt('/trends/teen/mde_py')
    await screen.findByRole('figure')
    expect(screen.getByRole('link', { name: 'Major depressive episode in the past year', current: 'page' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Getting help' }))
    const treatment = catalog.indicators.find((i) => i.cohort === 'teen' && i.id === 'mh_treatment')!
    expect(screen.getByRole('link', { name: treatment.label })).toHaveAttribute('href', '/trends/teen/mh_treatment')
    // The only menu left is the short one for splits on small screens.
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
  })
  it('splits the chart by one group at a time', async () => {
    renderAt('/trends/teen/mde_py')
    await screen.findByRole('figure')
    expect(screen.getByRole('radio', { name: 'No split' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Sex' }))
    const chart = await screen.findByRole('img', { name: /Teens ages 12–17, by sex, 2021–2024/ })
    expect([...chart.querySelectorAll('[data-group]')].map((g) => g.getAttribute('data-group'))).toEqual(['Male', 'Female'])
    expect(screen.getByRole('radio', { name: 'Sex' })).toBeChecked()
    // Links to other measures keep the split.
    expect(screen.getByRole('link', { name: 'Made a suicide plan in the past year' })).toHaveAttribute('href', '/trends/teen/suicide_plan?split=sex')
  })
})
