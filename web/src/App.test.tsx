import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from './App'
import { CRISIS_TEXT } from './components/CrisisNote'
import { Loading } from './components/Status'
import { clearCache } from './lib/data'
import { HEADLINES } from './lib/headlines'
import { SITE_NAME } from './lib/site'
import { flatShard, mockData, readCatalog, teenMdeShard } from './test/fixtures'

const catalog = readCatalog()

function allShards() {
  const files: Record<string, unknown> = { 'catalog.json': catalog }
  for (const cohort of ['teen', 'young_adult'] as const) {
    for (const id of HEADLINES[cohort]) files[`estimates/${cohort}/${id}.json`] = cohort === 'teen' && id === 'mde_py' ? teenMdeShard() : flatShard(cohort, id)
  }
  return files
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearCache()
})

describe('App', () => {
  it('renders the overview with a headline tile for each teen measure', async () => {
    const requested: string[] = []
    mockData(allShards(), (url) => requested.push(url))
    renderAt('/')
    expect(screen.getByRole('link', { name: SITE_NAME })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: /how are young people/i })).toBeInTheDocument()
    const mde = (await screen.findByRole('link', { name: 'Major depressive episode in the past year' })).closest('li')!
    expect(screen.getByRole('heading', { level: 2, name: 'Teens at a glance' })).toBeInTheDocument()
    expect(mde).toHaveTextContent('15%')
    expect(mde).toHaveTextContent('of teens ages 12–17 in 2024')
    expect(mde.querySelector('[data-change="fell"]')).toHaveTextContent('↓ Down from 21% in 2021')
    expect(within(mde).getByRole('link', { name: 'Major depressive episode in the past year' })).toHaveAttribute('href', '/trends/teen/mde_py')
    expect(within(mde).getByRole('img').getAttribute('aria-label')).toMatch(/^2021: 21%, 2022: 19%, 2023: 18%, 2024: 15%$/)
    const same = screen.getByRole('link', { name: 'Alcohol use in the past month' }).closest('li')!
    expect(same.querySelector('[data-change="same"]')).toHaveTextContent(/^About the same as in 2021$/)
    // This measure is out of teens with depression only; the line under the number says so, and the title doesn't repeat it.
    const treatment = screen.getByRole('link', { name: 'Treatment or medication for depression' }).closest('li')!
    expect(treatment).toHaveTextContent('of teens ages 12–17 who had a major depressive episode in the past year (2024)')
    const shardsRequested = requested.filter((u) => u.includes('/estimates/')).sort()
    expect(shardsRequested).toEqual(HEADLINES.teen.map((id) => `${import.meta.env.BASE_URL}data/estimates/teen/${id}.json`).sort())
    expect(document.title).toBe(SITE_NAME)
  })

  it('switches cohorts from the URL', async () => {
    mockData(allShards())
    renderAt('/?cohort=young_adult')
    expect(await screen.findByRole('link', { name: 'Serious psychological distress in the past year' })).toHaveAttribute('href', '/trends/young_adult/spd_py')
    expect(screen.getAllByText('of young adults ages 18–25 in 2024').length).toBe(6)
    expect(screen.getByRole('link', { name: 'Young adults ages 18–25' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows an error state when the data files cannot be loaded', async () => {
    mockData({ 'catalog.json': catalog })
    renderAt('/')
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i)
  })

  it('no longer says the site is unfinished', async () => {
    mockData(allShards())
    for (const path of ['/', '/methods']) {
      const { container, unmount } = renderAt(path)
      await screen.findByRole('heading', { level: 1 })
      expect(container.textContent).not.toMatch(/early preview|coming soon|prototype|still being built/i)
      unmount()
    }
  })

  it('orders the sections on Methods from the data source to how to cite', async () => {
    mockData({ 'catalog.json': catalog })
    renderAt('/methods')
    await screen.findByRole('heading', { level: 2, name: 'Data source' })
    const sections = screen.getAllByRole('heading', { level: 2 }).map((h) => h.id)
    expect(sections).toEqual(['data-source', 'how-computed', 'suppression', 'teen-suicide', 'differences', 'limitations', 'validation', 'dictionary', 'availability', 'how-to-cite'])
    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole('link')
    expect(links.map((a) => a.getAttribute('href'))).toEqual(sections.map((id) => `#${id}`))
  })

  it('words the statistics on Methods correctly', async () => {
    mockData({ 'catalog.json': catalog })
    renderAt('/methods')
    await screen.findByRole('heading', { level: 2, name: 'Data source' })
    const text = (screen.getByRole('main').textContent ?? '').replace(/\s+/g, ' ')
    // A confidence level describes the method over many samples, not the odds for one interval.
    expect(text).toContain('about 95% of the ranges calculated this way would contain the true value')
    expect(text).not.toMatch(/most likely falls|95% (chance|sure|certain|likely|probability)/i)
    // The test is about samples when nothing changed; it proves no change real, and finding none proves nothing.
    expect(text).toContain('without a true change, a gap at least this large would turn up in fewer than 5% of samples')
    expect(text).toContain('which doesn’t prove there was none')
    expect(text).not.toMatch(/due to chance|call a change real/i)
    // All three of SAMHSA's reasons for leaving out a number.
    for (const reason of ['Fewer than 50 respondents', 'above 0.175', 'exactly 0% or 100%']) expect(text).toContain(reason)
    // Each year has a new sample, so no group is a cohort.
    expect(text).not.toMatch(/cohort/i)
  })

  it('draws the figures on Methods from facts that add up', async () => {
    mockData({ 'catalog.json': catalog })
    renderAt('/methods')
    await screen.findByRole('heading', { level: 2, name: 'Data source' })
    const example = screen.getByRole('img', { name: /They stand for 1, 4, 2, 5 and 3 people/ })
    // One figure for each person stood for: 15 in all, 3 of them behind a yes.
    expect(example.querySelectorAll('path')).toHaveLength(15)
    expect(example.querySelectorAll('[data-filled]')).toHaveLength(3)
    const text = (screen.getByRole('main').textContent ?? '').replace(/\s+/g, ' ')
    expect(text).toContain('The estimate is 3 out of 15, or 20%.')
    expect(text).toContain('would give 2 out of 5, or 40%')
    expect(text).toContain('has 232,441 respondents')
    expect(text).toContain('recalculated all 246 figures')
  })

  it('always shows the 988 crisis line', () => {
    mockData({})
    renderAt('/')
    expect(screen.getAllByText('988').length).toBeGreaterThan(0)
  })

  it('words the 988 note the same in the footer and in the strip above a suicide chart', async () => {
    mockData({ 'catalog.json': catalog })
    const footer = renderAt('/')
    const inFooter = within(screen.getByRole('contentinfo')).getByTestId('crisis-note').textContent
    footer.unmount()
    renderAt('/explore/teen/suicide_thoughts')
    const strip = await screen.findByRole('complementary', { name: 'Support' })
    expect(strip.textContent).toBe(inFooter)
    expect(strip.textContent).toBe(CRISIS_TEXT)
    // One tap calls or texts, from the words and from the number itself.
    expect(within(strip).getAllByRole('link', { name: 'Call 988' })[0]).toHaveAttribute('href', 'tel:988')
    expect(within(strip).getByRole('link', { name: 'Text 988' })).toHaveAttribute('href', 'sms:988')
    expect(within(strip).getByText('988').closest('a')).toHaveAttribute('href', 'tel:988')
  })

  it('links to every live page from the header', () => {
    mockData({})
    renderAt('/')
    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore/teen/mde_py')
    expect(nav.getByRole('link', { name: 'Trends' })).toHaveAttribute('href', '/trends/teen/mde_py')
    expect(nav.getByRole('link', { name: 'Methods' })).toHaveAttribute('href', '/methods')
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('has loading placeholders sized like the estimate card and the trend chart', () => {
    render(
      <>
        <Loading variant="card" />
        <Loading variant="chart" />
      </>,
    )
    const [card, chart] = screen.getAllByRole('status')
    expect(card).toHaveAttribute('data-variant', 'card')
    expect(card.className).toMatch(/min-h-\[/)
    expect(chart).toHaveAttribute('data-variant', 'chart')
    expect(chart.className).toMatch(/min-h-\[/)
  })

  it('renders a not-found page for unknown routes', async () => {
    mockData({})
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: /couldn't find/i })).toBeInTheDocument()
  })
})
