import React, {memo} from 'react';
import {StyleSheet, View} from 'react-native';

import {verdictContent, type QualityLevel} from '~/modules/verdict';
import {colors, radii, scale, Text} from '~/shared/ui';

export interface QualityRowProps {
  level: QualityLevel;
}

/** Display only: not focusable, the screen's Back button owns focus. */
export const QualityRow = memo(function QualityRow({level}: QualityRowProps) {
  const copy = verdictContent.quality;
  return (
    <View style={styles.row}>
      <View style={styles.level}>
        <Text weight="medium" style={styles.name}>
          {verdictContent.checks[level.id]}
        </Text>
        <Text style={styles.need}>{copy.need(level.minMbps)}</Text>
      </View>
      <Text
        weight="semibold"
        style={[
          styles.margin,
          level.marginMbps < 0 ? styles.short : styles.enough,
        ]}>
        {copy.margin(level.marginMbps)}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(24),
    paddingVertical: scale(28),
    paddingHorizontal: scale(36),
    borderRadius: scale(radii.card),
    backgroundColor: colors.surface,
  },
  level: {gap: scale(4)},
  name: {fontSize: scale(34)},
  need: {fontSize: scale(24), color: colors.textMuted},
  margin: {fontSize: scale(32), fontVariant: ['tabular-nums']},
  enough: {color: colors.lime},
  short: {color: colors.coral},
});
