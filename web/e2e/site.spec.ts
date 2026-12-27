import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Screenshots of every page go to E2E_SCREENSHOT_DIR when it is set.
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR ?? resolve('test-results/screenshots')

const ROUTES = [
  { name: 'overview', path: '' },
  { name: 'overview-young-adult', path: '?cohort=young_adult' },
  { name: 'explore-teen-mde-groups', path: 'explore/teen/mde_py?compare=sex,race_ethnicity,family_income' },
  { name: 'explore-young-adult-spd', path: 'explore/young_adult/spd_py' },
  { name: 'trends-teen-suicide-by-sex', path: 'trends/teen/suicide_thoughts?split=sex' },
  { name: 'trends-teen-vaping', path: 'trends/teen/nicotine_vape_py' },
  { name: 'methods', path: 'methods' },
]

/** Saves the page's chart, and gives the texts drawn on it: the image is drawn from this markup, caught on its way to the canvas. */
async function downloadedChart(page: Page): Promise<{ filename: string; width: number; texts: string[]; markup: string }> {
  await page.evaluate(() => {
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value: string) {
        if (value.startsWith('data:image/svg+xml')) (window as unknown as { chartMarkup: string }).chartMarkup = decodeURIComponent(value.slice(value.indexOf(',') + 1))
        src.set!.call(this, value)
      },
    })
  })
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download chart (PNG)' }).click()])
  const png = readFileSync(await download.path())
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  const markup = await page.evaluate(() => (window as unknown as { chartMarkup: string }).chartMarkup)
  return { filename: download.suggestedFilename(), width: png.readUInt32BE(16), texts: [...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]), markup }
}

/** On phones the filters sit in a collapsed <details>; open it so the controls can be used. */
async function openFilters(page: Page) {
  const summary = page.getByTestId('filters-summary')
  if (await summary.isVisible()) await summary.click()
}

/** On phones the groups to compare sit in a collapsed <details> of their own. */
async function openGroups(page: Page) {
  const summary = page.getByTestId('groups-summary')
  if (await summary.isVisible()) await summary.click()
}

/** Wait until every loading message has gone and the page has content. */
async function settled(page: Page) {
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /loading/i })).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join('; ')})`)).toEqual([])
}

/** Every element in main with its own text (svg text included) is at least 12 px, the type scale's minimum. */
async function expectMinimumTextSize(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()))
      .map((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), text: `${el.tagName.toLowerCase()}: ${el.textContent?.trim().slice(0, 40)}` }))
      .filter((d) => d.size < 12)
      .map((d) => `${d.text} (${d.size}px)`),
  )
  expect(small).toEqual([])
}

/** Every visible link, button and summary in main is at least 24 × 24 px (WCAG 2.2, 2.5.8), except links set inline in running text. */
async function expectTargetSize(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('main a, main button, main summary')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') return false
        const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.parentElement?.closest('p, li, dd, aside')
        return !inline && (r.width < 24 || r.height < 24)
      })
      .map((el) => {
        const r = el.getBoundingClientRect()
        return `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`
      }),
  )
  expect(small).toEqual([])
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0)
}

/** Heights of the visible body rows in the group comparison. */
async function comparisonRowHeights(page: Page, selector = 'section[aria-labelledby="compare-groups"] tbody tr'): Promise<number[]> {
  return page.locator(selector).evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height).filter((h) => h > 0))
}

test.beforeAll(() => mkdirSync(SCREENSHOT_DIR, { recursive: true }))

for (const route of ROUTES) {
  test(`${route.name}: loads, passes axe, fits the viewport and has targets of 24 px or more`, async ({ page }, testInfo) => {
    await page.goto(route.path)
    await settled(page)
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
    await expectMinimumTextSize(page)
    await expectTargetSize(page)
    if (testInfo.project.name.startsWith('mobile')) {
      await page.setViewportSize({ width: 360, height: 780 })
      await expectNoHorizontalScroll(page)
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, `${route.name}--${testInfo.project.name}.png`), fullPage: true })
  })
}

test('every card on the overview opens its measure on Trends', async ({ page }) => {
  for (const cohort of ['teen', 'young_adult']) {
    await page.goto(`?cohort=${cohort}`)
    const links = page.getByRole('listitem').filter({ has: page.getByTestId('tile-value') }).getByRole('link')
    await expect(links).toHaveCount(6)
    const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    expect(hrefs.filter((href) => !href?.includes(`/trends/${cohort}/`))).toEqual([])
    await links.last().click()
    await expect(page).toHaveURL(new RegExp(`${hrefs[5]}$`))
    await expect(page.getByTestId('trend-chart').locator('circle').first()).toBeVisible()
  }
})

test('the overview gives the latest number and says which way it went', async ({ page }) => {
  await page.goto('')
  await settled(page)
  await expect(page).toHaveTitle('Youth Mental Health Explorer')
  const tile = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('link', { name }) })
  const depression = tile('Major depressive episode in the past year')
  await expect(depression.getByTestId('tile-value')).toHaveText('15%')
  await expect(depression.locator('[data-change="fell"]')).toContainText('Down from 21% in 2021')
  const treatment = tile('Treatment or medication for depression')
  await expect(treatment.getByTestId('tile-value')).toHaveText('52%')
  await expect(treatment.locator('[data-change="rose"]')).toContainText('Up from 42% in 2021')
  await expect(treatment).toContainText('who had a major depressive episode in the past year (2024)')
})

test('the overview shows a number on the first screen, high up on a laptop', async ({ page }, testInfo) => {
  await page.goto('')
  await settled(page)
  const number = await page.getByTestId('tile-value').first().evaluate((el) => el.getBoundingClientRect())
  if (testInfo.project.name.startsWith('mobile')) {
    expect(number.top).toBeLessThan(page.viewportSize()!.height)
  } else {
    expect(number.bottom).toBeLessThan(600)
    // The header is on one row.
    expect(await page.getByRole('banner').evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(90)
  }
})

test('the explorer shows the value from the committed shard and survives a reload', async ({ page }) => {
  const shard = JSON.parse(readFileSync(resolve('../data/estimates/teen/mde_py.json'), 'utf8')) as {
    cells: { year_set: string[]; group: (string | null)[]; level: (string | null)[]; group2: (string | null)[]; p: (number | null)[] }
  }
  const c = shard.cells
  const i = c.year_set.findIndex((y, k) => y === '2024' && c.group[k] === null && c.group2[k] === null)
  expect(i).toBeGreaterThanOrEqual(0)
  // The site's one rounding rule (lib/format.ts formatShare): whole percents from 9.95% up, one decimal below.
  const v = (c.p[i] as number) * 100
  const expected = `${v.toFixed(v >= 9.95 ? 0 : 1)}%`

  await page.goto('explore/teen/mde_py?compare=metro')
  await settled(page)
  await expect(page.getByTestId('estimate-value')).toHaveText(expected)
  await expect(page).toHaveTitle(/Major depressive episode in the past year/)

  await page.reload()
  await settled(page)
  await expect(page.getByTestId('estimate-value')).toHaveText(expected)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Major depressive episode in the past year')
  await openGroups(page)
  await expect(page.getByRole('checkbox', { name: 'Where they live' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Sex' })).not.toBeChecked()
})

test('a measure is chosen by topic, and the list closes again on phones', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile')
  await page.goto('explore/teen/mde_py?compare=sex')
  await settled(page)
  await openFilters(page)
  await page.getByRole('button', { name: 'Substance use' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Major depressive episode in the past year')
  const link = page.getByRole('link', { name: 'Marijuana use in the past month' })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/explore\/teen\/marijuana_pm\?compare=sex$/)
  await settled(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marijuana use in the past month')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  if (mobile) {
    await expect(link).toBeHidden()
  } else {
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(link).toBeFocused()
  }
})

test('ticking a group adds its chart and the URL, and Back leaves the page', async ({ page }) => {
  await page.goto('')
  await settled(page)
  await page.goto('explore/teen/mde_py')
  await settled(page)
  await expect(page.locator('[data-comparison]')).toHaveCount(2)
  await openGroups(page)
  await page.getByRole('checkbox', { name: 'Health insurance' }).check()
  await expect(page).toHaveURL(/\?compare=age_band,sex,insurance$/)
  await expect(page.locator('[data-comparison]')).toHaveCount(3)
  await page.getByRole('checkbox', { name: 'Age', exact: true }).uncheck()
  await expect(page.getByRole('table', { name: 'By age' })).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/\/Mental_Health_Explorer\/$/)
})

test('a measure that is not available for 2024 points to Trends', async ({ page }) => {
  await page.goto('explore/teen/mh_treatment')
  await settled(page)
  await page.getByRole('link', { name: /^See 2022–2023 on the Trends page/ }).click()
  await expect(page).toHaveURL(/\/trends\/teen\/mh_treatment$/)
  await settled(page)
  await expect(page.getByRole('link', { name: /compare groups|Explore page/ })).toHaveCount(0)
})

test('an unknown measure opens the default one, with a notice above the title', async ({ page }) => {
  await page.goto('explore/teen/not_a_measure')
  await expect(page).toHaveURL(/\/explore\/teen\/mde_py$/)
  await settled(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Major depressive episode in the past year')
  const notice = page.getByTestId('notices')
  await expect(notice).toContainText("We couldn't find that measure")
  expect(await notice.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('h1') as Node) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true)
})

test('the vaping trend starts in 2022 and says 2021 is not available', async ({ page }) => {
  await page.goto('trends/teen/nicotine_vape_py')
  await settled(page)
  await expect(page.getByText('Not available in 2021.')).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('were added in 2022')
  const chart = page.getByRole('img', { name: 'Nicotine vaping in the past year: Teens ages 12–17, 2022–2024' })
  await expect(chart).toBeVisible()
  expect(await chart.locator('[data-year]').evaluateAll((els) => els.map((el) => el.getAttribute('data-year')))).toEqual(['2022', '2023', '2024'])
})

test('the teen suicide trend says the questions moved in 2022, and not how unsure answers are counted', async ({ page }) => {
  await page.goto('trends/teen/suicide_thoughts?split=sex')
  await settled(page)
  await expect(page.getByRole('listitem').filter({ hasText: 'Beginning in 2022' })).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('not sure')
})

test('Trends is the measure, its choices and the chart on the first screen, with one button in it', async ({ page }) => {
  for (const path of ['trends/teen/mde_py', 'trends/teen/suicide_thoughts?split=sex']) {
    await page.goto(path)
    await settled(page)
    const chart = page.locator('[data-testid="trend-chart"] svg')
    expect(await chart.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(page.viewportSize()!.height)
    await expect(page.locator('figure').getByRole('button')).toHaveText(['Download chart (PNG)'])
    // The one table is the chart's own numbers, for screen readers.
    const table = page.getByRole('main').getByRole('table')
    await expect(table).toHaveCount(1)
    expect(await table.locator('..').evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1)
  }
})

test('Trends draws every group in one chart, and no label covers another', async ({ page }, testInfo) => {
  for (const split of ['family_income', 'poverty', 'sex']) {
    await page.goto(`trends/teen/mde_py?split=${split}`)
    await settled(page)
    const chart = page.locator('[data-testid="trend-chart"] svg')
    await expect(chart).toHaveCount(1)
    const labels = await chart.locator('text').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right, top: r.top + 2, bottom: r.bottom - 2 })))
    expect(labels.length).toBeGreaterThan(7)
    const touching = labels.filter((a, i) => labels.some((b, j) => i !== j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))
    expect(touching).toEqual([])
    await expect(page.locator('figure')).not.toContainText(/95%|confidence/)
    // Names stand beside the lines, or in the key on a phone.
    const names = await (testInfo.project.name.startsWith('mobile') ? page.getByRole('list', { name: 'Key' }) : chart).textContent()
    for (const name of { family_income: ['$50,000–$74,999', '$75,000 or more'], poverty: ['Below the poverty line'], sex: ['Male', 'Female'] }[split]!) expect(names!.replace(/\s/g, '')).toContain(name.replace(/\s/g, ''))
    await expectNoHorizontalScroll(page)
  }
})

test('pointing at a dot, or tapping it, gives the exact estimate', async ({ page }, testInfo) => {
  await page.goto('trends/teen/mde_py')
  await settled(page)
  const dot = page.locator('[data-testid="trend-chart"] svg circle').last()
  await dot.scrollIntoViewIfNeeded()
  if (testInfo.project.name.startsWith('mobile')) await dot.tap()
  else await dot.hover()
  const tip = page.getByTestId('trend-tip')
  await expect(tip).toHaveText('2024: 14.8%')
  await expectNoHorizontalScroll(page)
  if (testInfo.project.name.startsWith('mobile')) await page.getByRole('heading', { level: 1 }).tap()
  else await page.getByRole('heading', { level: 1 }).hover()
  await expect(tip).toHaveCount(0)
})

test('scrolling past a trend chart does not open or fade anything', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'touch')
  for (const path of ['trends/teen/mde_py', 'trends/teen/mde_py?split=family_income']) {
    await page.goto(path)
    await settled(page)
    const chart = page.getByTestId('trend-chart')
    const box = (await chart.boundingBox())!
    const finger = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: box.x + 150, y }] })
    const from = box.y + 100
    await touch('touchStart', from)
    for (let i = 1; i <= 12; i++) await touch('touchMove', from - i * 18)
    await touch('touchEnd')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
    await expect(page.getByTestId('trend-tip')).toHaveCount(0)
    expect(await chart.locator('[data-group]').evaluateAll((els) => els.map((el) => el.getAttribute('opacity')))).not.toContain('0.2')
  }
})

test('on phones choosing a year gives every group its number, and the years are big enough to tap', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  // The narrowest phones too, where the years once ran together.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('trends/teen/mde_py?split=family_income')
    await settled(page)
    const key = page.getByRole('list', { name: 'Key' })
    await expect(key.getByRole('listitem')).toHaveText([/^\$50,000–\$74,999\s*16\.5%$/, /^\$20,000–\$49,999\s*15\.0%$/, /^\$75,000 or more\s*14\.7%$/, /^Less than \$20,000\s*13\.3%$/])
    const years = page.getByRole('group', { name: 'Year' }).locator('label')
    const boxes = await years.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right, height: r.height, width: r.width })))
    expect(boxes).toHaveLength(4)
    for (const [i, box] of boxes.entries()) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.5)
    }
    await years.filter({ hasText: '2022' }).tap()
    await expect(page.getByTestId('key-year')).toHaveText('2022')
    await expect(key).toContainText('23.2%')
    // Anywhere above a year does the same.
    await page.locator('[data-testid="trend-chart"] circle[data-year="2021"]').first().tap()
    await expect(page.getByRole('radio', { name: '2021' })).toBeChecked()
    await expect(page.getByTestId('trend-tip')).toHaveCount(0)
    for (const target of [page.getByRole('button', { name: 'Download chart (PNG)' }), page.getByLabel('Split by')]) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expectNoHorizontalScroll(page)
    await expectNoAxeViolations(page)
    await expectTargetSize(page)
  }
})

test('a phone on its side keeps the menus folded, so the charts come soon', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  await page.setViewportSize({ width: 844, height: 390 })
  const top = (selector: string) => page.locator(selector).first().evaluate((el) => (el.getBoundingClientRect().top + window.scrollY) / window.innerHeight)
  await page.goto('trends/teen/mde_py?split=family_income')
  await settled(page)
  await expect(page.getByTestId('filters-summary')).toBeVisible()
  expect(await top('[data-testid="trend-chart"]')).toBeLessThan(1)
  await expectNoHorizontalScroll(page)
  await page.goto('explore/teen/mde_py')
  await settled(page)
  await expect(page.getByTestId('groups-summary')).toBeVisible()
  expect(await top('[data-comparison]')).toBeLessThan(2.2)
  // The charts are as wide as the box above them, and still say that a row can be tapped.
  const right = (selector: string) => page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().right)
  expect(Math.abs((await right('[data-comparison]')) - (await right('details:has([data-testid="groups-summary"])')))).toBeLessThanOrEqual(1)
  await expect(page.getByText('Tap a row for exact numbers.')).toBeVisible()
  await expectNoHorizontalScroll(page)
  await expectNoAxeViolations(page)
})

test('a suppressed group says "Not shown" and why', async ({ page }, testInfo) => {
  await page.goto('explore/teen/suicide_plan?compare=race_ethnicity')
  await settled(page)
  const row = page.locator('[data-level="nhopi"]')
  await expect(row).toContainText('Not shown')
  const button = row.getByRole('button', { name: 'Not shown' })
  const mobile = testInfo.project.name.startsWith('mobile')
  if (mobile) await button.tap()
  else await button.hover()
  const note = mobile ? page.locator('[data-detail="nhopi"]') : row.getByRole('tooltip')
  await expect(note).toBeVisible()
  await expect(note).toContainText('Everyone surveyed in this group gave the same answer')
  await expectNoAxeViolations(page)
})

test('a measure of only some teens says who they are, and which groups differ from them', async ({ page }) => {
  await page.goto('explore/teen/mde_any_treatment')
  await settled(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Treatment or medication for depression')
  await expect(page.getByTestId('estimate-of')).toContainText('who had a major depressive episode in the past year')
  // The picture is seen without the page, so it names them in its title.
  const { markup } = await downloadedChart(page)
  expect(markup).toContain('past-year major depressive')
  await expect(page.getByRole('row', { name: /^Male/ })).toContainText('Lower')
  await expect(page.getByRole('row', { name: /^Female/ })).toContainText('Higher')
})

test('on phones the group comparison is readable and fits, and the measures are wide', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  await page.goto('explore/teen/mde_py')
  await settled(page)
  const size = await page.locator('[data-group-label]').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(size).toBeGreaterThanOrEqual(14)
  await expectNoHorizontalScroll(page)
  await openFilters(page)
  const box = await page.getByRole('link', { name: 'Made a suicide plan in the past year' }).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { width: r.width, height: r.height }
  })
  expect(box.width).toBeGreaterThanOrEqual(300)
  expect(box.height).toBeGreaterThanOrEqual(36)
  await expectNoAxeViolations(page)
  await expectTargetSize(page)
})

test('a downloaded chart carries its titles, the source and the credit, and no 988 note', async ({ page }) => {
  await page.goto('trends/young_adult/suicide_thoughts')
  await settled(page)
  const { filename, texts, markup } = await downloadedChart(page)
  expect(filename).toBe('young-adult-suicide-thoughts-trend.png')
  expect(texts.join(' ')).not.toMatch(/988|struggling/)
  expect(texts.join(' ')).not.toMatch(/95%|confidence/)
  // The titles are the page's own: no wording about what went up or down.
  // On a phone's narrower image they may take two lines.
  const lines = (kind: string) => [...markup.matchAll(new RegExp(`<text[^>]*data-export-${kind}=""[^>]*>([^<]*)</text>`, 'g'))].map((m) => m[1]).join(' ')
  expect(lines('title')).toBe('Seriously thought about suicide in the past year')
  expect(lines('subtitle')).toBe('Young adults ages 18–25, 2021–2024')
  expect([lines('title'), lines('subtitle')]).toEqual([await page.getByRole('heading', { level: 1 }).textContent(), await page.locator('figure').getByRole('heading').textContent()])
  expect(texts.join(' ')).not.toMatch(/\b(fell|rose|up from|down from|no clear change)\b/i)
  expect(texts.slice(-2)).toEqual(['Source: SAMHSA, National Survey on Drug Use and Health (NSDUH)', 'Chart by Nathan Nguyen, X: @NathanDNguyen'])
  expect(markup).not.toMatch(/github|localhost|Mental Health Explorer/i)
})

test('choosing a measure on Trends keeps the split', async ({ page }) => {
  await page.goto('trends/teen/nicotine_vape_py?split=sex')
  await settled(page)
  await openFilters(page)
  await page.getByRole('link', { name: 'Marijuana use in the past year' }).click()
  await expect(page).toHaveURL(/\/trends\/teen\/marijuana_py\?split=sex$/)
  await settled(page)
  await expect(page.getByRole('img', { name: 'Marijuana use in the past year: Teens ages 12–17, by sex, 2021–2024' })).toBeVisible()
})

test('Trends offers splits beside the chart, or above it on a phone', async ({ page }, testInfo) => {
  await page.goto('trends/teen/mde_py')
  await settled(page)
  const figure = page.locator('figure')
  if (testInfo.project.name.startsWith('mobile')) {
    await page.getByLabel('Split by').selectOption('Where they live')
    const [menu, chart] = [await page.getByLabel('Split by').boundingBox(), await figure.boundingBox()]
    expect(menu!.y + menu!.height).toBeLessThan(chart!.y)
  } else {
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await page.getByRole('radio', { name: 'Where they live' }).check()
    const [list, chart] = [await page.getByRole('group', { name: 'Split by' }).boundingBox(), await figure.boundingBox()]
    expect(list!.x + list!.width).toBeLessThan(chart!.x)
    expect(chart!.width).toBeLessThan(800)
  }
  await expect(page).toHaveURL(/\?split=metro$/)
  await expect(figure.locator('[data-testid="trend-chart"] [data-group]')).toHaveCount(3)
})

test('Trends ends with About this measure, lined up with the chart', async ({ page }, testInfo) => {
  await page.goto('trends/teen/mde_any_treatment')
  await settled(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Treatment or medication for depression')
  const about = page.getByRole('region', { name: 'About this measure' })
  const definition = about.getByText(/^Among teens who had a major depressive episode/)
  await expect(definition).toBeVisible()
  // The heading over the chart says who the percentages are of, so no note repeats it.
  await expect(page.locator('figure').getByRole('heading')).toContainText('who had a major depressive episode in the past year')
  await expect(page.getByRole('main')).not.toContainText('Percentages are out of')
  await expect(page.locator('figure').getByRole('listitem')).toHaveCount(0)
  // The picture is seen without the page, so it keeps the full title.
  expect((await downloadedChart(page)).markup).toContain('past-year major depressive')
  if (!testInfo.project.name.startsWith('mobile')) {
    const card = (await page.locator('figure').locator('..').boundingBox())!
    expect(Math.abs((await definition.boundingBox())!.x - card.x)).toBeLessThanOrEqual(2)
  }
  // How the answers become an estimate is on Methods only.
  for (const path of ['trends/young_adult/ami_py', 'explore/young_adult/ami_py', 'trends/teen/difficulty_concentrating', 'explore/teen/difficulty_concentrating']) {
    await page.goto(path)
    await settled(page)
    await expect(about).toBeVisible()
    await expect(about.getByRole('listitem')).toHaveCount(0)
  }
})

test('every page has its own link preview, the home page too', async ({ request }) => {
  const preview = async (path: string) => {
    const html = await (await request.get(path)).text()
    const tag = (name: string) => [...html.matchAll(new RegExp(`<meta property="og:${name}" content="([^"]*)"`, 'g'))].map((m) => m[1])
    return { title: tag('title'), description: tag('description')[0], url: tag('url')[0] }
  }
  const home = await preview('./')
  expect(home.title).toEqual(['Youth Mental Health Explorer'])
  expect(home.url).toBe('https://nathan98000.github.io/Mental_Health_Explorer/')
  // With the final slash, as GitHub Pages redirects to.
  const trend = await preview('trends/teen/mde_any_treatment/')
  expect(trend.title).toHaveLength(1)
  expect(trend.description).toBe('Among U.S. teens ages 12–17 who had a major depressive episode in the past year, the share who got treatment or medication for depression in the past year, 2021 to 2024.')
  expect((await preview('methods/')).description).toMatch(/^Where the numbers come from, when a number is not shown/)
})

test('the site name stays on one line beside the menu', async ({ page }, testInfo) => {
  await page.goto('')
  await settled(page)
  const name = page.getByRole('banner').getByText('Youth Mental Health Explorer')
  for (const width of testInfo.project.name.startsWith('mobile') ? [360, 412] : [640, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await name.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)), String(width)).toBeLessThan(1.5)
    await expectNoHorizontalScroll(page)
  }
})

test('Methods ends with how to cite, folds the long parts and stays short', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith('mobile'), 'desktop layout')
  await page.goto('methods')
  await settled(page)
  await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', 'how-to-cite')
  expect(await page.evaluate(() => document.body.scrollHeight)).toBeLessThan(5500)
  const teens = page.locator('details[data-cohort="teen"]')
  await expect(teens.locator('tbody tr').first()).toBeHidden()
  await teens.locator('summary').click()
  await expect(teens.locator('tbody tr').first()).toBeVisible()
})

test('the explorer shows the number high on the page, as a picture of 100 people too', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith('mobile'), 'desktop layout')
  await page.goto('explore/teen/mde_py')
  await settled(page)
  const top = await page.getByTestId('estimate-value').evaluate((el) => el.getBoundingClientRect().top)
  expect(top).toBeLessThan(560)
  const picture = page.getByTestId('people-chart')
  // By role, so the hidden copy that the download is drawn from is not counted.
  const people = picture.getByRole('img', { name: 'Picture of 100 teens ages 12–17, with 15 colored in.' })
  await expect(people).toBeVisible()
  await expect(people.locator('[data-filled="true"]')).toHaveCount(15)
  // The picture is beside the number, not below it.
  expect(await picture.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(top)
})

test("the explorer's one download is the picture with its number", async ({ page }) => {
  await page.goto('explore/teen/suicide_thoughts')
  await settled(page)
  const { filename, texts, markup } = await downloadedChart(page)
  expect(filename).toBe('teen-suicide-thoughts-teens-ages-12-17.png')
  expect(markup.match(/data-filled="true"/g)).toHaveLength(10)
  expect(markup).not.toContain('var(')
  const text = texts.join(' ')
  expect(text).toContain('Share of U.S. teens ages 12–17 who seriously thought about suicide in the past year, 2024')
  expect(text).toContain('10%')
  expect(text).not.toMatch(/988|struggling/)
  expect(text).toMatch(/Source: SAMHSA, National Survey on Drug Use and Health \(NSDUH\) Chart by Nathan Nguyen, X: @NathanDNguyen$/)
  expect(markup).not.toMatch(/github|localhost|Mental Health Explorer/i)
})

test('navigation keeps the measure', async ({ page }) => {
  await page.goto('explore/teen/suicide_plan')
  await settled(page)
  // On phones the menu is closed, so the links are hidden but present.
  const nav = page.getByRole('navigation', { name: 'Main', includeHidden: true })
  expect(await nav.getByRole('link', { name: 'Trends', includeHidden: true }).getAttribute('href')).toMatch(/\/trends\/teen\/suicide_plan$/)
})

test('on phones the age-group toggle stays on one line', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone labels')
  await page.goto('')
  await settled(page)
  const toggle = page.getByRole('navigation', { name: 'Cohort' }).first()
  expect(await toggle.evaluate((el) => (el as HTMLElement).innerText)).toContain('Teens 12–17')
  const height = await toggle.evaluate((el) => el.getBoundingClientRect().height)
  expect(height).toBeLessThan(48)
})

test('the mobile menu is a disclosure', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'desktop shows the nav inline')
  await page.goto('')
  const button = page.getByRole('button', { name: 'Menu' })
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Methods' }).click()
  await expect(page).toHaveURL(/\/methods$/)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
})

test('the group comparison is compact: one heading per table and short rows', async ({ page }, testInfo) => {
  await page.goto('explore/teen/mde_py')
  await settled(page)
  await expect(page.getByRole('heading', { level: 3, name: 'By sex' })).toBeVisible()
  if (!testInfo.project.name.startsWith('mobile')) {
    const heights = await comparisonRowHeights(page)
    expect(heights.length).toBeGreaterThan(0)
    expect(Math.max(...heights)).toBeLessThanOrEqual(72)
    // The charts stand beside the choices instead of stretching across the page, and short labels leave no wide gap before the plot.
    const main = (await page.getByRole('main').boundingBox())!
    const chart = (await page.locator('[data-comparison="sex"]').boundingBox())!
    const choices = (await page.getByRole('group', { name: 'Choose one or more' }).boundingBox())!
    expect(chart.width).toBeLessThan(main.width * 0.75)
    expect(choices.x + choices.width).toBeLessThan(chart.x)
    // The definition below lines up with the charts.
    const definition = (await page.getByText(/^Felt depressed or lost interest or pleasure/).boundingBox())!
    expect(Math.abs(definition.x - chart.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(definition.width - chart.width)).toBeLessThanOrEqual(2)
    const label = (await page.locator('[data-comparison="sex"] [data-group-label]').first().boundingBox())!
    expect(label.width).toBeLessThan(120)
  }
})

test('on phones the group tables put the bar under the label and fit', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  await page.goto('explore/teen/mde_py?compare=race_ethnicity')
  await settled(page)
  const share = await page.locator('[data-group-label]').first().evaluate((el) => el.getBoundingClientRect().width / (el.closest('table') as HTMLElement).getBoundingClientRect().width)
  expect(share).toBeGreaterThanOrEqual(0.45)
  const heights = await comparisonRowHeights(page, 'table[data-group="race_ethnicity"] tr')
  expect(heights.length).toBeGreaterThan(0)
  expect(Math.max(...heights)).toBeLessThanOrEqual(96)
  await expectNoHorizontalScroll(page)
})

test('on phones the numbers stand at the right edge and never run into each other', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  for (const { width, text } of [{ width: 390, text: 100 }, { width: 360, text: 115 }, { width: 320, text: 100 }, { width: 390, text: 150 }]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('explore/teen/mde_any_treatment?compare=race_ethnicity,poverty')
    await settled(page)
    await page.evaluate((size) => { document.documentElement.style.fontSize = `${size}%` }, text)
    const rows = await page.locator('[data-comparison="poverty"] tr[data-level]').evaluateAll((trs) =>
      trs.map((tr) => {
        const box = (el: Element) => {
          // The text on screen: not what is only there for screen readers.
          const rects = [...el.querySelectorAll('*'), el]
            .filter((e) => !e.closest('.sr-only'))
            .flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE))
            .flatMap((n) => {
              const range = document.createRange()
              range.selectNode(n)
              return [...range.getClientRects()]
            })
          return { left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)) }
        }
        const cells = [...tr.children].filter((c) => getComputedStyle(c).display !== 'none').map(box)
        return { cells, edge: tr.closest('table')!.getBoundingClientRect().right }
      }),
    )
    expect(rows).toHaveLength(3)
    for (const { cells: [label, estimate, versus], edge } of rows) {
      expect(label.right, `${width}px at ${text}%`).toBeLessThan(estimate.left)
      expect(estimate.right, `${width}px at ${text}%`).toBeLessThan(versus.left)
      expect(Math.abs(versus.right - edge)).toBeLessThanOrEqual(1)
    }
    await expectNoHorizontalScroll(page)
  }
})

test('on phones one key stays in view, and everyone has a row in the first chart only', async ({ page }, testInfo) => {
  await page.goto('explore/teen/mde_py?compare=age_band,sex,race_ethnicity')
  await settled(page)
  const mobile = testInfo.project.name.startsWith('mobile')
  await expect(page.locator('tr[data-overall]:visible')).toHaveCount(mobile ? 1 : 3)
  if (!mobile) return
  await page.locator('[data-comparison="race_ethnicity"] tr[data-level="asian"]').scrollIntoViewIfNeeded()
  await page.locator('[data-comparison="race_ethnicity"]').evaluate((el) => el.scrollIntoView())
  const key = page.getByRole('list', { name: 'Key' })
  await expect(key).toBeInViewport({ ratio: 1 })
  await expect(key).toContainText('All teens, 15%')
  // The chart scrolls to just below it.
  const [keyBox, chart] = [(await key.boundingBox())!, (await page.locator('[data-comparison="race_ethnicity"]').boundingBox())!]
  expect(chart.y).toBeGreaterThanOrEqual(keyBox.y + keyBox.height)
  // "non-Hispanic" is said once.
  await expect(page.getByText('All except Hispanic or Latino are non-Hispanic.')).toBeVisible()
})

test('on phones the group choices are big enough to tap and lead to the new chart', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout')
  await page.goto('explore/teen/mde_py')
  await settled(page)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByTestId('groups-summary')).toContainText('Age, Sex')
  await openGroups(page)
  const heights = await page.getByRole('group', { name: 'Choose one or more' }).locator('label').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))
  expect(heights).toHaveLength(8)
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  await page.getByRole('checkbox', { name: 'Parents in the home' }).tap()
  await expect(page.getByTestId('groups-summary')).toContainText('Age, Sex, Parents in the home')
  await page.getByRole('button', { name: 'Chart added below: parents in the home' }).tap()
  await expect(page.getByRole('heading', { name: 'By parents in the home' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('heading', { name: 'By parents in the home' })).toBeFocused()
  await expectNoAxeViolations(page)
})

test('choosing a row, by its bar or from the keyboard, gives its exact interval', async ({ page }, testInfo) => {
  await page.goto('explore/teen/mde_py?compare=race_ethnicity')
  await settled(page)
  const detail = page.locator('[data-detail]')
  await expect(detail).toHaveCount(0)
  if (testInfo.project.name.startsWith('mobile')) {
    // The bar's own row, under the label.
    await page.locator('tr[data-level="aian"] + tr').tap()
  } else {
    await page.locator('tr[data-level="aian"]').getByRole('button').press('Enter')
  }
  await expect(detail).toHaveCount(1)
  await expect(detail).toHaveText('8.4%, 95% confidence interval 4.2% to 16.4%')
  await expectNoHorizontalScroll(page)
  await expectNoAxeViolations(page)
  await expectTargetSize(page)
})

test('chart scales fit the data instead of starting at zero', async ({ page }) => {
  await page.goto('explore/teen/parents_proud')
  await settled(page)
  const axis = (await page.locator('[data-axis]').first().getAttribute('data-axis'))!.split('-').map(Number)
  expect(axis[0]).toBeGreaterThanOrEqual(50)
  await page.goto('trends/teen/parents_proud')
  await settled(page)
  const chart = page.locator('[data-testid="trend-chart"] svg')
  await expect(chart).toBeVisible()
  await expect(chart.getByText('0%', { exact: true })).toHaveCount(0)
})

test('on touch screens "Not shown" opens under its own row and covers no other', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'touch screen')
  for (const size of [{ width: 390, height: 844 }, { width: 320, height: 640 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size)
    await page.goto('explore/teen/suicide_plan?compare=race_ethnicity')
    await settled(page)
    // Anywhere in the row will do.
    await page.locator('tr[data-level="nhopi"] th').tap()
    const [row, note, next] = await Promise.all(['tr[data-level="nhopi"]', '[data-detail="nhopi"]', 'tr[data-level="asian"]'].map(async (s) => (await page.locator(s).boundingBox())!))
    expect(note.y, `${size.width}px`).toBeGreaterThanOrEqual(row.y + row.height - 1)
    expect(next.y, `${size.width}px`).toBeGreaterThanOrEqual(note.y + note.height - 1)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await expectNoHorizontalScroll(page)
    await expectTargetSize(page)
    await page.getByRole('button', { name: 'Not shown' }).tap()
    await expect(page.locator('[data-detail]')).toHaveCount(0)
  }
})

test('a chart downloads as a wide picture on a laptop and a narrow one on a phone, with every group named', async ({ page }, testInfo) => {
  await page.goto('trends/teen/mde_py?split=family_income')
  await settled(page)
  const { width, texts } = await downloadedChart(page)
  // Narrow enough to be read at the width of the phone that saved it.
  expect(width).toBe(2 * ((testInfo.project.name.startsWith('mobile') ? 440 : 860) + 24))
  for (const group of ['Less than $20,000', '$20,000–$49,999', '$50,000–$74,999', '$75,000 or more']) expect(texts).toContain(group)
})

test('Methods explains itself with pictures, and its table fits the screen', async ({ page }) => {
  await page.goto('methods')
  await settled(page)
  const short = page.getByRole('note', { name: 'In short' })
  await expect(short.locator('svg')).toHaveCount(3)
  // Set apart by its background.
  expect(await short.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toMatch(/transparent|rgba\(0, 0, 0, 0\)/)
  // A drawing in every section that used to be only text.
  for (const id of ['data-source', 'suppression', 'validation']) {
    expect(await page.locator(`section[aria-labelledby="${id}"] svg`).count(), id).toBeGreaterThan(0)
  }
  await page.getByText('Show the table').click()
  const table = page.getByRole('table', { name: 'Years each measure is available' })
  await expect(table.getByRole('columnheader', { name: 'Age group' })).toBeVisible()
  await expect(table.getByRole('columnheader', { name: '2024' })).toBeInViewport({ ratio: 1 })
})
