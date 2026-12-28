export type ReportAnswer = 'interested' | 'notInterested';

const ANSWERS: readonly ReportAnswer[] = ['interested', 'notInterested'];

/** What is counted, each at most once per installation. */
export type CountedStep =
  | 'report_seen'
  | 'report_example'
  | 'report_interested';

const STEPS: readonly CountedStep[] = [
  'report_seen',
  'report_example',
  'report_interested',
];

export interface ReportSettings {
  /** Absent until the user answers; then the question never comes back. */
  answer?: ReportAnswer;
  /** The "Anonymous usage counts" switch. */
  countsOn: boolean;
  /** Steps already counted, so that none is counted again after Off and On. */
  counted: readonly CountedStep[];
}

export const DEFAULT_REPORT: ReportSettings = {
  answer: undefined,
  countsOn: true,
  counted: [],
};

/** Never trust disk. A saved choice that can't be read counts as Off. */
export function parseReportSettings(data: unknown): ReportSettings {
  if (typeof data !== 'object' || data === null) {
    return DEFAULT_REPORT;
  }
  const {answer, countsOn, counted} = data as Record<string, unknown>;
  return {
    answer: ANSWERS.find((known) => known === answer),
    countsOn: countsOn === true,
    counted: Array.isArray(counted)
      ? STEPS.filter((step) => counted.includes(step))
      : [],
  };
}
