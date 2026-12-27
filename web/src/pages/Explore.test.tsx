import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App'
import { findIndicator } from '../lib/catalog'
import { clearCache } from '../lib/data'
import { exploreSummary } from '../lib/summary'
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
  const state = { cohort: 'teen', indicator: findIndicator(catalog, 'teen', 'mde_py')! } as const
  it('gives one sentence for everyone in 2024, without the percentage, the year or an earlier year', () => {
    expect(exploreSummary(catalog, shard, state)?.sentence).toBe('About 1 in 7 teens ages 12–17 had a major depressive episode in the past year.')
  })
  it('describes a suppressed cell with the suppression note only', () => {
    const summary = exploreSummary(catalog, makeShard('teen', 'mde_py', [2021, 2024], [{ year: 2024, p: null }]), state)
    expect(summary?.cell.suppressed).toBe(true)
    expect(summary?.sentence).toBe(SUPPRESSED_TAKEAWAY)
  })
  it('is null when there is no estimate for 2024', () => {
    expect(exploreSummary(catalog, makeShard('teen', 'mde_py', [2021], [{ year: 2021, p: 0.2 }]), state)).toBeNull()
  })
})

describe('Explore page', () => {
  it('shows the number for everyone in 2024 and nothing to pick a year or population', async () => {
    renderAt('/explore/teen/mde_py')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByTestId('estimate-value')).toHaveTextContent('15%')
    expect(card.getByTestId('estimate-of')).toHaveTextContent('of teens ages 12–17 · 2024')
    expect(card.getByText('About 1 in 7 teens ages 12–17 had a major depressive episode in the past year.')).toBeInTheDocument()
    expect(card.queryByText(/20(21|22|23)|\(15%\)/)).not.toBeInTheDocument()
    // The picture's download is the card's only button.
    expect(card.getAllByRole('button').map((b) => b.textContent)).toEqual(['Download chart (PNG)'])
    expect(screen.queryByText(/Cite this|More formats/)).not.toBeInTheDocument()
    expect(card.queryByText(/confidence interval|Based on|Estimated number of people/)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByText(/^(Years|Population)$/)).not.toBeInTheDocument()
    const picture = card.getByRole('img', { name: 'Picture of 100 teens ages 12–17, with 15 colored in.' })
    expect(picture.querySelectorAll('g')).toHaveLength(100)
    expect(picture.querySelectorAll('[data-filled="true"]')).toHaveLength(15)
    // History is on Trends.
    expect(screen.queryByText('Over time')).not.toBeInTheDocument()
    expect(document.title).toBe('Major depressive episode in the past year · Teens · Youth Mental Health Explorer')
  })
  it('has no subtitle: the definition is only in "About this measure"', async () => {
    renderAt('/explore/teen/mde_py')
    await screen.findByRole('article', { name: 'Estimate' })
    expect(screen.queryByTestId('measure-definition')).not.toBeInTheDocument()
    expect(screen.getAllByText(/^Felt depressed or lost interest or pleasure in daily activities for at least two weeks/)).toHaveLength(1)
    expect(screen.getByText(/^Felt depressed or lost interest or pleasure in daily activities for at least two weeks/).closest('section')).toHaveTextContent(/^About this measure/)
    expect(screen.queryByText(/Measured as|Source variable|Data generated/)).toBeNull()
  })
  it('leaves the notes on who was asked, on survey changes and on how answers are counted to Trends and Methods', async () => {
    for (const id of ['suicide_thoughts', 'liked_school', 'difficulty_concentrating']) {
      const indicator = catalog.indicators.find((i) => i.cohort === 'teen' && i.id === id)!
      expect(indicator.trend_notes.length + (indicator.method_note ? 1 : 0), id).toBeGreaterThan(0)
      clearCache()
      mockData({ 'catalog.json': catalog, [`estimates/teen/${id}.json`]: makeShard('teen', id, indicator.years, [{ year: 2024, p: 0.1 }]) })
      const page = renderAt(`/explore/teen/${id}`)
      const about = within(await screen.findByRole('region', { name: 'About this measure' }))
      expect(about.getByText(indicator.definition)).toBeInTheDocument()
      expect(about.queryByRole('list'), id).toBeNull()
      page.unmount()
    }
  })
  it('says "Not shown" with the reason for a suppressed estimate, and has no image to download', async () => {
    const reasons = { 'estimate is 0% or 100%': "Everyone surveyed in this group gave the same answer, so this can't be estimated reliably.", 'estimate is too imprecise': 'This estimate is too imprecise to report reliably.' }
    for (const [reason, note] of Object.entries(reasons)) {
      clearCache()
      mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [{ year: 2024, p: null, reason }]) })
      const page = renderAt('/explore/teen/mde_py')
      const card = within(await screen.findByRole('article', { name: 'Estimate' }))
      expect(card.getByTestId('estimate-value')).toHaveTextContent('Not shown')
      expect(card.getByText(note, { selector: 'p' })).toBeInTheDocument()
      expect(card.queryByRole('img')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Download chart (PNG)' })).not.toBeInTheDocument()
      page.unmount()
    }
  })
  it('flags a wide margin of error and gives the range instead of a ratio', async () => {
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [{ year: 2024, p: 0.061, lo: 0.021, hi: 0.152 }]) })
    renderAt('/explore/teen/mde_py')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(card.getByTestId('wide-margin')).toHaveTextContent('Wide margin of error')
    expect(card.getByText(/^Between 2\.1% and 15\.2% of teens ages 12–17 /)).toBeInTheDocument()
    expect(card.getByTestId('estimate-value')).toHaveTextContent('2.1%–15.2%')
    expect(card.getByText('best estimate 6.1%')).toBeInTheDocument()
    expect(card.queryByText(/about 1 in/i)).not.toBeInTheDocument()
    // One number cannot stand for a range, so there is no picture of it either.
    expect(card.queryByRole('img')).not.toBeInTheDocument()
  })
  it('normalizes an unknown indicator to the default one and says so', async () => {
    renderAt('/explore/teen/not_a_measure?compare=sex')
    expect(await screen.findByRole('heading', { level: 1, name: 'Major depressive episode in the past year' })).toBeInTheDocument()
    expect(await screen.findByTestId('estimate-value')).toHaveTextContent('15%')
    expect(screen.getByText("We couldn't find that measure; showing Major depressive episode in the past year.")).toBeInTheDocument()
  })
  it('sends a measure that is not available for 2024 to Trends and leaves it out of the picker', async () => {
    renderAt('/explore/teen/mh_treatment')
    expect(await screen.findByTestId('not-available')).toHaveTextContent('This measure is not available for 2024.')
    expect(screen.getByRole('link', { name: /^See 2022–2023 on the Trends page/ })).toHaveAttribute('href', '/trends/teen/mh_treatment')
    expect(screen.queryByRole('article', { name: 'Estimate' })).not.toBeInTheDocument()
    const measures = screen.getByRole('list', { name: 'Measure' })
    expect(within(measures).getAllByRole('link')).toHaveLength(6)
    expect(within(measures).queryByRole('link', { name: 'Any mental health treatment in the past year' })).not.toBeInTheDocument()
  })
})

describe('measure picker', () => {
  it('lists one topic at a time, starting with the topic of the measure on the page', async () => {
    renderAt('/explore/teen/mde_py?compare=sex')
    await screen.findByRole('article', { name: 'Estimate' })
    const topics = within(screen.getByRole('group', { name: 'Topic' }))
    expect(topics.getAllByRole('button').map((b) => b.textContent)).toEqual(['Depression and suicide', 'Getting help', 'Substance use', 'School, family and friends', 'Overall health'])
    expect(topics.getByRole('button', { name: 'Depression and suicide' })).toHaveAttribute('aria-pressed', 'true')
    const measures = () => within(screen.getByRole('list', { name: 'Measure' }))
    expect(measures().getAllByRole('link')).toHaveLength(7)
    expect(measures().getByRole('link', { current: 'page' })).toHaveTextContent('Major depressive episode in the past year')
    // Another topic only changes the list; its links keep the comparisons and leave out the denominator in brackets.
    fireEvent.click(topics.getByRole('button', { name: 'Getting help' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Major depressive episode in the past year')
    expect(measures().queryByRole('link', { current: 'page' })).not.toBeInTheDocument()
    expect(measures().getByRole('link', { name: 'Treatment or medication for depression' })).toHaveAttribute('href', '/explore/teen/mde_any_treatment?compare=sex')
  })
  it('follows the page to the topic of a new measure', async () => {
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': shard, 'estimates/teen/alcohol_pm.json': flatShard('teen', 'alcohol_pm') })
    renderAt('/explore/teen/mde_py')
    await screen.findByRole('article', { name: 'Estimate' })
    fireEvent.click(screen.getByRole('button', { name: 'Substance use' }))
    fireEvent.click(screen.getByRole('link', { name: 'Alcohol use in the past month' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Alcohol use in the past month' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Substance use' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: 'Alcohol use in the past month' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('group comparisons', () => {
  const box = (name: string) => screen.getByRole('checkbox', { name })
  it('opens with a chart each for age and sex, on one scale, with a short key and no note', async () => {
    renderAt('/explore/teen/mde_py')
    expect(await screen.findByRole('heading', { level: 2, name: 'Compare groups · 2024' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Choose one or more' })).getAllByRole('checkbox')).toHaveLength(8)
    expect(box('Age')).toBeChecked()
    expect(box('Sex')).toBeChecked()
    expect(screen.getAllByRole('table').map((t) => t.getAttribute('data-group'))).toEqual(['age_band', 'sex'])
    expect(new Set([...document.querySelectorAll('[data-axis]')].map((n) => n.getAttribute('data-axis'))).size).toBe(1)
    const key = screen.getByRole('list', { name: 'Key' })
    expect(within(key).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Estimate', '95% CI', 'All teens, 15%'])
    expect(screen.queryByText(/the likely range for the true number/)).not.toBeInTheDocument()
    expect(screen.queryByText(/statistically significant/)).not.toBeInTheDocument()
    // Every chart starts with everyone. Only sex has a significant group test in the fixture: female is higher and male lower.
    const sex = within(screen.getByRole('table', { name: 'By sex' }))
    expect(sex.getAllByRole('row')[1]).toHaveTextContent(/^All teens15%/)
    expect(sex.getByRole('row', { name: /^Female/ })).toHaveTextContent('Higher')
    expect(sex.getByRole('row', { name: /^Male/ })).toHaveTextContent('Lower')
    expect(screen.getAllByRole('cell').filter((c) => /^(Higher|Lower)$/.test(c.textContent ?? ''))).toHaveLength(2)
  })
  it('adds and removes charts as groups are ticked', async () => {
    renderAt('/explore/teen/mde_py')
    await screen.findByRole('table', { name: 'By sex' })
    fireEvent.click(box('Race and ethnicity'))
    expect(await screen.findByRole('table', { name: 'By race and ethnicity' })).toBeInTheDocument()
    fireEvent.click(box('Age'))
    expect(screen.queryByRole('table', { name: 'By age' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('table').map((t) => t.getAttribute('data-group'))).toEqual(['sex', 'race_ethnicity'])
    fireEvent.click(box('Sex'))
    fireEvent.click(box('Race and ethnicity'))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Choose a group to see how it compares.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Key' })).not.toBeInTheDocument()
  })
  it('leads to a chart that was just added, until it is taken away again', async () => {
    renderAt('/explore/teen/mde_py')
    await screen.findByRole('table', { name: 'By sex' })
    expect(screen.queryByRole('button', { name: /^Chart added below/ })).not.toBeInTheDocument()
    fireEvent.click(box('Race and ethnicity'))
    const link = await screen.findByRole('button', { name: 'Chart added below: race and ethnicity' })
    expect(link.closest('[role="status"]')).not.toBeNull()
    Element.prototype.scrollIntoView = vi.fn()
    fireEvent.click(link)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'By race and ethnicity' })).toHaveFocus()
    fireEvent.click(box('Race and ethnicity'))
    expect(screen.queryByRole('button', { name: /^Chart added below/ })).not.toBeInTheDocument()
  })
  it('opens the exact numbers of one row at a time, and nothing else', async () => {
    const data = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [
      { year: 2024, p: 0.148, lo: 0.138, hi: 0.16 },
      { year: 2024, group: 'sex', level: 'male', p: 0.084, lo: 0.042, hi: 0.164 },
      { year: 2024, group: 'sex', level: 'female', p: 0.216, lo: 0.2, hi: 0.23 },
    ], [], [
      { year: 2024, group: 'sex', levels: ['male', 'female'], overall_significant: true, vs_overall: { diff: [-0.064, 0.068], p_value: [0.04, 0.001] } },
    ])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': data })
    renderAt('/explore/teen/mde_py?compare=sex')
    const sex = within(await screen.findByRole('table', { name: 'By sex' }))
    const number = (name: RegExp) => within(sex.getByRole('row', { name })).getByRole('button')
    expect(number(/^Male/)).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(number(/^Male/))
    expect(number(/^Male/)).toHaveAttribute('aria-expanded', 'true')
    const detail = document.getElementById(number(/^Male/).getAttribute('aria-controls')!)!
    // Male is Lower though its bar crosses the line; the row doesn't go into that.
    expect(detail).toHaveTextContent(/^8\.4%, 95% confidence interval 4\.2% to 16\.4%$/)
    // Anywhere in the row will do, and the other row closes.
    fireEvent.click(sex.getByRole('rowheader', { name: 'Female' }))
    expect(number(/^Male/)).toHaveAttribute('aria-expanded', 'false')
    expect(document.querySelectorAll('[data-detail]')).toHaveLength(1)
    expect(document.querySelector('[data-detail="female"]')).toHaveTextContent(/^21\.6%, 95% confidence interval 20\.0% to 23\.0%$/)
    fireEvent.click(number(/^Female/))
    expect(document.querySelectorAll('[data-detail]')).toHaveLength(0)
  })
  it('on a touch screen opens why a number is missing under its row, like the numbers', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query !== '(pointer: fine)', addEventListener: () => {}, removeEventListener: () => {} }))
    const data = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [
      { year: 2024, p: 0.148, lo: 0.138, hi: 0.16 },
      { year: 2024, group: 'sex', level: 'male', p: null, reason: 'estimate is too imprecise' },
      { year: 2024, group: 'sex', level: 'female', p: 0.216, lo: 0.2, hi: 0.23 },
    ])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': data })
    renderAt('/explore/teen/mde_py?compare=sex')
    const sex = within(await screen.findByRole('table', { name: 'By sex' }))
    const button = sex.getByRole('button', { name: 'Not shown' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(sex.queryByRole('tooltip', { hidden: true })).not.toBeInTheDocument()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    const detail = document.getElementById(button.getAttribute('aria-controls')!)!
    expect(detail).toHaveTextContent(/^This estimate is too imprecise to report reliably\.$/)
    expect(sex.getByRole('row', { name: /^Male/ }).nextElementSibling).toBe(detail)
    // One row at a time, whichever kind, and anywhere in the row will do.
    fireEvent.click(sex.getByRole('rowheader', { name: 'Female' }))
    expect(document.querySelectorAll('[data-detail]')).toHaveLength(1)
    fireEvent.click(sex.getByRole('rowheader', { name: 'Male' }))
    expect(document.querySelector('[data-detail="male"]')).toBeInTheDocument()
    fireEvent.click(button)
    expect(document.querySelectorAll('[data-detail]')).toHaveLength(0)
  })
  it('offers nine groups for young adults', async () => {
    mockData({ 'catalog.json': catalog, 'estimates/young_adult/mde_py.json': flatShard('young_adult', 'mde_py') })
    renderAt('/explore/young_adult/mde_py?compare=education')
    expect(await screen.findByRole('table', { name: 'By education' })).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(9)
    expect(screen.queryByRole('cell', { name: /^(Higher|Lower)$/ })).not.toBeInTheDocument()
  })
  it('gives one decimal when a row rounds to the same number as everyone but is Higher or Lower', async () => {
    const close = makeShard('teen', 'mde_py', [2021, 2022, 2023, 2024], [
      { year: 2024, p: 0.476, lo: 0.46, hi: 0.49 },
      { year: 2024, group: 'sex', level: 'female', p: 0.484, lo: 0.47, hi: 0.5 },
      { year: 2024, group: 'sex', level: 'male', p: 0.46, lo: 0.44, hi: 0.48 },
    ], [], [
      { year: 2024, group: 'sex', levels: ['male', 'female'], overall_significant: true, vs_overall: { diff: [-0.016, 0.008], p_value: [0.2, 0.01] } },
    ])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_py.json': close })
    renderAt('/explore/teen/mde_py')
    const sex = within(await screen.findByRole('table', { name: 'By sex' }))
    expect(sex.getByRole('row', { name: /^Female/ })).toHaveTextContent(/48\.4%.*Higher/)
    expect(sex.getByRole('row', { name: /^Male/ })).toHaveTextContent(/46%.*Similar/)
    expect(sex.getByRole('row', { name: /^All teens/ })).toHaveTextContent('47.6%')
  })
  it('says who a restricted measure is about in the card and above the charts, and not again in between', async () => {
    const treatment = makeShard('teen', 'mde_any_treatment', [2021, 2022, 2023, 2024], [
      { year: 2021, p: 0.41, lo: 0.37, hi: 0.45 },
      { year: 2024, p: 0.52, lo: 0.48, hi: 0.56 },
    ], [{ yearA: 2021, yearB: 2024, diff: 0.11, p: 0.001 }])
    mockData({ 'catalog.json': catalog, 'estimates/teen/mde_any_treatment.json': treatment })
    renderAt('/explore/teen/mde_any_treatment')
    const card = within(await screen.findByRole('article', { name: 'Estimate' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Treatment or medication for depression$/)
    // The tab is seen without the page, so its title is the full one.
    expect(document.title).toMatch(/^Treatment or medication for depression \(teens with a past-year major depressive episode\)/)
    expect(card.getByTestId('estimate-of')).toHaveTextContent('of teens ages 12–17 who had a major depressive episode in the past year · 2024')
    expect(card.getByText('52% of these teens got treatment or medication for depression in the past year.')).toBeInTheDocument()
    // Above the charts the long phrase is said once; the row and the column use short names.
    expect(screen.getByText('Everyone in this measure had a major depressive episode in the past year.')).toBeInTheDocument()
    expect(screen.getAllByRole('row', { name: /^Everyone in this measure/ })[0]).toHaveTextContent('52%')
    expect(screen.getAllByRole('columnheader', { name: 'vs. everyone' }).length).toBeGreaterThan(0)
  })
})
