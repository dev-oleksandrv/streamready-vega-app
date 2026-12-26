import React from 'react';

import {FocusButton, useBlockedFocus} from '~/shared/ui';

import {testContent as copy} from '../../content';

export interface TestErrorActionsProps {
  /** Greys Try again; it keeps focus. */
  waiting: boolean;
  /** Greys Try again and takes it out of the D-pad order. */
  dailyLimitReached: boolean;
  onRetry: () => void;
  onHome: () => void;
}

/** Mounts with the error dialog, so the initial focus fits that moment. */
export const TestErrorActions = ({
  waiting,
  dailyLimitReached,
  onRetry,
  onHome,
}: TestErrorActionsProps) => {
  const focus = useBlockedFocus({blocked: dailyLimitReached});
  return (
    <>
      <FocusButton
        key={focus.mainKey}
        ref={focus.mainRef}
        label={copy.retry}
        variant="primary"
        disabled={dailyLimitReached || waiting}
        focusable={!dailyLimitReached}
        onPress={onRetry}
        onFocusChange={focus.onMainFocusChange}
        hasTVPreferredFocus={focus.preferMain}
      />
      <FocusButton
        ref={focus.fallbackRef}
        label={copy.home}
        onPress={onHome}
        hasTVPreferredFocus={focus.preferFallback}
      />
    </>
  );
};
