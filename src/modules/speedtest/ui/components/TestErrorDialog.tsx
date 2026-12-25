import React from 'react';

import {Dialog, FocusButton} from '~/shared/ui';

import {testContent as copy} from '../../content';
import type {TestErrorVariant} from '../../domain/errorVariant';

export interface TestErrorDialogProps {
  /** Hidden when undefined. */
  variant?: TestErrorVariant;
  offline: boolean;
  dailyLimitReached: boolean;
  onRetry: () => void;
  onHome: () => void;
}

export const TestErrorDialog = ({
  variant,
  offline,
  dailyLimitReached,
  onRetry,
  onHome,
}: TestErrorDialogProps) => {
  if (!variant) {
    return null;
  }
  // Retrying offline would fail at once; wait for the network instead.
  const waiting = variant === 'connectionLost' && offline;
  let hint: string | undefined;
  if (dailyLimitReached) {
    hint = copy.dailyLimit;
  } else if (waiting) {
    hint = copy.waiting;
  }
  return (
    <Dialog
      visible
      title={copy.errors[variant].title}
      body={copy.errors[variant].body}
      hint={hint}
      actions={
        <>
          <FocusButton
            label={copy.retry}
            variant="primary"
            disabled={dailyLimitReached || waiting}
            onPress={onRetry}
            hasTVPreferredFocus
          />
          <FocusButton label={copy.home} onPress={onHome} />
        </>
      }
    />
  );
};
