import {useCallback, useEffect, useRef, useState} from 'react';
import type {View} from 'react-native';

import {requestFocus} from '~/shared/ui';

export interface LineFocusOptions {
  /** The line has buttons now. */
  open: boolean;
  /** The screen is on top; focus only moves there. */
  active: boolean;
  /** Where the initial focus of the screen would be. */
  focusMain: () => void;
}

export interface LineFocus {
  /** The first button of the line. */
  first: View | null;
  setFirst: (view: View | null) => void;
  /** The main button focus was on last. */
  from: View | null;
  setFrom: (view: View | null) => void;
  onLineFocus: () => void;
}

/**
 * Leads the D-pad between the main buttons and the line in the other column,
 * and keeps focus on the screen when the line goes away under it.
 */
export function useLineFocus({
  open,
  active,
  focusMain,
}: LineFocusOptions): LineFocus {
  const [first, setFirst] = useState<View | null>(null);
  const [from, setFromView] = useState<View | null>(null);
  const inLine = useRef(false);
  const latest = useRef({first, focusMain});
  latest.current = {first, focusMain};

  const setFrom = useCallback(
    (view: View | null) => {
      inLine.current = false;
      // Without a line to come back from, a focus move renders nothing.
      if (open) {
        setFromView(view);
      }
    },
    [open],
  );
  const onLineFocus = useCallback(() => {
    inLine.current = true;
  }, []);

  useEffect(() => {
    // Runs when the screen is back on top or the line changes, not on focus moves.
    if (!active || !inLine.current) {
      return;
    }
    if (open) {
      requestFocus(latest.current.first);
    } else {
      inLine.current = false;
      latest.current.focusMain();
    }
  }, [open, active]);

  return {first, setFirst, from, setFrom, onLineFocus};
}
