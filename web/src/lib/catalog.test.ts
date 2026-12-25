import { readCatalog } from '../test/fixtures'
import { findGroup, findIndicator, findLevel, indicatorsByTopic, levelsFor, populationPhrase, shortLabel, onExplore, withUniverse } from './catalog'

const catalog = readCatalog()

describe('populationPhrase', () => {
  it('is the cohort phrase for everyone', () => {
    expect(populationPhrase(catalog, 'teen')).toBe('teens ages 12–17')
    expect(populationPhrase(catalog, 'young_adult')).toBe('young adults ages 18–25')
  })
  it('fills the group and level templates', () => {
    const sex = findGroup(catalog, 'teen', 'sex')!
    expect(populationPhrase(catalog, 'teen', sex, findLevel(catalog, 'teen', sex, 'female'))).toBe('female teens ages 12–17')
    const age = findGroup(catalog, 'teen', 'age_band')!
    expect(populationPhrase(catalog, 'teen', age, findLevel(catalog, 'teen', age, 'age_14_15'))).toBe('teens ages 14–15')
    const income = findGroup(catalog, 'young_adult', 'family_income')!
    expect(populationPhrase(catalog, 'young_adult', income, findLevel(catalog, 'young_adult', income, 'under_20k'))).toBe('young adults in families earning less than $20,000')
    expect(populationPhrase(catalog, 'young_adult', income, findLevel(catalog, 'young_adult', income, 'from_75k'))).toBe('young adults in families earning $75,000 or more')
  })
})

describe('withUniverse', () => {
  it('appends the denominator clause of a restricted measure and leaves everyone alone', () => {
    const treatment = findIndicator(catalog, 'teen', 'mde_any_treatment')!
    expect(treatment.universe_phrase).toBe('who had a major depressive episode in the past year')
    expect(withUniverse('female teens ages 12–17', treatment)).toBe('female teens ages 12–17 who had a major depressive episode in the past year')
    expect(withUniverse('teens ages 12–17', findIndicator(catalog, 'teen', 'mde_py'))).toBe('teens ages 12–17')
    expect(findIndicator(catalog, 'teen', 'liked_school')?.universe_phrase).toBe('who attended school in the past year')
    expect(treatment.label).not.toMatch(/\bMDE\b/)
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
