// Anonymous counts 1.1.0

/*
 * The milestones of StreamReady. The record on the TV and the sending are in core.ts.
 */

import {createCore} from './core';
import type {CoreOptions} from './core';

export {RECEIVER, sendTo} from './core';

/** Call `mark` every time it happens: only the first time counts. */
export type Milestone = 'report_seen' | 'report_example' | 'report_interested';

export type Options = Omit<CoreOptions, 'app'>;

export interface Counters {
  mark(event: Milestone): void;
  /** false: forgets what waits, stops the request under way and sends nothing more. */
  setEnabled(on: boolean): void;
  /** The switch. true until the first `flush` has read the choice, false where counting is not allowed. */
  readonly enabled: boolean;
  /**
   * Saves and sends. Call it after the first frame of every start, also when nothing has happened: the first call notes
   * the day and the version of the first start. Then call it after every `mark`. No need to wait for it.
   */
  flush(): Promise<void>;
}

const MILESTONES: Milestone[] = ['report_seen', 'report_example', 'report_interested'];
/** Not a milestone and never sent: it only notes the day of the first start. */
const START = 'start';

export function createCounters(options: Options): Counters {
  const core = createCore(
    {...options, app: 'streamready'},
    {
      numbers: {},
      note: ({event, add}) => {
        if (MILESTONES.some(milestone => milestone === event)) add(event);
      },
    },
  );
  return {
    mark: event => core.mark(event),
    setEnabled: core.setEnabled,
    get enabled() {
      return core.enabled;
    },
    flush() {
      core.mark(START);
      return core.flush();
    },
  };
}
