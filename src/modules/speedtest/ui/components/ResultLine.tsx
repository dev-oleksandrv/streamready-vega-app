import React, {type Ref} from 'react';
import {StyleSheet, View} from 'react-native';

import {colors, FocusButton, scale, Text} from '~/shared/ui';

export interface ResultLineContent {
  title?: string;
  text: string;
  actions?: readonly {label: string; onPress: () => void}[];
}

export interface ResultLineProps {
  content: ResultLineContent;
  /** Sets it apart from the daily-limit message right above. */
  separated: boolean;
  /** The first action, where Down and Right from the main buttons lead. */
  firstRef: Ref<View>;
  /** Where Up and, from the first action, Left lead back to. */
  up: View | null;
  left: View | null;
  onFocus: () => void;
}

/**
 * One line at the bottom of the right column, over free space: showing or
 * hiding it moves nothing else on the screen.
 */
export const ResultLine = ({
  content: {title, text, actions},
  separated,
  firstRef,
  up,
  left,
  onFocus,
}: ResultLineProps) => (
  <View style={styles.line}>
    {separated ? <View style={styles.separator} /> : null}
    {title !== undefined ? (
      <Text weight="medium" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    ) : null}
    <Text numberOfLines={1} style={styles.text}>
      {text}
    </Text>
    {actions ? (
      <View style={styles.actions}>
        {actions.map(({label, onPress}, index) => (
          <FocusButton
            key={label}
            ref={index === 0 ? firstRef : undefined}
            label={label}
            small
            onPress={onPress}
            onFocusChange={(focused) => {
              if (focused) {
                onFocus();
              }
            }}
            nextFocus={index === 0 ? {up, left} : {up}}
          />
        ))}
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  line: {
    position: 'absolute',
    top: scale(862),
    right: scale(96),
    width: scale(620),
    height: scale(122),
  },
  separator: {
    position: 'absolute',
    top: scale(-9),
    left: 0,
    right: 0,
    height: scale(2),
    backgroundColor: colors.borderStrong,
  },
  title: {fontSize: scale(26), lineHeight: scale(34)},
  text: {
    fontSize: scale(24),
    lineHeight: scale(31),
    color: colors.textSecondary,
  },
  actions: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: scale(16),
  },
});
