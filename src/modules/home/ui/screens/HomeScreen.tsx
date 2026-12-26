import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {StartCheck} from '~/modules/speedtest';
import {
  colors,
  FocusCard,
  FocusSwitch,
  scale,
  ScreenLayout,
  Text,
  useBlockedFocus,
} from '~/shared/ui';

import {homeContent} from '../../content';
import {StartButton} from '../components/StartButton';

export interface HomeScreenProps {
  start: StartCheck;
  /** Remaining whole seconds; meaningful when start.reason is 'cooldown'. */
  cooldownSeconds: number;
  /** e.g. "Vega OS · Wi‑Fi 5"; built by the route from insights labels. */
  deviceSubtitle: string;
  /** False while another screen covers this one. */
  active?: boolean;
  /** e.g. "12 saved results"; built by the route from the history store. */
  historySubtitle: string;
  soundEnabled: boolean;
  onStart: () => void;
  onOpenDevice: () => void;
  onOpenPrivacy: () => void;
  onOpenHistory: () => void;
  onSoundChange: (enabled: boolean) => void;
}

export const HomeScreen = ({
  start,
  cooldownSeconds,
  active = true,
  deviceSubtitle,
  historySubtitle,
  soundEnabled,
  onStart,
  onOpenDevice,
  onOpenPrivacy,
  onOpenHistory,
  onSoundChange,
}: HomeScreenProps) => {
  const dailyLimit = !start.ok && start.reason === 'dailyLimit';
  const focus = useBlockedFocus({blocked: dailyLimit, active});
  return (
    <ScreenLayout style={styles.grid}>
      <View style={styles.hero}>
        <Text weight="medium" style={styles.eyebrow}>
          {homeContent.eyebrow.toUpperCase()}
        </Text>
        <Text weight="semibold" style={styles.headline}>
          {homeContent.headline}
        </Text>
        <Text style={styles.sub}>
          {dailyLimit ? homeContent.subDailyLimit : homeContent.sub}
        </Text>
        <View style={styles.cards}>
          <FocusCard
            ref={focus.fallbackRef}
            hasTVPreferredFocus={focus.preferFallback}
            title={homeContent.deviceCard.title}
            subtitle={deviceSubtitle}
            onPress={onOpenDevice}
          />
          <FocusCard
            title={homeContent.privacyCard.title}
            subtitle={homeContent.privacyCard.subtitle}
            onPress={onOpenPrivacy}
          />
          <FocusCard
            title={homeContent.historyCard.title}
            subtitle={historySubtitle}
            onPress={onOpenHistory}
          />
        </View>
        <View style={styles.sound}>
          <FocusSwitch
            label={homeContent.sound}
            value={soundEnabled}
            onValueChange={onSoundChange}
          />
        </View>
      </View>
      <View style={styles.side}>
        <StartButton
          key={focus.mainKey}
          ref={focus.mainRef}
          hasTVPreferredFocus={focus.preferMain}
          onFocusChange={focus.onMainFocusChange}
          start={start}
          cooldownSeconds={cooldownSeconds}
          onStart={onStart}
        />
      </View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', gap: scale(80)},
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: scale(40),
    paddingBottom: scale(40),
  },
  eyebrow: {
    fontSize: scale(26),
    letterSpacing: scale(3.64),
    color: colors.lime,
  },
  headline: {
    fontSize: scale(136),
    lineHeight: scale(130.6),
    letterSpacing: scale(-6.12),
  },
  sub: {
    fontSize: scale(34),
    lineHeight: scale(47.6),
    color: colors.textSecondary,
    maxWidth: scale(880),
  },
  cards: {flexDirection: 'row', gap: scale(24), marginTop: scale(24)},
  // A row, so the pill keeps its own width.
  sound: {flexDirection: 'row'},
  side: {
    width: scale(560),
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: scale(40),
  },
});
