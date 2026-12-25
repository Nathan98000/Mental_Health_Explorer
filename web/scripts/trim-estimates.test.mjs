import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { trimEstimates } from './trim-estimates.mjs'

// Vitest runs from web/, so the committed data is one level up.
const full = JSON.parse(readFileSync(resolve(process.cwd(), '../data/estimates/teen/mde_py.json'), 'utf8'))
const site = trimEstimates(full)

describe('trimEstimates', () => {
  it('keeps every single-year number for everyone and for each group, unchanged', () => {
    const rows = full.cells.year_set.flatMap((set, i) => (/^\d+$/.test(set) && full.cells.group2[i] === null ? [i] : []))
    expect(site.cells.year).toEqual(rows.map((i) => Number(full.cells.year_set[i])))
    for (const column of ['group', 'level', 'p', 'lo', 'hi', 'suppressed', 'reason']) expect(site.cells[column], column).toEqual(rows.map((i) => full.cells[column][i]))
    // Everyone and, in each year, all levels of the teens' eight groups.
    expect(site.cells.group.filter((g) => g === null)).toHaveLength(4)
    expect(new Set(site.cells.group).size).toBe(9)
  })
  it('keeps the tests between years for everyone, and each single year\'s group tests', () => {
    const last = site.trend_tests.year_a.findIndex((a, i) => a === 2021 && site.trend_tests.year_b[i] === 2024)
    const same = full.trend_tests.group.findIndex((g, i) => g === null && full.trend_tests.year_a[i] === 2021 && full.trend_tests.year_b[i] === 2024)
    expect([site.trend_tests.diff[last], site.trend_tests.p_value[last]]).toEqual([full.trend_tests.diff[same], full.trend_tests.p_value[same]])
    expect(site.trend_tests.diff).toHaveLength(6)
    const sex = full.group_tests.find((t) => t.year_set === '2024' && t.group === 'sex')
    expect(site.group_tests.find((t) => t.year === 2024 && t.group === 'sex')).toEqual({ year: 2024, group: 'sex', levels: sex.levels, overall_significant: sex.overall_significant, vs_overall: sex.vs_overall })
    expect(site.group_tests).toHaveLength(32)
  })
})
