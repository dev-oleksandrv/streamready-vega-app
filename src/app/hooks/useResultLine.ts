import {useEffect, useMemo, useState} from 'react';

import {useConsent} from '~/modules/privacy';
import {reportContent, useReport, useUsageCounts} from '~/modules/report';
import type {ResultLineContent} from '~/modules/speedtest';

import {selectCountsSwitch} from '../selectors';

const copy = reportContent.line;

/**
 * The line under a finished test: the question about the monthly report until
 * it is answered, only where the usage counts are on. `active` is false while
 * another screen covers the result.
 */
export function useResultLine(
  active: boolean,
  openExample: () => void,
): ResultLineContent | undefined {
  const counts = useUsageCounts();
  const consent = useConsent((s) => s.status);
  const countsOn = useReport((s) => s.countsOn);
  const answer = useReport((s) => s.answer);
  const setAnswer = useReport((s) => s.setAnswer);

  const asking =
    answer === undefined &&
    selectCountsSwitch({consent, isUsTv: counts.isUsTv(), countsOn}) === true;
  // Only the result where the question was declined says so.
  const [asked] = useState(asking);

  useEffect(() => {
    if (asking && active) {
      counts.count('report_seen');
    }
  }, [asking, active, counts]);

  return useMemo(() => {
    if (asking) {
      return {
        title: copy.title,
        text: copy.text,
        actions: [
          {label: copy.example, onPress: openExample},
          {label: copy.decline, onPress: () => setAnswer('notInterested')},
        ],
      };
    }
    return asked && answer === 'notInterested'
      ? {text: copy.declined}
      : undefined;
  }, [asking, asked, answer, openExample, setAnswer]);
}
