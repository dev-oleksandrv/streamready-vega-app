import type {PrivacyMode} from '~/modules/privacy';

export type RootStackParamList = {
  Home: undefined;
  Privacy: {mode: PrivacyMode};
  Device: undefined;
  Test: undefined;
  Result: undefined;
  Latency: undefined;
  Quality: undefined;
  History: undefined;
  ReportExample: undefined;
  ReportThanks: undefined;
};
