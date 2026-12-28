/** An answer pressed sooner than this after the screen opens is an accident. */
export const ANSWER_DELAY_MS = 1000;
/** Held longer than this, OK is not a press; the platform's long press. */
export const HOLD_MS = 500;
/** A press this soon after the last one is a repeat of a held key, or a double press. */
export const REPEAT_GAP_MS = 300;

export interface PressGuard {
  /** OK went down. */
  down(): void;
  /** OK came up: true if it was a short, new press. */
  up(): boolean;
  /** Focus left the button while OK was down. */
  cancel(): void;
}

/**
 * Tells a deliberate OK from one that is held, repeated or left over from the
 * screen before. `now` must not jump, so not the wall clock.
 */
export function createPressGuard(now: () => number): PressGuard {
  const openedAt = now();
  let lastEventAt = -Infinity;
  let downAt: number | undefined;
  let valid = false;
  return {
    down: () => {
      const at = now();
      valid =
        downAt === undefined &&
        at - openedAt >= ANSWER_DELAY_MS &&
        at - lastEventAt >= REPEAT_GAP_MS;
      downAt = downAt ?? at;
      lastEventAt = at;
    },
    up: () => {
      const at = now();
      const accepted = valid && downAt !== undefined && at - downAt < HOLD_MS;
      valid = false;
      downAt = undefined;
      lastEventAt = at;
      return accepted;
    },
    cancel: () => {
      valid = false;
      downAt = undefined;
    },
  };
}
