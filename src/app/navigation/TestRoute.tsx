import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback} from 'react';

import {useInsights} from '~/modules/insights';
import {TestScreen} from '~/modules/speedtest';

import {useDailyLimit} from '../hooks/useDailyLimit';
import type {RootStackParamList} from './routes';

export const TestRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Test'>) => {
  const online = useInsights((s) => s.network.online);
  const dailyLimitReached = useDailyLimit();
  // Home is always the stack root once the test can start.
  const exit = useCallback(() => navigation.popToTop(), [navigation]);
  // Replaces Test, so Back on the result goes Home.
  const done = useCallback(() => navigation.replace('Result'), [navigation]);
  return (
    <TestScreen
      online={online}
      dailyLimitReached={dailyLimitReached}
      onExit={exit}
      onDone={done}
    />
  );
};
