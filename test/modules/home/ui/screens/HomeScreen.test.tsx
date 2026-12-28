import {act, fireEvent, render, screen} from '@testing-library/react-native';
import React from 'react';

import {HomeScreen, type HomeScreenProps} from '~/modules/home';
import {
  applyInitialFocus,
  framed,
  isFocusable,
  moveFocus,
} from '../../../../support/tvFocus';

const props = (over: Partial<HomeScreenProps> = {}): HomeScreenProps => ({
  start: {ok: true},
  cooldownSeconds: 0,
  deviceSubtitle: 'Vega OS · Wi‑Fi 5',
  historySubtitle: '12 saved results',
  soundEnabled: true,
  onStart: jest.fn(),
  onOpenDevice: jest.fn(),
  onOpenPrivacy: jest.fn(),
  onOpenHistory: jest.fn(),
  onSoundChange: jest.fn(),
  ...over,
});

describe('HomeScreen', () => {
  it('shows the hero copy and Start', () => {
    render(<HomeScreen {...props()} />);
    expect(screen.getByText('Will your TV stream in 4K?')).toBeTruthy();
    expect(screen.getByText(/One press\. About 25 seconds\./)).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Start'})).toBeTruthy();
  });

  it('shows the device card with its subtitle and opens it', () => {
    const p = props();
    render(<HomeScreen {...p} />);
    expect(screen.getByText('Vega OS · Wi‑Fi 5')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'Device & connection'}));
    expect(p.onOpenDevice).toHaveBeenCalledTimes(1);
  });

  it('opens privacy from the Privacy Policy card', () => {
    const p = props();
    render(<HomeScreen {...p} />);
    fireEvent.press(screen.getByRole('button', {name: 'Privacy Policy'}));
    expect(p.onOpenPrivacy).toHaveBeenCalledTimes(1);
  });

  it('shows the history card with its subtitle and opens it', () => {
    const p = props();
    render(<HomeScreen {...p} />);
    expect(screen.getByText('12 saved results')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'History'}));
    expect(p.onOpenHistory).toHaveBeenCalledTimes(1);
  });

  test.each([true, false])('Sound shows %s and flips it', (soundEnabled) => {
    const p = props({soundEnabled});
    render(<HomeScreen {...p} />);
    const toggle = screen.getByRole('switch', {
      name: 'Sound',
      checked: soundEnabled,
    });
    fireEvent.press(toggle);
    expect(p.onSoundChange).toHaveBeenCalledWith(!soundEnabled);
  });

  test.each([
    [true, 'On', /Tells us if people want/],
    [false, 'Off', /Sends us nothing/],
  ])('Usage counts show %s and flip it', (usageCounts, state, note) => {
    const onUsageCountsChange = jest.fn();
    render(<HomeScreen {...props({usageCounts, onUsageCountsChange})} />);
    expect(screen.getByText(state)).toBeTruthy();
    expect(screen.getByText(note)).toBeTruthy();
    fireEvent.press(
      screen.getByRole('switch', {
        name: 'Anonymous usage counts',
        checked: usageCounts,
      }),
    );
    expect(onUsageCountsChange).toHaveBeenCalledWith(!usageCounts);
  });

  it('has no usage counts switch where nothing is counted', () => {
    render(<HomeScreen {...props()} />);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
  });

  it('Start calls onStart when ready', () => {
    const p = props();
    render(<HomeScreen {...p} />);
    fireEvent.press(screen.getByRole('button', {name: 'Start'}));
    expect(p.onStart).toHaveBeenCalledTimes(1);
  });

  describe('daily limit', () => {
    const limited = {ok: false, reason: 'dailyLimit'} as const;

    it('says why instead of "One press"', () => {
      render(<HomeScreen {...props({start: limited})} />);
      expect(screen.queryByText(/One press/)).toBeNull();
      expect(
        screen.getByText(
          "You've already run 20 tests today. You can run the next one after midnight.",
        ),
      ).toBeTruthy();
    });

    it('starts on Device; after midnight focus stays and Start is back', () => {
      render(<HomeScreen {...props({start: limited})} />);
      applyInitialFocus();
      expect(framed()).toEqual(['Device & connection']);
      expect(isFocusable('Start')).toBe(false);
      screen.rerender(<HomeScreen {...props()} />);
      expect(framed()).toEqual(['Device & connection']);
      expect(isFocusable('Start')).toBe(true);
      expect(
        screen.getByRole('button', {name: 'Start'}).props.hasTVPreferredFocus,
      ).toBe(false);
    });

    it('reached and over while covered: Start takes focus back', () => {
      render(<HomeScreen {...props()} />);
      applyInitialFocus();
      screen.rerender(
        <HomeScreen {...props({start: limited, active: false})} />,
      );
      screen.rerender(<HomeScreen {...props({active: false})} />);
      expect(framed()).toEqual([]);
      screen.rerender(<HomeScreen {...props()} />);
      expect(framed()).toEqual(['Start']);
    });

    it('leaves focus on another card when the limit starts', () => {
      render(
        <HomeScreen {...props({start: {ok: false, reason: 'offline'}})} />,
      );
      act(() => moveFocus('History'));
      screen.rerender(<HomeScreen {...props({start: limited})} />);
      expect(framed()).toEqual(['History']);
    });
  });

  it.each(['offline', 'consent', 'cooldown'] as const)(
    '%s keeps the initial focus on Start',
    (reason) => {
      render(<HomeScreen {...props({start: {ok: false, reason}})} />);
      applyInitialFocus();
      expect(isFocusable('Start')).toBe(true);
      expect(
        screen.getByRole('button', {name: 'Start'}).props.hasTVPreferredFocus,
      ).toBe(true);
    },
  );

  it('has no debug card', () => {
    render(<HomeScreen {...props()} />);
    expect(screen.queryByText('Speed test (debug)')).toBeNull();
  });
});
