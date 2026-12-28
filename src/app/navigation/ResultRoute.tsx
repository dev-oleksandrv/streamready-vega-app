import {useIsFocused} from '@amazon-devices/react-navigation__native';
import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback, useEffect} from 'react';

import {useInsights} from '~/modules/insights';
import {useConsent} from '~/modules/privacy';
import {ResultScreen, useSession} from '~/modules/speedtest';

import {
  boundedCooldown,
  cooldownSeconds,
  useCooldownClock,
} from '../hooks/useCooldownClock';
import {useDailyLimit} from '../hooks/useDailyLimit';
import {useResultLine} from '../hooks/useResultLine';
import {useStartSound} from '../hooks/useStartSound';
import {selectStartCheck, useResultVerdict} from '../selectors';
import type {RootStackParamList} from './routes';

export const ResultRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Result'>) => {
  const result = useSession((s) => s.result);
  const storedCooldown = useSession((s) => s.cooldownUntil);
  const consent = useConsent((s) => s.status);
  const network = useInsights((s) => s.network);
  const view = useResultVerdict(result);
  const focused = useIsFocused();
  // Latency and Quality stack on top of Result; no ticking while hidden.
  const now = useCooldownClock(storedCooldown, focused);
  const dailyLimitReached = useDailyLimit(focused);
  const cooldownUntil = boundedCooldown(storedCooldown, now);
  const startCheck = selectStartCheck({
    consent,
    network,
    dailyLimitReached,
    cooldownUntil,
    now,
  });
  const playStart = useStartSound(focused && startCheck.ok);

  const missing = !result || !view;
  // Nothing to show (state lost); Home is always the stack root here.
  useEffect(() => {
    if (missing) {
      navigation.popToTop();
    }
  }, [missing, navigation]);

  const testAgain = useCallback(() => {
    playStart();
    navigation.replace('Test');
  }, [playStart, navigation]);
  const openLatency = useCallback(
    () => navigation.navigate('Latency'),
    [navigation],
  );
  const openQuality = useCallback(
    () => navigation.navigate('Quality'),
    [navigation],
  );
  const openHistory = useCallback(
    () => navigation.navigate('History'),
    [navigation],
  );
  const openExample = useCallback(
    () => navigation.navigate('ReportExample'),
    [navigation],
  );
  const line = useResultLine(focused && !missing, openExample);

  if (!result || !view) {
    return null;
  }
  return (
    <ResultScreen
      active={focused}
      line={line}
      result={result}
      verdict={view.verdict}
      deviceLimitMbps={view.deviceLimitMbps}
      now={now}
      startCheck={startCheck}
      cooldownSeconds={cooldownSeconds(cooldownUntil, now)}
      onTestAgain={testAgain}
      onOpenQuality={openQuality}
      onOpenLatency={openLatency}
      onOpenHistory={openHistory}
    />
  );
};
