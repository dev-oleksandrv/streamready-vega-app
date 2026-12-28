import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';

import {
  colors,
  FocusButton,
  radii,
  scale,
  ScreenLayout,
  Text,
} from '~/shared/ui';

import {reportContent} from '../../content';
import {createPressGuard} from '../../domain/pressGuard';
import {WeekGuide} from '../components/WeekGuide';

const copy = reportContent.example;

/** Unlike Date.now, it never jumps. Missing from the typings of this React Native. */
declare const performance: {now(): number};

export interface ExampleScreenProps {
  onInterested: () => void;
  onNotInterested: () => void;
}

/** A made-up report and the question. The Back key leaves without an answer, via the stack. */
export const ExampleScreen = ({
  onInterested,
  onNotInterested,
}: ExampleScreenProps) => {
  const [guard] = useState(() => createPressGuard(() => performance.now()));
  const answer = (onAnswer: () => void) => ({
    onPressIn: guard.down,
    onPress: () => {
      if (guard.up()) {
        onAnswer();
      }
    },
    onFocusChange: (focused: boolean) => {
      if (!focused) {
        guard.cancel();
      }
    },
  });

  return (
    <ScreenLayout>
      <View style={styles.paper}>
        <View style={styles.top}>
          <View style={styles.mark}>
            <Text weight="semibold" style={styles.markText}>
              {copy.mark}
            </Text>
          </View>
          <Text weight="medium" style={styles.madeUp}>
            {copy.madeUp}
          </Text>
          <Text weight="medium" style={styles.eyebrow}>
            {copy.eyebrow.toUpperCase()}
          </Text>
        </View>
        <Text weight="semibold" style={styles.headline}>
          {`${copy.headline} `}
          <Text weight="semibold" style={styles.slow}>
            {copy.headlineSlow}
          </Text>
        </Text>
        <View style={styles.columns}>
          <WeekGuide />
          <View style={styles.findings}>
            {copy.findings.map(({title, text}) => (
              <View key={title} style={styles.finding}>
                <Text weight="medium" style={styles.findingTitle}>
                  {title}
                </Text>
                <Text style={styles.findingText}>{text}</Text>
              </View>
            ))}
          </View>
        </View>
        <Text style={styles.key}>{`${copy.key}\n${copy.limits}`}</Text>
      </View>
      <View style={styles.offer}>
        <View>
          <Text weight="medium" style={styles.question}>
            {copy.question}
          </Text>
          <Text style={styles.price}>{copy.price}</Text>
          <Text style={styles.noAnswer}>{copy.noAnswer}</Text>
        </View>
        <View style={styles.buttons}>
          <FocusButton
            label={copy.accept}
            variant="primary"
            hasTVPreferredFocus
            {...answer(onInterested)}
          />
          <FocusButton label={copy.decline} {...answer(onNotInterested)} />
        </View>
      </View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  paper: {
    height: scale(716),
    paddingTop: scale(36),
    paddingHorizontal: scale(44),
    borderRadius: scale(radii.panel),
    backgroundColor: colors.surface,
  },
  top: {flexDirection: 'row', alignItems: 'center', gap: scale(22)},
  mark: {
    paddingTop: scale(5),
    paddingBottom: scale(7),
    paddingHorizontal: scale(26),
    borderRadius: scale(radii.badge),
    backgroundColor: colors.text,
  },
  markText: {
    fontSize: scale(36),
    lineHeight: scale(46),
    color: colors.background,
  },
  madeUp: {fontSize: scale(28), lineHeight: scale(36)},
  eyebrow: {
    marginLeft: 'auto',
    fontSize: scale(24),
    letterSpacing: scale(3.36),
    color: colors.textMuted,
  },
  headline: {
    marginTop: scale(16),
    fontSize: scale(88),
    lineHeight: scale(92),
    letterSpacing: scale(-3.96),
  },
  slow: {color: colors.amber},
  columns: {flexDirection: 'row', gap: scale(56), marginTop: scale(18)},
  findings: {flex: 1, gap: scale(30), paddingTop: scale(34)},
  finding: {gap: scale(4)},
  findingTitle: {fontSize: scale(34), lineHeight: scale(42)},
  findingText: {
    fontSize: scale(26),
    lineHeight: scale(36),
    color: colors.textSecondary,
  },
  key: {
    marginTop: scale(16),
    fontSize: scale(24),
    lineHeight: scale(32),
    color: colors.textSecondary,
  },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: scale(86),
    marginTop: scale(34),
  },
  question: {fontSize: scale(30), lineHeight: scale(39)},
  price: {
    fontSize: scale(28),
    lineHeight: scale(37),
    color: colors.textTertiary,
  },
  noAnswer: {
    fontSize: scale(24),
    lineHeight: scale(31),
    color: colors.textSecondary,
  },
  buttons: {flexDirection: 'row', gap: scale(20)},
});
