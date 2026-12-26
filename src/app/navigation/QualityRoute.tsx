import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback, useMemo} from 'react';

import {QualityScreen, useSession} from '~/modules/speedtest';

import {selectQualityView, useResultVerdict} from '../selectors';
import type {RootStackParamList} from './routes';

export const QualityRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Quality'>) => {
  const result = useSession((s) => s.result);
  const view = useResultVerdict(result);
  const back = useCallback(() => navigation.goBack(), [navigation]);
  const qualityView = useMemo(
    () =>
      result && view ? selectQualityView(result, view.verdict) : undefined,
    [result, view],
  );

  // Quality only opens on top of Result, whose route leaves for Home when the
  // result is gone; until then there is nothing to draw.
  if (!result || !qualityView) {
    return null;
  }
  return (
    <QualityScreen
      downloadBps={result.downloadBps}
      levels={qualityView.levels}
      laggy={qualityView.laggy}
      onBack={back}
    />
  );
};
