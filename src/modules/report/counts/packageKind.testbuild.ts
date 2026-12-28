import {I18nManager} from '@amazon-devices/react-native-kepler';

import {RECEIVER, sendTo, type Options} from './streamready';

/**
 * Replaces packageKind.ts in packages for our own checks: the time zone is
 * always a US one, and each answer goes to the log. scripts/check-package.sh
 * looks for MARK: it must be in these packages and in no other.
 */
const MARK = 'streamready-test-build zone=America/New_York';

export const isTestBuild = true;
export const timeZone = (): unknown => MARK.slice(MARK.indexOf('=') + 1);

const realZone = (): string => {
  try {
    return JSON.stringify(I18nManager.getSystemTimezone()) ?? 'nothing';
  } catch (error) {
    return String(error);
  }
};

const send = sendTo(RECEIVER);

export const post: Options['send'] = async (body, signal) => {
  const {event} = JSON.parse(body) as {event: string};
  const log = (answer: unknown) =>
    // Not createLogger: it is silent in release builds, and this is one.
    console.log(`${MARK}, the TV says ${realZone()}, ${event}: ${answer}`);
  try {
    const status = await send(body, signal);
    log(status);
    return status;
  } catch (error) {
    log(error);
    throw error;
  }
};
