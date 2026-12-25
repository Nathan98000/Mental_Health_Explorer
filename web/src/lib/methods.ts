/** Facts about the survey and its file that Methods states and draws, each with where it comes from. */

/** The combined 2021–2024 file's respondents by age (codebook, CATAG6). */
export const RESPONDENTS = [
  { label: 'teens ages 12–17', n: 45618 },
  { label: 'young adults ages 18–25', n: 56009 },
  { label: 'adults 26 and older, not shown on this site', n: 130814 },
] as const
export const RESPONDENT_TOTAL = RESPONDENTS.reduce((sum, r) => sum + r.n, 0)

/** The 2024 weighted response rates in percent (public use file users' guide, section 4.3: 21.91 and 51.54). */
export const RESPONSE_RATES = { screening: 22, interview: 52 } as const

/** The 2024 interviews, and how many are left in the public file after subsampling (users' guide, section 4.3). */
export const FILES = [
  { label: 'interviews behind SAMHSA’s 2024 reports', n: 70241 },
  { label: 'of them in the public use file', n: 58633 },
] as const

/** The published figures recalculated from the raw file (validation/REPORT.md). */
export const CHECKED = [
  { label: 'percentages', n: 82 },
  { label: 'standard errors', n: 82 },
  { label: 'population totals', n: 82 },
] as const
export const CHECKED_TOTAL = CHECKED.reduce((sum, c) => sum + c.n, 0)
