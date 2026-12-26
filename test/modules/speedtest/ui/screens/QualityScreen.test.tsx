import {fireEvent, render, screen} from '@testing-library/react-native';
import React from 'react';

import {QualityScreen} from '~/modules/speedtest';
import {qualityLevels} from '~/modules/verdict';

function setup(mbps: number, laggy = false) {
  const onBack = jest.fn();
  render(
    <QualityScreen
      downloadBps={mbps * 1e6}
      levels={qualityLevels(mbps * 1e6)}
      laggy={laggy}
      onBack={onBack}
    />,
  );
  return onBack;
}

describe('QualityScreen', () => {
  it('shows the measured speed and the four levels in order', () => {
    setup(16.3);
    expect(screen.getByText('QUALITY LEVELS')).toBeTruthy();
    expect(screen.getByText('16.3 Mbps')).toBeTruthy();
    expect(
      screen
        .getAllByText(
          /^(HD 720p|Full HD 1080p|4K Ultra HD|Two 4K TVs at once)$/,
        )
        .map((n) => n.props.children),
    ).toEqual([
      'HD 720p',
      'Full HD 1080p',
      '4K Ultra HD',
      'Two 4K TVs at once',
    ]);
  });

  it('shows what is left over and what is missing', () => {
    setup(16.3);
    expect(screen.getByText('13.3 Mbps to spare')).toBeTruthy();
    expect(screen.getByText('11.3 Mbps to spare')).toBeTruthy();
    expect(screen.getByText('8.7 Mbps short')).toBeTruthy();
    expect(screen.getByText('33.7 Mbps short')).toBeTruthy();
  });

  it('has a headline that is true at any speed', () => {
    setup(2.1);
    expect(screen.getByText('Your speed at each quality level.')).toBeTruthy();
  });

  it.each([
    [92, '92 Mbps', '67 Mbps to spare', '42 Mbps to spare'],
    [33.3, '33.3 Mbps', '8.3 Mbps to spare', '16.7 Mbps short'],
    [20, '20 Mbps', '5 Mbps short', '30 Mbps short'],
  ])('%s: no ".0", and the margins add up', (mbps, speed, uhd, uhd2x) => {
    setup(mbps);
    expect(screen.getByText(speed)).toBeTruthy();
    expect(screen.getByText(uhd)).toBeTruthy();
    expect(screen.getByText(uhd2x)).toBeTruthy();
    expect(screen.queryByText(/\.0 Mbps/)).toBeNull();
  });

  it('shows the lag note only when laggy', () => {
    setup(142, true);
    expect(screen.getByText(/video can still stall/)).toBeTruthy();
    screen.unmount();
    setup(142);
    expect(screen.queryByText(/video can still stall/)).toBeNull();
  });

  it('has one button, Back to result, that calls onBack', () => {
    const onBack = setup(16);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', {name: 'Back to result'}));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
