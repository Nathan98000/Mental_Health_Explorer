import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App'
import { clearCache } from '../lib/data'
import { exploreSummary } from '../lib/summary'
import { resolveExplore } from '../lib/routes'
import { SUPPRESSED_TAKEAWAY } from '../lib/takeaways'
import { flatShard, makeShard, mockData, readCatalog, teenMdeShard } from '../test/fixtures'

const catalog = readCatalog()
const shard = teenMdeShard()

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': shard })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearCache()
})

describe('exploreSummary', () => {
  it('describes a suppressed cell with the suppression note only', () => {
    const { state } = resolveExplore(catalog, 'teen', 'mde_py', new URLSearchParams('year=2024&group=race_ethnicity&level=nhopi'))
    const summary = exploreSummary(catalog, shard, state)
    expect(summary.cell?.suppressed).toBe(true)
    expect(summary.sentences).toEqual([SUPPRESSED_TAKEAWAY])
  })
  it('gives the three takeaway sentences for a level', () => {
    const { state } = resolveExplore(catalog, 'teen', 'mde_py', new URLSearchParams('year=2024&group=sex&level=female'))
    expect(exploreSummary(catalog, shard, state).sentences).toEqual([
      'About 1 in 5 female teens ages 12–17 had a major depressive episode in the past year (22%, 2024).',
      "That's down from 30% in 2021.",
      "That's higher than all teens (15%).",
    ])
  })
  it('has no change sentence for the first year or a pooled set', () => {
    const first = resolveExplore(catalog, 'teen', 'mde_py', new URLSearchParams('year=2021')).state
    expect(exploreSummary(catalog, shard, first).sentences).toHaveLength(1)
    const pooled = resolveExplore(catalog, 'teen', 'mde_py', new URLSearchParams('year=all')).state
    expect(exploreSummary(catalog, shard, pooled).sentences).toEqual(['About 1 in 6 teens ages 12–17 had a major depressive episode in the past year (18%, 2021–2024 combined).'])
  })
})

describe('Explore page', () => {
  it('says "Not shown" with the reason for a suppressed estimate', async () => {
    renderAt('/explore/teen/mde_py?year=2024&group=race_ethnicity&level=nhopi')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByTestId('estimate-value')).toHaveTextContent('Not shown')
    expect(card.getByTestId('estimate-of')).toHaveTextContent('of non-Hispanic Native Hawaiian or Pacific Islander teens ages 12–17 · 2024')
    expect(card.getByText(SUPPRESSED_TAKEAWAY, { selector: 'p' })).toBeInTheDocument()
    // No interval or population count for a number that isn't reported; the response count stays.
    expect(card.queryByText('95% confidence interval')).not.toBeInTheDocument()
    expect(card.queryByText('Estimated number of people')).not.toBeInTheDocument()
    expect(card.getByText(/^answers from /)).toBeInTheDocument()
    expect(card.queryByText(/about 1 in/)).not.toBeInTheDocument()
    // The pooled estimate is suppressed too, so the card does not offer it.
    expect(card.queryByRole('link', { name: 'Try all years combined' })).not.toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Try everyone' })).toHaveAttribute('href', '/explore/teen/mde_py?year=2024')
    expect((screen.getByLabelText('Population') as HTMLSelectElement).value).toBe('race_ethnicity:nhopi')
    // Every year is suppressed for this level, so there is no mini chart and no image to download.
    expect(screen.queryByRole('img', { name: /^Major depressive episode in the past year: / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download chart (PNG)' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download data (CSV)' })).toBeInTheDocument()
  })
  it('offers all years combined when the pooled estimate is reported', async () => {
    const small = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [
      { yearSet: '2024', group: 'race_ethnicity', level: 'nhopi', p: null },
      { yearSet: 'all', group: 'race_ethnicity', level: 'nhopi', p: 0.15, n: 160 },
    ])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': small })
    renderAt('/explore/teen/mde_py?group=race_ethnicity&level=nhopi')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByRole('link', { name: 'Try all years combined' })).toHaveAttribute('href', '/explore/teen/mde_py?year=all&group=race_ethnicity&level=nhopi')
  })
  it('words the note for an estimate of 0% or 100%', async () => {
    const same = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [{ yearSet: '2024', group: 'race_ethnicity', level: 'nhopi', p: null, n: 63, reason: 'estimate is 0% or 100%' }])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': same })
    renderAt('/explore/teen/mde_py?group=race_ethnicity&level=nhopi')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByText("Everyone surveyed in this group gave the same answer, so this can't be estimated reliably.", { selector: 'p' })).toBeInTheDocument()
    expect(card.getByText('answers from 63 teens')).toBeInTheDocument()
  })
  it('words the suppression note for an imprecise estimate', async () => {
    const imprecise = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [{ yearSet: '2024', group: 'sex', level: 'male', p: null, reason: 'estimate is too imprecise' }])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': imprecise })
    renderAt('/explore/teen/mde_py?group=sex&level=male')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByText('This estimate is too imprecise to report reliably.', { selector: 'p' })).toBeInTheDocument()
  })
  it('shows the value, details and takeaway for a level, with the selected year highlighted', async () => {
    renderAt('/explore/teen/mde_py?year=2024&group=sex&level=female')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByTestId('estimate-value')).toHaveTextContent('22%')
    expect(card.queryByText(/about 1 in 5 of/)).not.toBeInTheDocument()
    expect(card.getByText("That's higher than all teens (15%).")).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Major depressive episode in the past year: / }).querySelector('[data-highlighted="true"]')).not.toBeNull()
    expect(screen.getByLabelText('Population')).toHaveAttribute('title', 'Female')
    expect(screen.getByLabelText('Measure')).toHaveAttribute('title', 'Major depressive episode in the past year')
    // Every level of the chosen group, with the selected one highlighted and everyone as the reference.
    expect(screen.getByRole('heading', { level: 2, name: 'Compared with other groups · 2024' })).toBeInTheDocument()
    const plot = screen.getByRole('table', { name: 'By sex' })
    expect(plot.querySelector('[data-level="female"][data-selected="true"]')).not.toBeNull()
    expect(plot.querySelector('[data-level="male"]')).not.toBeNull()
    expect(within(screen.getAllByRole('table', { name: 'All teens' })[0]).getByRole('row', { name: /^All teens/ })).toHaveTextContent('15%')
    expect(within(plot).getByRole('row', { name: /^Female/ })).toHaveTextContent('Higher')
    expect(card.getByText(/^20\.2% to 23\.4%/)).toBeInTheDocument()
    expect(card.getByText('answers from 5,251 teens')).toBeInTheDocument()
    expect(card.getByText('about 2.7 million')).toBeInTheDocument()
    expect(document.title).toBe('Major depressive episode in the past year · Teens · Mental Health Explorer')
  })
  it('says the population count of a pooled estimate is a yearly average', async () => {
    renderAt('/explore/teen/mde_py?year=all')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByText('about 4.5 million per year, on average')).toBeInTheDocument()
    // Every year is pooled, so there is nothing to set apart.
    expect(document.querySelector('[data-shaded-years]')).toBeNull()
    expect(screen.queryByText('Shaded: the years combined in this estimate.')).not.toBeInTheDocument()
  })
  it('shades the pooled years when they are a subset of the years shown', async () => {
    renderAt('/explore/teen/mde_py?year=recent2')
    const chart = await screen.findByRole('img', { name: /^Major depressive episode in the past year: / })
    expect(chart.querySelectorAll('[data-shaded-years]')).toHaveLength(1)
    expect(chart.querySelector('[data-shaded-years="2023 2024"]')).not.toBeNull()
    expect(screen.getByText('Shaded: the years combined in this estimate.')).toBeInTheDocument()
  })
  it('normalizes an unknown indicator to the default one and says so', async () => {
    renderAt('/explore/teen/not_a_measure?year=2024')
    expect(await screen.findByRole('heading', { level: 1, name: 'Major depressive episode in the past year' })).toBeInTheDocument()
    expect((screen.getByLabelText('Years') as HTMLSelectElement).value).toBe('2024')
    expect(await screen.findByTestId('estimate-value')).toHaveTextContent('15%')
    expect(screen.getByText("We couldn't find that measure; showing Major depressive episode in the past year.")).toBeInTheDocument()
    // The citation uses the canonical URL, not the one that was typed.
    expect(screen.getByText(/Estimates computed from SAMHSA/)).toHaveTextContent('/explore/teen/mde_py?year=2024.')
  })
  it('gives one decimal when a row rounds to the same number as everyone but is Higher or Lower', async () => {
    const close = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [
      { yearSet: '2024', p: 0.476, lo: 0.46, hi: 0.49 },
      { yearSet: '2024', group: 'sex', level: 'female', p: 0.484, lo: 0.47, hi: 0.5 },
      { yearSet: '2024', group: 'sex', level: 'male', p: 0.46, lo: 0.44, hi: 0.48 },
    ], [], [
      { year_set: '2024', group: 'sex', levels: ['male', 'female'], tested: ['male', 'female'], f: 12, df: [1, 50], p_value: 0.001, overall_significant: true, vs_overall: { diff: [-0.016, 0.008], p_value: [0.2, 0.01] }, pairwise_p: [[null, 0.001], [0.001, null]] },
    ])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': close })
    renderAt('/explore/teen/mde_py')
    const sex = within(await screen.findByRole('table', { name: 'By sex' }))
    expect(sex.getByRole('row', { name: /^Female/ })).toHaveTextContent(/48\.4%.*Higher/)
    expect(sex.getByRole('row', { name: /^Male/ })).toHaveTextContent(/46%.*Similar/)
    expect(screen.getAllByRole('row', { name: /^All teens/ })[0]).toHaveTextContent('47.6%')
  })
  it('leads with the definition, except for suicide measures, and ends with the data date', async () => {
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': shard, 'estimates/teen/suicide_thoughts.json': flatShard('teen', 'suicide_thoughts') })
    const page = renderAt('/explore/teen/mde_py')
    expect((await screen.findByRole('heading', { level: 1 })).nextElementSibling).toHaveTextContent(/^Had a period of at least two weeks/)
    expect(screen.getByText('Choose one group at a time')).toBeInTheDocument()
    page.unmount()
    renderAt('/explore/teen/suicide_thoughts')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByTestId('measure-definition')).not.toBeInTheDocument()
    // The survey's own wording stays in "About this measure" and nowhere else.
    await screen.findByRole('article', { name: 'Estimate' })
    expect(screen.getAllByText(/kill themselves/)).toHaveLength(1)
    expect(screen.getByText(/kill themselves/).closest('section')).toHaveTextContent(/^About this measure/)
  })
  it('names the restricted denominator everywhere a population is named', async () => {
    const treatment = makeShard('teen', 'mde_any_treatment', [2021, 2022, 2023, 2024], [
      { yearSet: '2021', p: 0.41, lo: 0.37, hi: 0.45, n: 2000 },
      { yearSet: '2024', p: 0.52, lo: 0.48, hi: 0.56, n: 1600 },
    ], [{ yearA: 2021, yearB: 2024, diff: 0.11, p: 0.001 }])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_any_treatment.json': treatment })
    renderAt('/explore/teen/mde_any_treatment')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByText('52% of teens ages 12–17 who had a major depressive episode in the past year got treatment or medication for depression in the past year (2024).')).toBeInTheDocument()
    // In the group list the long phrase is said once; the row and the column use short names.
    expect(screen.getByText('Everyone in this measure means teens ages 12–17 who had a major depressive episode in the past year.')).toBeInTheDocument()
    expect(screen.getAllByRole('row', { name: /^Everyone in this measure/ })[0]).toHaveTextContent('52%')
    expect(screen.getAllByRole('columnheader', { name: 'vs. everyone' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('option', { name: 'Everyone (teens ages 12–17 who had a major depressive episode in the past year)' })).toBeInTheDocument()
  })
  it('flags a wide margin of error and gives the range instead of a ratio', async () => {
    const wide = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [{ yearSet: '2024', group: 'race_ethnicity', level: 'aian', p: 0.061, lo: 0.021, hi: 0.152, n: 120 }])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': wide })
    renderAt('/explore/teen/mde_py?group=race_ethnicity&level=aian')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByTestId('wide-margin')).toHaveTextContent('Wide margin of error')
    expect(card.getByText(/^Between 2\.1% and 15\.2% of non-Hispanic American Indian or Alaska Native teens ages 12–17 /)).toBeInTheDocument()
    expect(card.getByTestId('estimate-value')).toHaveTextContent('2.1%–15.2%')
    expect(card.getByText('best estimate 6.1%')).toBeInTheDocument()
    expect(card.queryByText(/about 1 in/)).not.toBeInTheDocument()
  })
  it('compares every group for everyone: one list of eight tables for teens and nine for young adults', async () => {
    renderAt('/explore/teen/mde_py?year=2024')
    expect(await screen.findByRole('heading', { level: 2, name: 'Compared with other groups · 2024' })).toBeInTheDocument()
    expect(screen.getAllByRole('table', { name: /^By / })).toHaveLength(8)
    // The key and the note say what the marks and the words mean.
    expect(screen.getByRole('list', { name: 'Key' })).toHaveTextContent(/Estimate.*95% confidence interval: the likely range for the true number.*All teens, 15%/)
    expect(screen.getByTestId('comparison-note')).toHaveTextContent(/^Higher and Lower mean the difference from all teens is statistically significant/)
    // One scale for every table, and the groups after the first three folded away.
    expect(new Set([...document.querySelectorAll('[data-axis-max]')].map((n) => n.getAttribute('data-axis-max'))).size).toBe(1)
    expect(screen.getByText('More groups (5)', { selector: 'summary' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'By sex' })).toBeInTheDocument()
    // Only sex has a significant group test in the fixture: female is higher and male lower.
    const sex = within(screen.getByRole('table', { name: 'By sex' }))
    expect(sex.getByRole('row', { name: /^Female/ })).toHaveTextContent('Higher')
    expect(sex.getByRole('row', { name: /^Male/ })).toHaveTextContent('Lower')
    const cells = screen.getAllByRole('cell').map((c) => c.textContent)
    expect(cells.filter((t) => t === 'Higher')).toHaveLength(1)
    expect(cells.filter((t) => t === 'Lower')).toHaveLength(1)
  })
  it('compares nine groups for young adults', async () => {
    mockData({ 'catalog.json': catalog, 'estimates/young_adult/mde_py.json': flatShard('young_adult', 'mde_py') })
    renderAt('/explore/young_adult/mde_py')
    expect(await screen.findByRole('heading', { level: 2, name: /^Compared with other groups/ })).toBeInTheDocument()
    expect(screen.getAllByRole('table', { name: /^By / })).toHaveLength(9)
    expect(new Set([...document.querySelectorAll('[data-axis-max]')].map((n) => n.getAttribute('data-axis-max'))).size).toBe(1)
    expect(screen.queryByRole('cell', { name: /^(Higher|Lower)$/ })).not.toBeInTheDocument()
  })
})
