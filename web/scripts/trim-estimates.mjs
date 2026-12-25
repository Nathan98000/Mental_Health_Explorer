/**
 * The part of a committed estimate file (data/schema/estimates.schema.json) that the site reads. The full file also has pooled
 * years, two-way breakdowns, standard errors, population totals and tests no page shows, and is about seven times larger.
 */
export function trimEstimates(doc) {
  const years = new Set(doc.years.map(String))
  const pick = (table, columns, rows) => Object.fromEntries(columns.map((name) => [name, rows.map((i) => table[name][i])]))
  const { cells, trend_tests: trends } = doc
  const kept = cells.year_set.flatMap((set, i) => (years.has(set) && cells.group2[i] === null ? [i] : []))
  const everyone = trends.group.flatMap((group, i) => (group === null ? [i] : []))
  return {
    cohort: doc.cohort,
    indicator: doc.indicator,
    years: doc.years,
    cells: { year: kept.map((i) => Number(cells.year_set[i])), ...pick(cells, ['group', 'level', 'p', 'lo', 'hi', 'suppressed', 'reason'], kept) },
    trend_tests: pick(trends, ['year_a', 'year_b', 'diff', 'p_value'], everyone),
    group_tests: doc.group_tests
      .filter((test) => years.has(test.year_set))
      .map(({ year_set, group, levels, overall_significant, vs_overall }) => ({ year: Number(year_set), group, levels, overall_significant, vs_overall })),
  }
}
