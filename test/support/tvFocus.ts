import {act, screen} from '@testing-library/react-native';
import type {ReactTestInstance} from 'react-test-renderer';

import {colors} from '~/shared/ui';

import {flatStyle} from './style';

/**
 * A stand-in for the platform's D-pad focus: one view at a time, and only a
 * focusable one. jestSetup routes View.requestTVFocus here.
 */
const hosts = (match: (node: ReactTestInstance) => boolean) =>
  screen.root.findAll((node) => typeof node.type === 'string' && match(node));

const label = (node: ReactTestInstance): string =>
  node.props.accessibilityLabel as string;

export const isFocusable = (name: string): boolean =>
  hosts((n) => label(n) === name).some(
    (n) => n.props.focusable !== false || n.props.accessible !== false,
  );

/** Labels of everything drawn with the lime focus frame. */
export const framed = (): string[] =>
  hosts((n) => flatStyle(n).borderColor === colors.lime).map(label);

export function moveFocus(name: string): void {
  if (!isFocusable(name)) {
    throw new Error(`"${name}" can't take focus`);
  }
  hosts((n) => n.props.onBlur && label(n) !== name).forEach((n) =>
    n.props.onBlur(),
  );
  hosts((n) => label(n) === name)[0].props.onFocus();
}

/** Applies hasTVPreferredFocus, as the platform does when a screen mounts. */
export function applyInitialFocus(): void {
  const preferred = hosts((n) => n.props.hasTVPreferredFocus === true);
  if (preferred.length !== 1) {
    throw new Error(`${preferred.length} views want the initial focus`);
  }
  act(() => moveFocus(label(preferred[0])));
}
