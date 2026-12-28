import {DAILY_TEST_LIMIT} from '~/modules/speedtest';

export const homeContent = {
  eyebrow: 'Streaming check',
  headline: 'Will your TV stream in 4K?',
  sub: 'One press. About 25 seconds. A clear answer about buffering — not just megabits.',
  subDailyLimit: `You've already run ${DAILY_TEST_LIMIT} tests today. You can run the next one after midnight.`,
  start: {
    label: 'Start',
    pressOk: 'Press OK',
    offline: 'You are offline',
    consent: 'Privacy consent withdrawn',
    nextTestIn: 'Next test in',
    nextTest: 'Next test',
    tomorrow: 'Tomorrow',
    dailyLimit: `Daily limit: ${DAILY_TEST_LIMIT} tests`,
  },
  deviceCard: {
    title: 'Device & connection',
  },
  privacyCard: {
    title: 'Privacy Policy',
    subtitle: 'What we collect · your choices',
  },
  historyCard: {
    title: 'History',
  },
  sound: 'Sound',
  usageCounts: {
    label: 'Anonymous usage counts',
    state: {on: 'On', off: 'Off'},
    on: 'Tells us if people want\na monthly report, with\nno name or account.',
    off: 'Sends us nothing.\nSpeed tests work\nthe same.',
  },
} as const;
