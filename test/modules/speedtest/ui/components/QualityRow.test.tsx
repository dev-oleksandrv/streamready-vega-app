import {render, screen} from '@testing-library/react-native';
import React from 'react';

import {QualityRow} from '~/modules/speedtest/ui/components/QualityRow';
import {colors} from '~/shared/ui';
import {flatStyle} from '../../../../support/style';

describe('QualityRow', () => {
  test.each([
    [13.2, '13.2 Mbps to spare', colors.lime],
    [0, 'Just enough', colors.lime],
    [-8.7, '8.7 Mbps short', colors.coral],
  ])('margin %s shows "%s"', (marginMbps, text, color) => {
    render(<QualityRow level={{id: 'uhd', minMbps: 25, marginMbps}} />);
    expect(screen.getByText('4K Ultra HD')).toBeTruthy();
    expect(screen.getByText('Typically needs 25 Mbps')).toBeTruthy();
    expect(flatStyle(screen.getByText(text)).color).toBe(color);
  });

  it('is not focusable', () => {
    render(<QualityRow level={{id: 'hd', minMbps: 3, marginMbps: 1}} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
