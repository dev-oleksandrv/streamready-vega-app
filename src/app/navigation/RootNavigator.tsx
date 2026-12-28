import {NavigationContainer} from '@amazon-devices/react-navigation__native';
import {createNativeStackNavigator} from '@amazon-devices/react-navigation__native-stack';
import React from 'react';
import {StyleSheet, View} from 'react-native';

import {useConsent, useConsentHydrated} from '~/modules/privacy';
import {colors} from '~/shared/ui';

import {useColdStartInsights} from '../hooks/useColdStartInsights';
import {useExitConfirm} from '../hooks/useExitConfirm';
import {useNativeSplash} from '../hooks/useNativeSplash';
import {useVpnRefresh} from '../hooks/useVpnRefresh';
import {AppHeader} from '../layout/AppHeader';
import {ExitDialog} from '../layout/ExitDialog';
import {SplashScreen} from '../screens/SplashScreen';
import {DeviceRoute} from './DeviceRoute';
import {HistoryRoute} from './HistoryRoute';
import {HomeRoute} from './HomeRoute';
import {LatencyRoute} from './LatencyRoute';
import {PrivacyRoute} from './PrivacyRoute';
import {ReportExampleRoute} from './ReportExampleRoute';
import {ReportThanksRoute} from './ReportThanksRoute';
import {ResultRoute} from './ResultRoute';
import type {RootStackParamList} from './routes';
import {QualityRoute} from './QualityRoute';
import {TestRoute} from './TestRoute';

const Stack = createNativeStackNavigator<RootStackParamList>();

const screenOptions = {
  headerShown: false,
  animation: 'none',
  contentStyle: {backgroundColor: colors.background},
} as const;

export const RootNavigator = () => {
  const hydrated = useConsentHydrated();
  const status = useConsent((s) => s.status);
  const insightsSettled = useColdStartInsights(hydrated, status);
  useVpnRefresh();
  const ready = hydrated && insightsSettled;
  useNativeSplash(ready);
  // Subscribes during the splash, before the navigator's own Back handler.
  const exitConfirm = useExitConfirm(ready);

  if (!ready) {
    return <SplashScreen />;
  }

  // Read once when the stack mounts; later consent changes don't move the root.
  const initialRouteName = status === 'accepted' ? 'Home' : 'Privacy';

  return (
    <View style={styles.root}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName={initialRouteName}
          screenOptions={screenOptions}>
          <Stack.Screen name="Home" component={HomeRoute} />
          <Stack.Screen
            name="Privacy"
            component={PrivacyRoute}
            initialParams={{mode: 'gate'}}
          />
          <Stack.Screen name="Device" component={DeviceRoute} />
          <Stack.Screen name="Test" component={TestRoute} />
          <Stack.Screen name="Result" component={ResultRoute} />
          <Stack.Screen name="Latency" component={LatencyRoute} />
          <Stack.Screen name="Quality" component={QualityRoute} />
          <Stack.Screen name="History" component={HistoryRoute} />
          <Stack.Screen name="ReportExample" component={ReportExampleRoute} />
          <Stack.Screen name="ReportThanks" component={ReportThanksRoute} />
        </Stack.Navigator>
      </NavigationContainer>
      <AppHeader />
      <ExitDialog
        visible={exitConfirm.visible}
        onStay={exitConfirm.stay}
        onExit={exitConfirm.exit}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
});
