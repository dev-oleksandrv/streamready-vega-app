import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';

import {resolveFocusLook} from './focusLook';
import {scale} from './scale';
import {Text} from './Text';
import {colors, focus, radii} from './tokens';

export interface FocusSwitchProps {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Says the state next to the track, and outlines the track when off. */
  stateLabels?: {on: string; off: string};
  hasTVPreferredFocus?: boolean;
  testID?: string;
}

/** A pill with a label and an on/off track; OK flips it. */
export const FocusSwitch = ({
  label,
  value,
  onValueChange,
  stateLabels,
  hasTVPreferredFocus,
  testID,
}: FocusSwitchProps) => {
  const [focused, setFocused] = useState(false);
  const look = resolveFocusLook('secondary', focused, false);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{checked: value}}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => onValueChange(!value)}
      style={[
        styles.pill,
        {
          borderColor: look.borderColor,
          backgroundColor: look.backgroundColor,
          transform: [{scale: look.scale}],
        },
      ]}>
      <Text weight="medium" style={[styles.label, {color: look.textColor}]}>
        {label}
      </Text>
      {stateLabels ? (
        <Text style={[styles.state, !value && styles.stateOff]}>
          {value ? stateLabels.on : stateLabels.off}
        </Text>
      ) : null}
      <View style={[styles.track, value ? styles.trackOn : styles.trackOff]}>
        {stateLabels && !value ? <View style={styles.outline} /> : null}
        <View style={[styles.knob, value ? styles.knobOn : styles.knobOff]} />
      </View>
    </Pressable>
  );
};

const KNOB_INSET = 5;

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(20),
    paddingVertical: scale(16),
    paddingLeft: scale(36),
    paddingRight: scale(20),
    borderRadius: scale(radii.pill),
    borderWidth: scale(focus.borderWidth),
  },
  label: {fontSize: scale(28)},
  // One width for both words, so the pill never changes size.
  state: {
    width: scale(48),
    marginRight: scale(-6),
    textAlign: 'right',
    fontSize: scale(28),
  },
  stateOff: {color: colors.textSecondary},
  track: {
    width: scale(76),
    height: scale(44),
    borderRadius: scale(radii.pill),
  },
  trackOn: {backgroundColor: colors.lime},
  trackOff: {backgroundColor: colors.borderStrong},
  outline: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: scale(radii.pill),
    borderWidth: scale(2),
    borderColor: colors.textMuted,
  },
  knob: {
    position: 'absolute',
    top: scale(KNOB_INSET),
    width: scale(34),
    height: scale(34),
    borderRadius: scale(17),
  },
  knobOn: {left: scale(37), backgroundColor: colors.onLime},
  knobOff: {left: scale(KNOB_INSET), backgroundColor: colors.textMuted},
});
