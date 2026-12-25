import type { Cohort } from './data'

/**
 * The six headline measures on the overview, per cohort, in display order. A measure both cohorts
 * share (mde_py, suicide_thoughts, marijuana_py) sits in the same slot for both, so switching cohorts
 * keeps it in place.
 */
export const HEADLINES: Record<Cohort, readonly string[]> = {
  teen: ['mde_py', 'mde_severe', 'suicide_thoughts', 'nicotine_vape_py', 'marijuana_py', 'alcohol_pm'],
  young_adult: ['mde_py', 'spd_py', 'suicide_thoughts', 'ami_py', 'marijuana_py', 'binge_pm'],
}

/** Headline measures that are part of another one on the same page: the tile says so, e.g. severe depression is part of all depression. */
export const SUBSET_OF: Partial<Record<string, string>> = { mde_severe: 'mde_py' }

/** Short names for the overview's summary sentence, as they read mid-sentence. The tiles below it carry the full measure names. */
export const HEADLINE_NAMES: Record<string, string> = {
  mde_py: 'depression',
  mde_severe: 'depression with severe impairment',
  suicide_thoughts: 'serious thoughts of suicide',
  nicotine_vape_py: 'nicotine vaping',
  marijuana_py: 'marijuana use',
  alcohol_pm: 'alcohol use',
  spd_py: 'serious psychological distress',
  ami_py: 'any mental illness',
  binge_pm: 'binge drinking',
}

/**
 * The measure as the subject of a downloaded chart's title, e.g. "Past-year marijuana use fell among teens…". Measures that
 * don't read naturally this way are left out: their titles start with the measure's full name instead (see findingTitle).
 */
export const TITLE_SUBJECTS: Partial<Record<string, string>> = {
  mde_py: 'Major depressive episodes',
  mde_severe: 'Major depressive episodes with severe impairment',
  suicide_thoughts: 'Serious thoughts of suicide',
  spd_py: 'Serious psychological distress',
  ami_py: 'Mental illness',
  smi_py: 'Serious mental illness',
  mh_treatment: 'Mental health treatment',
  mh_school_counseling: 'Mental health care at school',
  mh_phone_video: 'Mental health care by phone or video',
  alcohol_pm: 'Past-month alcohol use',
  binge_pm: 'Past-month binge drinking',
  marijuana_py: 'Past-year marijuana use',
  marijuana_pm: 'Past-month marijuana use',
  nicotine_vape_py: 'Past-year nicotine vaping',
  nicotine_vape_pm: 'Past-month nicotine vaping',
  illicit_py: 'Past-year illicit drug use',
  sud_py: 'Substance use disorders',
}
