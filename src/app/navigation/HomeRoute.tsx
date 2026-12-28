import {useIsFocused} from '@amazon-devices/react-navigation__native';
import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback, useEffect} from 'react';

import {historySummary, useHistory} from '~/modules/history';
import {HomeScreen} from '~/modules/home';
import {deviceProfile, deviceSubtitle, useInsights} from '~/modules/insights';
import {useConsent} from '~/modules/privacy';
import {useReport, useUsageCounts} from '~/modules/report';
import {useSound} from '~/modules/sound';
import {useSession} from '~/modules/speedtest';

import {
  boundedCooldown,
  cooldownSeconds,
  useCooldownClock,
} from '../hooks/useCooldownClock';
import {useDailyLimit} from '../hooks/useDailyLimit';
import {useStartSound} from '../hooks/useStartSound';
import {selectCountsSwitch, selectStartCheck} from '../selectors';
import type {RootStackParamList} from './routes';

export const HomeRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Home'>) => {
  const consent = useConsent((s) => s.status);
  const network = useInsights((s) => s.network);
  const model = useInsights((s) => s.device?.model);
  const storedCooldown = useSession((s) => s.cooldownUntil);
  const historyEnabled = useHistory((s) => s.enabled);
  const historyCount = useHistory((s) => s.entries.length);
  const soundEnabled = useSound((s) => s.enabled);
  const setSoundEnabled = useSound((s) => s.setEnabled);
  const counts = useUsageCounts();
  const countsOn = useReport((s) => s.countsOn);
  const usageCounts = selectCountsSwitch({
    consent,
    isUsTv: counts.isUsTv(),
    countsOn,
  });
  const focused = useIsFocused();
  // The stack keeps Home mounted under Device and the test; no ticking while hidden.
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

  const switchShown = focused && usageCounts !== undefined;
  useEffect(() => {
    if (switchShown) {
      counts.switchShown();
    }
  }, [counts, switchShown]);

  const start = useCallback(() => {
    playStart();
    navigation.navigate('Test');
  }, [playStart, navigation]);
  const openDevice = useCallback(
    () => navigation.navigate('Device'),
    [navigation],
  );
  const openPrivacy = useCallback(
    () => navigation.navigate('Privacy', {mode: 'view'}),
    [navigation],
  );
  const openHistory = useCallback(
    () => navigation.navigate('History'),
    [navigation],
  );

  return (
    <HomeScreen
      active={focused}
      start={startCheck}
      cooldownSeconds={cooldownSeconds(cooldownUntil, now)}
      deviceSubtitle={deviceSubtitle(network, deviceProfile(model))}
      historySubtitle={historySummary(historyEnabled, historyCount)}
      soundEnabled={soundEnabled}
      usageCounts={usageCounts}
      onStart={start}
      onOpenDevice={openDevice}
      onOpenPrivacy={openPrivacy}
      onOpenHistory={openHistory}
      onSoundChange={setSoundEnabled}
      onUsageCountsChange={counts.setOn}
    />
  );
};
