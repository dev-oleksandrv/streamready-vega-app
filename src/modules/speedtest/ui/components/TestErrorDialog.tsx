import React from 'react';

import {Dialog} from '~/shared/ui';

import {testContent as copy} from '../../content';
import type {TestErrorVariant} from '../../domain/errorVariant';
import {TestErrorActions} from './TestErrorActions';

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
  let body: string = copy.errors[variant].body;
  if (variant === 'interrupted' && !dailyLimitReached) {
    body = `${body} ${copy.rerun}`;
  }
  return (
    <Dialog
      visible
      title={copy.errors[variant].title}
      body={body}
      hint={hint}
      actions={
        <TestErrorActions
          waiting={waiting}
          dailyLimitReached={dailyLimitReached}
          onRetry={onRetry}
          onHome={onHome}
        />
      }
    />
  );
};
