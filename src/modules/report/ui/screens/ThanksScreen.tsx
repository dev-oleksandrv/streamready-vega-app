import React from 'react';
import {StyleSheet} from 'react-native';

import {colors, FocusButton, scale, ScreenLayout, Text} from '~/shared/ui';

import {reportContent} from '../../content';

const copy = reportContent.thanks;

export interface ThanksScreenProps {
  /** Back to Result; the Back key does the same via the stack. */
  onBack: () => void;
}

export const ThanksScreen = ({onBack}: ThanksScreenProps) => (
  <ScreenLayout style={styles.layout}>
    <Text weight="semibold" style={styles.headline}>
      {copy.headline}
    </Text>
    <Text style={styles.body}>{copy.body}</Text>
    <FocusButton label={copy.back} onPress={onBack} hasTVPreferredFocus />
  </ScreenLayout>
);

const styles = StyleSheet.create({
  layout: {justifyContent: 'center', gap: scale(36)},
  headline: {
    fontSize: scale(128),
    lineHeight: scale(125.44),
    letterSpacing: scale(-5.76),
    color: colors.lime,
  },
  body: {
    fontSize: scale(34),
    lineHeight: scale(47.6),
    color: colors.textTertiary,
    maxWidth: scale(1100),
  },
});
