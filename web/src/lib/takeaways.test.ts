import { changeKind, IMPRECISE_TAKEAWAY, intervalNote, isWideInterval, levelSentence, SAME_ANSWER_TAKEAWAY, SUPPRESSED_TAKEAWAY, suppressedTakeaway, takeaway, tileChange, vsOverallKind } from './takeaways'

const level = { p: 0.14837, population: 'teens ages 12–17', phrase: 'had a major depressive episode in the past year' }

describe('levelSentence', () => {
  it('leads with "about 1 in N", without the percentage, which the card already shows', () => {
    expect(levelSentence(level)).toBe('About 1 in 7 teens ages 12–17 had a major depressive episode in the past year.')
  })
  it('uses the population phrase from the catalog', () => {
    expect(levelSentence({ ...level, population: 'female teens ages 12–17', p: 0.21777 })).toBe(
      'About 1 in 5 female teens ages 12–17 had a major depressive episode in the past year.',
    )
  })
  it('uses the percentage alone when more than half', () => {
    expect(levelSentence({ p: 0.62, population: 'teens ages 12–17', phrase: 'liked going to school' })).toBe('62% of teens ages 12–17 liked going to school.')
  })
})

describe('changeKind', () => {
  it('is null when the test is missing', () => {
    expect(changeKind(null, null)).toBeNull()
    expect(changeKind(undefined, 0.01)).toBeNull()
    expect(changeKind(-0.05, null)).toBeNull()
  })
  it('follows the sign when significant', () => {
    expect(changeKind(-0.057, 0.0001)).toBe('fell')
    expect(changeKind(0.02, 0.049)).toBe('rose')
  })
  it('is "same" when not significant, whatever the sign', () => {
    expect(changeKind(-0.04, 0.05)).toBe('same')
    expect(changeKind(0.04, 0.3)).toBe('same')
  })
})

describe('tileChange', () => {
  it('words every kind of change', () => {
    expect(tileChange('fell', 0.20537, 2021, 0.14837)).toBe('↓ Down from 21% in 2021')
    expect(tileChange('rose', 0.052, 2022, 0.071)).toBe('↑ Up from 5.2% in 2022')
    expect(tileChange('same', 0.11, 2021, 0.104)).toBe('About the same as in 2021')
  })
  it('gives one decimal when a changed value rounds to the same number', () => {
    expect(tileChange('fell', 0.144, 2021, 0.136)).toBe('↓ Down from 14.4% in 2021')
  })
})

describe('vsOverallKind', () => {
  it('needs both tests for higher or lower, and is null without a test', () => {
    expect(vsOverallKind(true, 0.069, 0)).toBe('higher')
    expect(vsOverallKind(true, -0.066, 0.001)).toBe('lower')
    expect(vsOverallKind(false, 0.069, 0)).toBe('similar')
    expect(vsOverallKind(true, 0.01, 0.4)).toBe('similar')
    expect(vsOverallKind(true, null, null)).toBeNull()
  })
})

describe('takeaway', () => {
  it('is only the suppression note for a suppressed cell, worded for its reason', () => {
    expect(takeaway({ suppressed: true, level })).toBe(SUPPRESSED_TAKEAWAY)
    expect(takeaway({ suppressed: false, level: null })).toBe(SUPPRESSED_TAKEAWAY)
    expect(takeaway({ suppressed: true, reason: 'estimate is too imprecise', level: null })).toBe(IMPRECISE_TAKEAWAY)
  })
  it('has one sentence for each suppression reason', () => {
    expect(suppressedTakeaway('fewer than 50 respondents')).toBe('Not enough responses to report this reliably.')
    expect(suppressedTakeaway('estimate is too imprecise')).toBe('This estimate is too imprecise to report reliably.')
    expect(suppressedTakeaway('estimate is 0% or 100%')).toBe("Everyone surveyed in this group gave the same answer, so this can't be estimated reliably.")
    expect(suppressedTakeaway('no respondents')).toBe(SUPPRESSED_TAKEAWAY)
    expect(suppressedTakeaway(null)).toBe(SUPPRESSED_TAKEAWAY)
  })
  it('is the level sentence for a reported cell', () => {
    expect(takeaway({ suppressed: false, level })).toBe(levelSentence(level))
  })
})

describe('intervalNote', () => {
  it('speaks up only when the label and the bar seem to disagree', () => {
    // Higher or Lower with a bar clear of the line, and Similar with a bar across it, need no note.
    expect(intervalNote('lower', 0.07, 0.11, 0.15, 'all teens')).toBeNull()
    expect(intervalNote('higher', 0.17, 0.26, 0.15, 'all teens')).toBeNull()
    expect(intervalNote('similar', 0.07, 0.18, 0.15, 'all teens')).toBeNull()
    expect(intervalNote(null, 0.14, 0.16, 0.15, 'all teens')).toBeNull()
    expect(intervalNote('lower', 0.042, 0.164, 0.148, 'all teens')).toBe('The bar crosses the line, but a direct test against all teens shows a difference.')
    expect(intervalNote('higher', 0.147, 0.191, 0.148, 'everyone')).toBe('The bar crosses the line, but a direct test against everyone shows a difference.')
    expect(intervalNote('similar', 0.055, 0.132, 0.046, 'all teens')).toBe("The bar misses the line, but taken together the statistical tests don't show a clear difference from all teens.")
  })
})

describe('wording', () => {
  it('never uses causal or alarm words', () => {
    const banned = /\b(cause|caused|causes|because|due to|leads? to|drives?|crisis|alarming|epidemic|skyrocket|surge|plummet|soar)/i
    const outputs = [
      levelSentence(level),
      levelSentence({ ...level, p: 0.7 }),
      tileChange('fell', 0.2, 2021, 0.15),
      tileChange('rose', 0.2, 2021, 0.25),
      tileChange('same', 0.2, 2021, 0.19),
      SUPPRESSED_TAKEAWAY,
      IMPRECISE_TAKEAWAY,
      SAME_ANSWER_TAKEAWAY,
      intervalNote('lower', 0.04, 0.16, 0.15, 'all teens') ?? '',
      intervalNote('similar', 0.05, 0.13, 0.04, 'all teens') ?? '',
    ]
    for (const text of outputs) expect(text).not.toMatch(banned)
  })
})

describe('restricted denominators and wide intervals', () => {
  it('composes the denominator clause with the population', () => {
    expect(
      levelSentence({
        p: 0.5234,
        lo: 0.49,
        hi: 0.556,
        population: 'female teens ages 12–17 who had a major depressive episode in the past year',
        phrase: 'got treatment or medication for depression in the past year',
      }),
    ).toBe('52% of female teens ages 12–17 who had a major depressive episode in the past year got treatment or medication for depression in the past year.')
  })
  it('calls an interval wide from 10 points or a 3x ratio, and only with both ends', () => {
    expect(isWideInterval(0.02, 0.12)).toBe(true)
    expect(isWideInterval(0.02, 0.061)).toBe(true)
    expect(isWideInterval(0.1, 0.19)).toBe(false)
    expect(isWideInterval(0.1375, 0.1599)).toBe(false)
    expect(isWideInterval(0, 0.05)).toBe(true)
    expect(isWideInterval(null, 0.2)).toBe(false)
    expect(isWideInterval(0.1, undefined)).toBe(false)
  })
  it('leads with the percentage when "1 in N" would misstate it', () => {
    expect(levelSentence({ ...level, p: 0.31 })).toBe('31% of teens ages 12–17 had a major depressive episode in the past year.')
    expect(levelSentence({ ...level, p: 0.034 })).toBe('3.4% of teens ages 12–17 had a major depressive episode in the past year.')
  })
  it('gives the range instead of "1 in N" when the interval is wide', () => {
    expect(levelSentence({ ...level, p: 0.061, lo: 0.021, hi: 0.152 })).toBe('Between 2.1% and 15.2% of teens ages 12–17 had a major depressive episode in the past year.')
    expect(levelSentence({ ...level, p: 0.14837, lo: 0.13754, hi: 0.15991 })).toMatch(/^About 1 in 7 /)
  })
})
