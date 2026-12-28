import type {NativeStackScreenProps} from '@amazon-devices/react-navigation__native-stack';
import React, {useCallback} from 'react';

import {ThanksScreen} from '~/modules/report';

import type {RootStackParamList} from './routes';

export const ReportThanksRoute = ({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'ReportThanks'>) => {
  const goBack = useCallback(() => navigation.goBack(), [navigation]);
  return <ThanksScreen onBack={goBack} />;
};
