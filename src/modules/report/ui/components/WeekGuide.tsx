import React from 'react';
import {StyleSheet, View} from 'react-native';

import {colors, scale, Text} from '~/shared/ui';

import {reportContent} from '../../content';
import {
  EXAMPLE_COLUMNS,
  EXAMPLE_WEEK,
  type ExampleBlock,
  type ExampleTier,
} from '../../domain/exampleWeek';

const copy = reportContent.example;

const LABEL_WIDTH = 76;
const COLUMN_WIDTH = 122;
const ROW_HEIGHT = 44;
const GAP = 6;

const columnLeft = (column: number) =>
  LABEL_WIDTH + GAP + column * (COLUMN_WIDTH + GAP);

const TIER_BACKGROUND: Record<ExampleTier, string> = {
  uhd: colors.border,
  fhd: colors.amber,
  hd: colors.coral,
};

const renderBlock = (block: ExampleBlock) => (
  <View
    key={block.from}
    style={[
      styles.block,
      {
        left: scale(columnLeft(block.from)),
        width: scale(block.columns * (COLUMN_WIDTH + GAP) - GAP),
        backgroundColor: TIER_BACKGROUND[block.tier],
      },
    ]}>
    <Text
      weight={block.tier === 'uhd' ? 'medium' : 'semibold'}
      style={[styles.text, block.tier === 'uhd' ? styles.uhd : styles.slow]}>
      {copy.tiers[block.tier]}
    </Text>
  </View>
);

/** The example week as a TV guide: neighboring hours with the same answer are one block. */
export const WeekGuide = () => (
  <View style={styles.guide}>
    <View style={styles.hours}>
      {copy.hours.map((hour) => (
        <Text key={hour} style={[styles.text, styles.hour]}>
          {hour}
        </Text>
      ))}
    </View>
    {copy.days.map((day, index) => (
      <View key={day} style={styles.row}>
        <Text weight="medium" style={styles.text}>
          {day}
        </Text>
        {EXAMPLE_WEEK[index]
          .filter((block) => block.tier === 'uhd')
          .map(renderBlock)}
        {/* Hour lines cross the 4K blocks but not the slow ones. */}
        {Array.from({length: EXAMPLE_COLUMNS - 1}, (_, column) => (
          <View
            key={column}
            style={[
              styles.line,
              index === copy.days.length - 1 && styles.lastLine,
              {left: scale(columnLeft(column + 1) - 4)},
            ]}
          />
        ))}
        {EXAMPLE_WEEK[index]
          .filter((block) => block.tier !== 'uhd')
          .map(renderBlock)}
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  guide: {width: scale(1100), gap: scale(GAP)},
  hours: {
    flexDirection: 'row',
    gap: scale(GAP),
    marginLeft: scale(LABEL_WIDTH + GAP),
  },
  hour: {
    width: scale(COLUMN_WIDTH),
    paddingLeft: scale(12),
    color: colors.textSecondary,
  },
  row: {height: scale(ROW_HEIGHT), justifyContent: 'center'},
  text: {fontSize: scale(24), lineHeight: scale(31)},
  block: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingLeft: scale(12),
    borderRadius: scale(8),
  },
  uhd: {color: colors.textTertiary},
  slow: {color: colors.onLime},
  line: {
    position: 'absolute',
    top: 0,
    bottom: scale(-GAP),
    width: scale(2),
    backgroundColor: colors.gridLine,
  },
  lastLine: {bottom: 0},
});
