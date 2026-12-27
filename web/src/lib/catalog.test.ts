import { readCatalog } from '../test/fixtures'
import { findIndicator, indicatorsByTopic, levelsFor, onExplore, shortLabel, universeClause, withUniverse } from './catalog'

const catalog = readCatalog()

describe('withUniverse', () => {
  it('appends the denominator clause of a restricted measure and leaves everyone alone', () => {
    const treatment = findIndicator(catalog, 'teen', 'mde_any_treatment')!
    expect(treatment.universe_phrase).toBe('who had a major depressive episode in the past year')
    expect(withUniverse('teens ages 12–17', treatment)).toBe('teens ages 12–17 who had a major depressive episode in the past year')
    expect(withUniverse('teens ages 12–17', findIndicator(catalog, 'teen', 'mde_py'))).toBe('teens ages 12–17')
    expect(findIndicator(catalog, 'teen', 'liked_school')?.universe_phrase).toBe('who attended school in the past year')
    expect(treatment.label).not.toMatch(/\bMDE\b/)
  })
})

describe('universeClause', () => {
  it('says what everyone in a restricted measure has in common, ready to follow "Everyone in this measure"', () => {
    expect(universeClause(findIndicator(catalog, 'teen', 'mde_any_treatment')!)).toBe('had a major depressive episode in the past year')
    expect(universeClause(findIndicator(catalog, 'teen', 'mde_py')!)).toBeNull()
    // The wording relies on every clause starting with "who".
    for (const i of catalog.indicators) if (i.universe_phrase) expect(i.universe_phrase, i.id).toMatch(/^who (had|attended) /)
  })
})

describe('levelsFor', () => {
  it('keeps only the cohort\'s age bands', () => {
    const age = catalog.groups.find((g) => g.id === 'age_band')!
    expect(levelsFor(catalog, 'teen', age).map((l) => l.id)).toEqual(['age_12_13', 'age_14_15', 'age_16_17'])
    expect(levelsFor(catalog, 'young_adult', age).map((l) => l.id)).toEqual(['age_18_20', 'age_21_23', 'age_24_25'])
  })
})

describe('onExplore', () => {
  it('leaves out only the measures that are not in the data for 2024', () => {
    expect(catalog.indicators.filter((i) => !onExplore(i)).map((i) => `${i.cohort}/${i.id}`)).toEqual(['teen/mh_treatment', 'teen/mh_school_counseling', 'young_adult/mh_treatment'])
  })
})

describe('shortLabel', () => {
  it('drops a denominator in brackets only when the measure has one', () => {
    expect(shortLabel(findIndicator(catalog, 'teen', 'mde_rx')!)).toBe('Prescription medication for depression')
    expect(shortLabel({ label: 'A label (with a note)', universe_phrase: null })).toBe('A label (with a note)')
  })
})

describe('indicatorsByTopic', () => {
  it('follows the topic order and leaves out empty topics', () => {
    const teen = indicatorsByTopic(catalog, 'teen')
    expect(teen[0].topic.id).toBe('depression_suicide')
    expect(teen[0].indicators[0].id).toBe('mde_py')
    expect(teen.every((t) => t.indicators.length > 0)).toBe(true)
    expect(teen.flatMap((t) => t.indicators).every((i) => i.cohort === 'teen')).toBe(true)
  })
})
