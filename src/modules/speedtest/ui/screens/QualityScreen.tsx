import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {QualityLevel} from '~/modules/verdict';
import {formatMbpsPlain} from '~/shared/lib/format';
import {colors, FocusButton, scale, ScreenLayout, Text} from '~/shared/ui';

import {testContent} from '../../content';
import {QualityRow} from '../components/QualityRow';

const copy = testContent.quality;

export interface QualityScreenProps {
  downloadBps: number;
  levels: readonly QualityLevel[];
  /** Lag can stall video at any speed; adds a note. */
  laggy: boolean;
  /** Back to Result; the Back key does the same via the stack. */
  onBack: () => void;
}

export const QualityScreen = ({
  downloadBps,
  levels,
  laggy,
  onBack,
}: QualityScreenProps) => (
  <ScreenLayout style={styles.grid}>
    <View style={styles.left}>
      <Text weight="medium" style={styles.eyebrow}>
        {copy.eyebrow.toUpperCase()}
      </Text>
      <Text weight="semibold" style={styles.headline}>
        {copy.headline}
      </Text>
      <View>
        <Text style={styles.speedLabel}>{copy.yourSpeed}</Text>
        <Text weight="semibold" style={styles.speed}>
          {`${formatMbpsPlain(downloadBps)} ${testContent.units.mbps}`}
        </Text>
      </View>
      <Text style={styles.body}>{copy.typical}</Text>
      {laggy ? <Text style={styles.lag}>{copy.laggy}</Text> : null}
      <FocusButton label={copy.back} onPress={onBack} hasTVPreferredFocus />
    </View>
    <View style={styles.right}>
      {levels.map((level) => (
        <QualityRow key={level.id} level={level} />
      ))}
    </View>
  </ScreenLayout>
);

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', alignItems: 'center', gap: scale(96)},
  left: {flex: 1, gap: scale(36)},
  eyebrow: {
    fontSize: scale(26),
    letterSpacing: scale(3.64),
    color: colors.textMuted,
  },
  headline: {
    fontSize: scale(88),
    lineHeight: scale(92),
    letterSpacing: scale(-3.96),
  },
  speedLabel: {fontSize: scale(26), color: colors.textMuted},
  speed: {fontSize: scale(56), letterSpacing: scale(-1.68)},
  body: {
    fontSize: scale(26),
    lineHeight: scale(38),
    color: colors.textTertiary,
    maxWidth: scale(760),
  },
  lag: {
    fontSize: scale(28),
    lineHeight: scale(40),
    color: colors.amber,
    maxWidth: scale(760),
  },
  right: {width: scale(900), gap: scale(16)},
});
