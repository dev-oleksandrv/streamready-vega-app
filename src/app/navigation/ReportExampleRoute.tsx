import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback, useEffect} from 'react';

import {ExampleScreen, useReport, useUsageCounts} from '~/modules/report';

import type {RootStackParamList} from './routes';

/** Back pops to Result through the stack's default handling, without an answer. */
export const ReportExampleRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'ReportExample'>) => {
  const counts = useUsageCounts();
  const setAnswer = useReport((s) => s.setAnswer);

  useEffect(() => counts.count('report_example'), [counts]);

  const accept = useCallback(() => {
    setAnswer('interested');
    counts.count('report_interested');
    // Replaces the example, so Back on the thanks returns to the result.
    navigation.replace('ReportThanks');
  }, [counts, navigation, setAnswer]);
  const decline = useCallback(() => {
    setAnswer('notInterested');
    navigation.goBack();
  }, [navigation, setAnswer]);

  return <ExampleScreen onInterested={accept} onNotInterested={decline} />;
};
