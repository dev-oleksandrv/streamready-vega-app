import React, {useCallback, useState, type Ref} from 'react';
import {Pressable, StyleSheet, type View} from 'react-native';

import {resolveFocusLook, type FocusVariant} from './focusLook';
import {scale} from './scale';
import {Spinner} from './Spinner';
import {Text} from './Text';
import {focus, radii} from './tokens';

export interface FocusButtonProps {
  label: string;
  onPress: () => void;
  variant?: FocusVariant;
  /** Stays focusable so D-pad focus never jumps; presses are ignored. */
  disabled?: boolean;
  /** False takes it out of the D-pad order; remount it (key) to change this. */
  focusable?: boolean;
  loading?: boolean;
  hasTVPreferredFocus?: boolean;
  /** Result-row size: 32 px side padding instead of 40. */
  compact?: boolean;
  /** Scaled px; keeps the width steady while the label changes (cooldown). */
  minWidth?: number;
  onFocusChange?: (focused: boolean) => void;
  ref?: Ref<View>;
  testID?: string;
}

export const FocusButton = ({
  label,
  onPress,
  variant = 'secondary',
  disabled = false,
  focusable = true,
  loading = false,
  hasTVPreferredFocus,
  compact = false,
  minWidth,
  onFocusChange,
  ref,
  testID,
}: FocusButtonProps) => {
  const [focused, setFocused] = useState(false);
  const look = resolveFocusLook(variant, focused, disabled);
  const inert = disabled || loading;

  const handlePress = useCallback(() => {
    if (!inert) {
      onPress();
    }
  }, [inert, onPress]);

  const changeFocus = (next: boolean) => {
    setFocused(next);
    onFocusChange?.(next);
  };

  return (
    <Pressable
      ref={ref}
      // Vega focuses a view when either one is true.
      focusable={focusable}
      accessible={focusable}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled, busy: loading}}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onFocus={() => changeFocus(true)}
      onBlur={() => changeFocus(false)}
      onPress={handlePress}
      style={[
        styles.base,
        compact && styles.compact,
        minWidth !== undefined && [styles.fixedWidth, {minWidth}],
        {
          borderColor: look.borderColor,
          backgroundColor: look.backgroundColor,
          transform: [{scale: look.scale}],
        },
      ]}>
      {loading ? <Spinner color={look.textColor} /> : null}
      <Text
        weight={variant === 'primary' ? 'semibold' : 'medium'}
        style={[styles.label, {color: look.textColor}]}>
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: scale(16),
    paddingVertical: scale(22),
    paddingHorizontal: scale(40),
    borderRadius: scale(radii.pill),
    borderWidth: scale(focus.borderWidth),
  },
  compact: {paddingHorizontal: scale(32)},
  fixedWidth: {justifyContent: 'center'},
  label: {
    fontSize: scale(28),
  },
});
