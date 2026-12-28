import {I18nManager} from '@amazon-devices/react-native-kepler';

import {RECEIVER, sendTo} from './streamready';

/** The store package. `pnpm run build:test` bundles packageKind.testbuild.ts instead (metro.config.js). */
export const isTestBuild = false;
export const timeZone = (): unknown => I18nManager.getSystemTimezone();
export const post = sendTo(RECEIVER);
