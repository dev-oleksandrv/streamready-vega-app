import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import type {View} from 'react-native';

/** Vega adds requestTVFocus to every view; the upstream typings lack it. */
type TvView = View & {requestTVFocus: () => void};

export function requestFocus(view: View | null): void {
  (view as TvView | null)?.requestTVFocus();
}

export interface BlockedFocusOptions {
  /** The main button can't take focus now. */
  blocked: boolean;
  /** The screen is on top; focus only moves there. */
  active?: boolean;
}

export interface BlockedFocus {
  mainRef: RefObject<View | null>;
  fallbackRef: RefObject<View | null>;
  /**
   * Goes on the main button. A new key remounts it: the platform may ignore
   * `focusable` changing on a mounted view, and a remount also drops a stale
   * focused look.
   */
  mainKey: string;
  /** Initial focus, for hasTVPreferredFocus; never true for both. */
  preferMain: boolean;
  preferFallback: boolean;
  onMainFocusChange: (focused: boolean) => void;
}

/**
 * Keeps exactly one button focused on a screen whose main button can leave the
 * D-pad order: focus moves to the fallback when the main button is blocked,
 * and stays where it is when the main button comes back.
 */
export function useBlockedFocus({
  blocked,
  active = true,
}: BlockedFocusOptions): BlockedFocus {
  const mainRef = useRef<View>(null);
  const fallbackRef = useRef<View>(null);
  const mainFocused = useRef(false);
  const wasBlocked = useRef(blocked);
  const focusLost = useRef(false);
  const [startedBlocked] = useState(blocked);
  // Once remounted, the main button must not grab focus as initial again.
  const [everBlocked, setEverBlocked] = useState(blocked);
  if (blocked && !everBlocked) {
    setEverBlocked(true);
  }

  useEffect(() => {
    if (blocked && !wasBlocked.current) {
      // A covered screen was left through its main button (Start).
      focusLost.current = mainFocused.current || !active;
      mainFocused.current = false;
    }
    wasBlocked.current = blocked;
    if (active && focusLost.current) {
      focusLost.current = false;
      // Unblocked again while covered: the main button can take it back.
      const target = blocked ? fallbackRef : mainRef;
      requestFocus(target.current);
    }
  }, [blocked, active]);

  const onMainFocusChange = useCallback((focused: boolean) => {
    mainFocused.current = focused;
  }, []);

  return {
    mainRef,
    fallbackRef,
    mainKey: blocked ? 'blocked' : 'open',
    preferMain: !everBlocked,
    preferFallback: startedBlocked,
    onMainFocusChange,
  };
}
