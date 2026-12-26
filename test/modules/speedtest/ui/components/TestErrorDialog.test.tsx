import {fireEvent, render, screen} from '@testing-library/react-native';
import React from 'react';

import {TestErrorDialog} from '~/modules/speedtest/ui/components/TestErrorDialog';
import {
  applyInitialFocus,
  framed,
  isFocusable,
} from '../../../../support/tvFocus';

const handlers = () => ({
  dailyLimitReached: false,
  onRetry: jest.fn(),
  onHome: jest.fn(),
});

describe('TestErrorDialog', () => {
  it('renders nothing without a variant', () => {
    render(<TestErrorDialog offline={false} {...handlers()} />);
    expect(screen.queryByRole('button', {name: 'Try again'})).toBeNull();
  });

  it.each([
    ['connectionLost', 'Connection lost.'],
    ['serversUnavailable', 'Test servers are busy.'],
    ['interrupted', "The test didn't finish."],
  ] as const)('%s shows its title and both actions', (variant, title) => {
    const h = handlers();
    render(<TestErrorDialog variant={variant} offline={false} {...h} />);
    expect(screen.getByText(title)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'Try again'}));
    fireEvent.press(screen.getByRole('button', {name: 'Back to home'}));
    expect(h.onRetry).toHaveBeenCalledTimes(1);
    expect(h.onHome).toHaveBeenCalledTimes(1);
  });

  it('connection lost while offline: retry disabled with a hint', () => {
    const h = handlers();
    render(<TestErrorDialog variant="connectionLost" offline {...h} />);
    expect(screen.getByText('Waiting for connection…')).toBeTruthy();
    const retry = screen.getByRole('button', {name: 'Try again'});
    expect(retry.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(retry);
    expect(h.onRetry).not.toHaveBeenCalled();
  });

  it('daily limit: retry disabled with the reason, home still works', () => {
    const h = {...handlers(), dailyLimitReached: true};
    render(<TestErrorDialog variant="connectionLost" offline {...h} />);
    expect(screen.getByText(/20 tests today, the daily limit/)).toBeTruthy();
    fireEvent.press(screen.getByText('Try again'));
    expect(h.onRetry).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', {name: 'Back to home'}));
    expect(h.onHome).toHaveBeenCalledTimes(1);
  });

  it('daily limit: Back to home has the focus, also after midnight', () => {
    const h = handlers();
    const dialog = (dailyLimitReached: boolean) => (
      <TestErrorDialog
        variant="interrupted"
        offline={false}
        {...h}
        dailyLimitReached={dailyLimitReached}
      />
    );
    render(dialog(true));
    applyInitialFocus();
    expect(framed()).toEqual(['Back to home']);
    expect(isFocusable('Try again')).toBe(false);
    screen.rerender(dialog(false));
    expect(framed()).toEqual(['Back to home']);
    expect(isFocusable('Try again')).toBe(true);
  });

  it.each([
    [true, 0],
    [false, 1],
  ])(
    'daily limit %s: advice to run it again shows %i times',
    (limit, times) => {
      render(
        <TestErrorDialog
          variant="interrupted"
          offline={false}
          {...handlers()}
          dailyLimitReached={limit}
        />,
      );
      expect(
        screen.queryAllByText(/Running it again usually works/),
      ).toHaveLength(times);
    },
  );

  it('other variants ignore offline', () => {
    render(<TestErrorDialog variant="interrupted" offline {...handlers()} />);
    expect(screen.queryByText('Waiting for connection…')).toBeNull();
  });
});
