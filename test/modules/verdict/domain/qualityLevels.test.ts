import {qualityLevels, STREAM_CHECKS} from '~/modules/verdict';

const bps = (mbps: number) => Math.round(mbps * 1_000_000);

function margin(id: string, downloadBps: number) {
  return qualityLevels(downloadBps).find((l) => l.id === id)?.marginMbps;
}

describe('qualityLevels', () => {
  it('has the STREAM_CHECKS levels and minimums, in order', () => {
    expect(
      qualityLevels(bps(10)).map(({id, minMbps}) => ({id, minMbps})),
    ).toEqual(STREAM_CHECKS);
  });

  test.each(STREAM_CHECKS.map((c) => [c.id, c.minMbps] as const))(
    '%s: the margin turns at exactly %s Mbps',
    (id, min) => {
      expect(margin(id, bps(min - 0.1))).toBe(-0.1);
      expect(margin(id, bps(min))).toBe(0);
      expect(margin(id, bps(min + 0.1))).toBe(0.1);
    },
  );

  it('compares the download as shown', () => {
    // 24.96 shows as "25.0"; 186.4 shows as "186".
    expect(margin('uhd', 24_960_000)).toBe(0);
    expect(margin('uhd', 186_400_000)).toBe(161);
  });

  test.each([NaN, -1, Infinity])('%s counts as no speed', (input) => {
    expect(margin('hd', input)).toBe(-3);
  });
});
