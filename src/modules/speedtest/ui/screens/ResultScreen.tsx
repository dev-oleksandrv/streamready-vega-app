import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';

import {verdictContent, type Verdict} from '~/modules/verdict';
import {formatMbps, formatMs} from '~/shared/lib/format';
import {
  colors,
  FocusButton,
  requestFocus,
  scale,
  ScreenLayout,
  Text,
  useBlockedFocus,
} from '~/shared/ui';

import {testContent} from '../../content';
import type {StartCheck} from '../../domain/canStartTest';
import type {SpeedTestResult} from '../../domain/engine';
import {DownloadCard} from '../components/DownloadCard';
import {ResultLine, type ResultLineContent} from '../components/ResultLine';
import {StatTile} from '../components/StatTile';
import {StreamCheck} from '../components/StreamCheck';
import {resultEyebrow} from '../resultText';
import {toneColor} from '../toneColor';
import {useLineFocus} from '../useLineFocus';

const copy = testContent.result;

export interface ResultScreenProps {
  result: SpeedTestResult;
  verdict: Verdict;
  /** Shown in the near-limit note; only read when `verdict.nearDeviceLimit`. */
  deviceLimitMbps?: number;
  now: number;
  /** Test again is greyed unless ok. */
  startCheck: StartCheck;
  /** > 0 appends "in Ns" to Test again. */
  cooldownSeconds: number;
  /** False while another screen covers this one. */
  active?: boolean;
  /** One line under the numbers; the app decides whether and which. */
  line?: ResultLineContent;
  onTestAgain: () => void;
  onOpenQuality: () => void;
  onOpenLatency: () => void;
  onOpenHistory: () => void;
}

export const ResultScreen = ({
  result,
  verdict,
  deviceLimitMbps,
  now,
  startCheck,
  cooldownSeconds,
  active = true,
  line,
  onTestAgain,
  onOpenQuality,
  onOpenLatency,
  onOpenHistory,
}: ResultScreenProps) => {
  const outcome = verdictContent.outcomes[verdict.outcome];
  // 2 × 2 grid, as in the design.
  const checkRows = [verdict.checks.slice(0, 2), verdict.checks.slice(2)];
  const note =
    verdict.nearDeviceLimit && deviceLimitMbps !== undefined
      ? copy.nearLimit(deviceLimitMbps)
      : undefined;

  const dailyLimit = !startCheck.ok && startCheck.reason === 'dailyLimit';
  const focus = useBlockedFocus({blocked: dailyLimit, active});
  const lagsRef = useRef<View>(null);
  const historyRef = useRef<View>(null);
  const lineFocus = useLineFocus({
    open: line?.actions !== undefined,
    active,
    focusMain: () =>
      requestFocus((dailyLimit ? focus.fallbackRef : focus.mainRef).current),
  });
  const toLine = {down: lineFocus.first};
  let testAgainLabel: string = copy.testAgain;
  if (dailyLimit) {
    testAgainLabel = copy.testAgainTomorrow;
  } else if (cooldownSeconds > 0) {
    testAgainLabel = copy.testAgainIn(cooldownSeconds);
  }

  return (
    <ScreenLayout style={styles.grid}>
      <View style={styles.left}>
        <Text weight="medium" style={styles.eyebrow}>
          {resultEyebrow(result, now).toUpperCase()}
        </Text>
        <View style={styles.verdict}>
          <Text
            weight="semibold"
            style={[styles.headline, {color: toneColor(verdict.tone)}]}>
            {outcome.headline}
          </Text>
          <Text style={styles.sub}>
            {verdictContent.outcomeSub(verdict.outcome, verdict.onWifi)}
          </Text>
        </View>
        <View style={styles.checks}>
          {checkRows.map((row, index) => (
            <View key={index} style={styles.checkRow}>
              {row.map((check) => (
                <StreamCheck
                  key={check.id}
                  label={verdictContent.checks[check.id]}
                  need={verdictContent.needs(check.minMbps)}
                  passed={check.passed}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <FocusButton
            key={focus.mainKey}
            ref={focus.mainRef}
            label={testAgainLabel}
            variant="primary"
            compact
            minWidth={scale(300)}
            disabled={!startCheck.ok}
            focusable={!dailyLimit}
            onPress={onTestAgain}
            onFocusChange={(focused) => {
              focus.onMainFocusChange(focused);
              if (focused) {
                lineFocus.setFrom(focus.mainRef.current);
              }
            }}
            nextFocus={toLine}
            hasTVPreferredFocus={focus.preferMain}
          />
          <FocusButton
            ref={focus.fallbackRef}
            label={copy.quality}
            compact
            onPress={onOpenQuality}
            onFocusChange={(focused) => {
              if (focused) {
                lineFocus.setFrom(focus.fallbackRef.current);
              }
            }}
            nextFocus={toLine}
            hasTVPreferredFocus={focus.preferFallback}
          />
          <FocusButton
            ref={lagsRef}
            label={copy.whyItLags}
            compact
            onPress={onOpenLatency}
            onFocusChange={(focused) => {
              if (focused) {
                lineFocus.setFrom(lagsRef.current);
              }
            }}
            nextFocus={toLine}
          />
          <FocusButton
            ref={historyRef}
            label={copy.history}
            compact
            onPress={onOpenHistory}
            onFocusChange={(focused) => {
              if (focused) {
                lineFocus.setFrom(historyRef.current);
              }
            }}
            nextFocus={{...toLine, right: lineFocus.first}}
          />
        </View>
      </View>
      <View style={styles.right}>
        <DownloadCard
          label={copy.download}
          value={formatMbps(result.downloadBps)}
          unit={testContent.units.mbps}
          note={note}
        />
        <View style={styles.tiles}>
          <StatTile
            label={copy.upload}
            value={formatMbps(result.uploadBps)}
            caption={testContent.units.mbps}
          />
          <StatTile
            label={copy.ping}
            value={formatMs(result.idleLatencyMs)}
            caption={copy.msIdle}
          />
          <StatTile
            label={copy.grade}
            value={verdict.grade}
            valueColor={toneColor(verdict.gradeTone)}
            caption={copy.loaded(formatMs(result.loadedLatencyMs))}
          />
        </View>
        {/* Not under the buttons: a two-line headline leaves no room there. */}
        {dailyLimit ? (
          <Text style={styles.limit}>{testContent.dailyLimit}</Text>
        ) : null}
      </View>
      {line ? (
        <ResultLine
          content={line}
          separated={dailyLimit}
          firstRef={lineFocus.setFirst}
          up={lineFocus.from}
          left={historyRef.current}
          onFocus={lineFocus.onLineFocus}
        />
      ) : null}
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', gap: scale(96)},
  left: {flex: 1, justifyContent: 'center', gap: scale(36)},
  eyebrow: {
    fontSize: scale(26),
    letterSpacing: scale(3.64),
    color: colors.textMuted,
  },
  verdict: {gap: scale(20)},
  headline: {
    fontSize: scale(128),
    lineHeight: scale(125.44),
    letterSpacing: scale(-5.76),
  },
  sub: {
    fontSize: scale(34),
    lineHeight: scale(47.6),
    color: colors.textTertiary,
    maxWidth: scale(900),
  },
  checks: {gap: scale(16), maxWidth: scale(980)},
  checkRow: {flexDirection: 'row', gap: scale(16)},
  actions: {flexDirection: 'row', gap: scale(16), marginTop: scale(8)},
  limit: {
    fontSize: scale(26),
    lineHeight: scale(38),
    color: colors.amber,
    marginTop: scale(12),
  },
  right: {width: scale(620), justifyContent: 'center', gap: scale(16)},
  tiles: {flexDirection: 'row', gap: scale(16)},
});
