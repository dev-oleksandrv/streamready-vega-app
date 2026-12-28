import {createPressGuard} from '~/modules/report/domain/pressGuard';

/** Plays [time, event] pairs on a screen opened at 0; true if any release counted. */
function play(events: readonly (readonly [number, 'down' | 'up'])[]): boolean {
  let at = 0;
  const guard = createPressGuard(() => at);
  return events
    .map(([time, event]) => {
      at = time;
      return event === 'up' ? guard.up() : (guard.down(), false);
    })
    .some(Boolean);
}

const repeats = (from: number, to: number, events: ('down' | 'up')[]) => {
  const all: [number, 'down' | 'up'][] = [];
  for (let at = from; at <= to; at += 50) {
    events.forEach((event) => all.push([at, event]));
  }
  return all;
};

it.each([
  [
    'a short press after a second',
    [
      [1000, 'down'],
      [1100, 'up'],
    ],
    true,
  ],
  [
    'a press in the first second',
    [
      [999, 'down'],
      [1100, 'up'],
    ],
    false,
  ],
  [
    'a held press',
    [
      [1500, 'down'],
      [2000, 'up'],
    ],
    false,
  ],
  ['OK held since the screen before', [[1500, 'up']], false],
  [
    'a held key that repeats as downs',
    [...repeats(1500, 1900, ['down']), [1950, 'up']],
    false,
  ],
  [
    'a held key that repeats as whole presses',
    [[10, 'down'], [10, 'up'], ...repeats(500, 3000, ['down', 'up'])],
    false,
  ],
  [
    'the second of two quick presses',
    [
      [900, 'down'],
      [980, 'up'],
      [1100, 'down'],
      [1180, 'up'],
    ],
    false,
  ],
  [
    'a new press after one that came too early',
    [
      [200, 'down'],
      [300, 'up'],
      [1400, 'down'],
      [1500, 'up'],
    ],
    true,
  ],
] as const)('%s', (_name, events, accepted) => {
  expect(play(events)).toBe(accepted);
});

it('a press that lost the focus does not count', () => {
  let at = 0;
  const guard = createPressGuard(() => at);
  at = 1500;
  guard.down();
  guard.cancel();
  at = 1600;
  expect(guard.up()).toBe(false);
});
