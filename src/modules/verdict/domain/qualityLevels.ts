import {roundMbps} from '~/shared/lib/format';

import type {StreamCheckId} from './evaluate';
import {shownMbps} from './shownMbps';
import {STREAM_CHECKS} from './thresholds';

export interface QualityLevel {
  id: StreamCheckId;
  minMbps: number;
  /** Shown download minus the minimum: what is left over, or missing when negative. */
  marginMbps: number;
}

/** Download only: lag never changes how much speed a quality needs. */
export function qualityLevels(downloadBps: number): readonly QualityLevel[] {
  const dl = shownMbps(downloadBps);
  return STREAM_CHECKS.map(({id, minMbps}) => ({
    id,
    minMbps,
    // Rounded again: 5.1 - 5 is 0.0999… in floating point.
    marginMbps: roundMbps((dl - minMbps) * 1e6),
  }));
}
