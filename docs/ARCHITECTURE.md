# Architecture

## 1. Overview

StreamReady is an open-source Fire TV app for Vega OS. It answers the question "Will my TV stream in 4K?" by measuring download, upload, idle latency, latency under load and jitter. The result is shown as a plain-language streaming verdict, not just raw megabits.

**In scope (v1):**
- Screens: Splash, Privacy (consent modal and policy view), Home, Test (with the Stop dialog and the error overlay), Result, Quality (speed to spare or missing per quality level), Latency ("Why it lags", with jitter), Device & connection, History (with the Clear dialog).
- Speed measurement with M-Lab ndt7, implemented in a C++ Turbo Module over plain `ws://`.
- Connection insights (public IP, country, city, ISP) and device information.
- A local history of the 50 latest results (ADR 0012).
- Up to 20 tests per device and day (ADR 0016).
- Three short sounds around a test, with a switch (ADR 0017).
- In the US: a line about a monthly report on Result, with an example, and anonymous usage counts with a switch (ADR 0018).
- English only.

**Out of scope (v1):** ads, Pro, IAP and the Tips screen, stability test, QR sharing, commercial measurement backends, localization.

**Constraints:**
- **Open source** (Apache-2.0): no secrets, tokens or personal data in the repo.
- **Extensible:** new measurement backends plug in behind `SpeedTestEngine`, new geo-IP sources behind `GeoIpProvider`.
- **Low-end hardware:** the target is a 1 GB RAM stick with Wi‑Fi 5. Memory stays flat during tests, and re-renders are throttled.

## 2. Project structure

```
src/
  app/
    App.tsx
    navigation/            # RootNavigator, routes.ts (typed params), consent gate
    layout/                # AppHeader (composes insights + network status)
    providers/             # dependency injection: engine, geo provider, storage, history recorder, sound cues, usage counts
    config/                # public endpoints, cooldown, timeouts
    selectors.ts           # cross-module selectors, e.g. selectVisibleInsights
  modules/
    privacy/               # consent store (persisted), policy content, PrivacyScreen
    speedtest/
      domain/              # SpeedTestEngine, EngineEvent, SpeedTestResult, SpeedTestError, units, canStartTest, dailyLimit, errorVariant, progress
      engines/ndt7/        # locate.ts, protocol.ts, measurements.ts, stats.ts
      engines/ndt7native/  # NativeNdt7 (Turbo Module spec), nativeEvents, nativeRun, NativeNdt7Engine
      store/               # sessionStore, dailyTestsStore (persisted)
      ui/                  # screens/TestScreen, ResultScreen, QualityScreen, LatencyScreen + components, liveText, resultText, toneColor
      content.ts           # Test screen copy
    verdict/               # pure: domain/thresholds, grade, evaluate, shownMbps, qualityLevels, jitter; content.ts (copy)
    insights/              # GeoIpProvider + providers, device adapters (incl. VPN state), insightsStore, DeviceScreen, VpnBadge
    home/                  # HomeScreen
    history/               # HistoryEntry (domain), historyStore (persisted), HistoryScreen
    sound/                 # SoundPlayer (domain), soundStore (persisted), Vega player
    report/                # report line copy, ExampleScreen, ThanksScreen, reportStore (persisted), usage counts
  shared/
    ui/                    # tokens, scale(), Text, FocusButton, FocusCard, FocusSwitch, Dialog, ScreenLayout, useDpadScroll, icons (SVG, ADR 0009)
    lib/                   # http (timeout + AbortSignal), format, logger, storage adapter (MMKV, ADR 0008)
test/                      # mirrors src/ 1:1
  support/                 # FakeNdt7Native, fixtures, renderWithProviders, store reset helpers
assets/fonts/              # Geist, Geist Mono + OFL license (Vega loads fonts from the app root)
assets/sounds/             # start, done, error (FLAC), written by scripts/sounds.mjs
assets/image/app_icon.png  # manifest icon: 512x512 PNG (a larger icon hides the app from Your Apps)
assets/raw/SplashScreenImages.zip  # native splash: _loop/loop00000.png (1920x1080) + desc.txt
store-assets/              # Appstore listing images, uploaded in the Developer Console; not bundled
```

Each module exposes its public API through `index.ts`. Not every module needs every folder.

## 3. Dependency rules

- Dependencies flow `app → modules → shared`. `shared` never imports from `modules` or `app`.
- A module imports another module only through that module's `index.ts` (`~/modules/<name>`). Deep imports are forbidden.
- Code in `domain/` folders and in `verdict/` is pure TypeScript and never imports `react`, `react-native` or `@amazon-devices/*`.
- Only `app/` composes several modules (header, selectors, navigation).
- Side effects (network, storage, device APIs) are injected through interfaces, so tests can replace them.

ESLint enforces the import rules (see `.eslintrc`).

## 4. State

Zustand, one store per module, plus the daily test counter in `speedtest` (ADR 0016).

| Store | State | Persisted |
|---|---|---|
| `privacy/consentStore` | `status: 'pending' \| 'accepted' \| 'withdrawn'` | yes, in MMKV |
| `history/historyStore` | `enabled`, `entries` (≤ 50, newest first) | yes, in MMKV (ADR 0012) |
| `insights/insightsStore` | `connection?`, `device?`, `network: {online, transport: 'wifi' \| 'ethernet' \| 'other' \| 'none', band?}`, `status: 'idle' \| 'loading' \| 'ready' \| 'error'`, `vpn: 'unknown' \| 'off' \| 'on'` | no |
| `speedtest/sessionStore` | `status: 'idle' \| 'running' \| 'done' \| 'failed'`, `phase?`, `server?`, `liveBps?`, `idleMs?`, `loadedMs?`, `progress` (Ping/Download/Upload, 0–1), `bars` (≤ 120), `peakBps`, `result?`, `error?` (UI variant), `cooldownUntil?` | no |
| `speedtest/dailyTestsStore` | `day` (local date), `count` | yes, in MMKV (ADR 0016) |
| `sound/soundStore` | `enabled` | yes, in MMKV (ADR 0017) |
| `report/reportStore` | `answer?`, `countsOn`, `counted` | yes, in MMKV (ADR 0018) |

Stores never import other modules' stores. Anything derived from several stores goes in `app/selectors.ts`.

## 5. App flow

### 5.1 Cold start

1. The native splash (`assets/raw/SplashScreenImages.zip`, the wordmark on the app background) shows from launch while the persisted consent loads. `useNativeSplash` keeps it up until the steps below allow it to hide; underneath it the app renders only a blank background.
2. If consent is `pending` or `withdrawn`, the splash hides and the Privacy modal shows. A user who leaves the app with consent withdrawn sees the modal again on the next launch.
3. If consent is `accepted`, the app fetches insights. The splash hides when that fetch settles, whether it succeeds or fails. The fetch has a hard timeout of about 5s.

### 5.2 Consent

- **Accept** (the only action on first launch; there is no Decline):
  1. The button shows a loader while insights are fetched.
  2. Whatever the fetch outcome, consent becomes `accepted` and the app navigates to Home.
- **Withdraw** (on the Privacy screen, opened from Home):
  - Consent becomes `withdrawn`.
  - Insights are hidden but stay in the store.
  - Start is disabled with the hint "Privacy consent withdrawn".
- **Give consent again:** cached insights show immediately and are refreshed in the background.
- **Back key:** on the cold-start Privacy gate, Back opens the Exit dialog (see 5.5).

### 5.3 Insights visibility

`selectVisibleInsights` returns the insights only when consent is `accepted`. It is the only way the UI reads insights. `useVisibleVpn` applies the same gate to the VPN badge (ADR 0011).

If the geo fetch fails, geo insights are not rendered at all: the header shows no country and no IP, and the Device screen drops the Public IP, Country and Provider rows. Device-local rows always render.

### 5.4 Starting a test

`canStartTest({consent, online, dailyLimitReached, cooldownUntil, now})` returns `{ok: true}` or `{ok: false, reason: 'offline' | 'consent' | 'dailyLimit' | 'cooldown'}`. The reason drives the Start hint:

| Reason | Start shows |
|---|---|
| `offline` | "You are offline" |
| `consent` | "Privacy consent withdrawn" |
| `dailyLimit` | "Next test", "Tomorrow", "Daily limit: 20 tests" |
| `cooldown` | A "Next test in 0:ss" countdown |

The cooldown is 30s. It starts after a successful test, and when the user stops a running test (Stop test, or leaving the app). A failed test doesn't start it.

The daily limit is 20 tests per local day (ADR 0016). A run counts as soon as it connects to a test server, even if it then fails or is stopped. At the limit, Result shows "Test again tomorrow" with a one-line reason, and the error overlay shows the same reason under a greyed Try again. `useDailyLimit` lifts it after midnight without a restart.

### 5.5 Navigation and Back key

The app uses a native stack (`@amazon-devices/react-navigation__native-stack`) with the screens Home, Test, Result, Quality, Latency, Device, History, Privacy, ReportExample and ReportThanks. Privacy has two modes: `gate` (cold start, Accept only) and `view` (opened from Home). Accepting from the gate resets the stack to Home. A finished test replaces Test with Result, so the stack is Home → Result (→ Quality or Latency); Test again replaces Result with Test. Module screens take callbacks as props; route adapters in `app/navigation/` wire them to the stack.

| Where | Back does |
|---|---|
| Test, running | Opens the Stop dialog |
| Stop dialog | Resumes the test |
| Error overlay | Goes Home |
| Result | Goes Home |
| Quality | Returns to Result |
| Latency | Returns to Result |
| History | Returns to Home or Result, wherever it was opened |
| Report example | Returns to Result, without an answer |
| Report thanks | Returns to Result |
| Clear dialog | Closes it |
| Other screens | Pops the stack |
| Nothing left to pop (Home, Privacy gate) | Opens the Exit dialog |
| Exit dialog | Closes it |

The Exit dialog is app-level (`app/hooks/useExitConfirm.ts`). Its Back handler subscribes during the splash, before the navigator's, and handlers run newest first, so it only sees a press no screen and no route took. Exit calls `BackHandler.exitApp()`, the system default.

## 6. Speed test engines

### 6.1 Contract

```ts
interface SpeedTestEngine {
  readonly id: string;
  run(opts: {signal: AbortSignal; onEvent: (e: EngineEvent) => void}): Promise<SpeedTestResult>;
}

type EngineEvent =
  | {type: 'phase'; phase: 'locating' | 'latency' | 'download' | 'upload'}
  | {type: 'server'; server: ServerInfo}
  | {type: 'throughput'; direction: 'download' | 'upload'; bps: number; elapsedMs: number}
  | {type: 'latency'; idleMs?: number; loadedMs?: number};

interface SpeedTestResult {
  downloadBps: number;
  uploadBps: number;
  idleLatencyMs: number;
  loadedLatencyMs: number;
  latencySource: 'server' | 'device'; // where the latency samples came from (ADR 0011)
  jitterMs?: number; // mean change between consecutive download RTT samples; absent with fewer than 3
  server: ServerInfo;
  finishedAt: number;
}
```

Failures reject with `SpeedTestError`, which carries one of these codes:
`locate_failed | no_servers | connect_failed | network_lost | timeout | protocol | aborted`.

Throughput is measured in bits/s inside the engine. Values are converted to Mbps only for display.

### 6.2 ndt7 pipeline

The only engine is `NativeNdt7Engine` (ADR 0006): TypeScript runs Locate and computes results, and the `Ndt7Native` C++ Turbo Module moves the bytes. Vega's JS `WebSocket` cannot run ndt7 reliably on the stick (ADR 0002 amendment).

1. **Locate:**
   - `GET https://locate.measurementlab.net/v2/nearest/ndt/ndt7?client_name=streamready&client_version=<appVersion>`.
   - The response lists servers with signed `ws:///ndt/v7/download` and `ws:///ndt/v7/upload` URLs. The engine uses plain `ws://` on port 80: the device has no TLS library apps can use.
   - If connecting fails, the engine tries the next server, up to 3 servers in total.
   - The signed URLs contain `access_token`, so they are never logged, not even by native code.
2. **Latency step** (shown as "Ping" in the UI): covers the Locate call and opening the download socket.
3. **Native subtest:** `Ndt7Native.start(runId, 'download' | 'upload', url)` spawns one worker thread per subtest. The worker:
   1. resolves the host (IPv4/IPv6) and connects within 5 s, splitting the time across addresses
   2. performs the WebSocket handshake (subprotocol `net.measurementlab.ndt.v7`, `Sec-WebSocket-Accept` checked)
   3. runs the subtest on a blocking socket and emits `ndt7native` events about every 250 ms: `{runId, seq, type: 'progress' | 'done', bytes, elapsedMs, measurements, error?}`. Each event carries the server measurement texts received since the previous one; `done` repeats the totals.
   - `emit()` keeps no order across calls. A late event still adds its measurements, and `done` waits up to 250 ms for events still in flight.
   - A JS watchdog (33 s download, 35 s upload) fails the subtest with `timeout` if `done` never arrives.
4. **Download:** counts binary bytes without keeping them, answers pings, and ends at the server's close frame. The 15 s safety timeout gives `timeout`; 7 s without data gives `network_lost`.
5. **Upload:** sends masked binary frames from one pre-filled 1 MiB random buffer. Sizes start at 8 KiB and double while the size is at most 1/16 of the bytes sent, up to 1 MiB. The blocking send is the backpressure. After 10 s the client sends a close frame and collects the final measurements.
6. **Final values:** TypeScript parses measurements with `parseMeasurement` (`DownloadLatency`, `UploadRate`).
7. **Jitter:** `DownloadLatency` also keeps each download RTT sample with its time as numbers only (never the measurement text). Server samples are ordered by `TCPInfo.ElapsedTime`, device samples (VPN) by the native event's `elapsedMs`; ties keep arrival order. Jitter is the mean of `|rtt[i] − rtt[i−1]|` over that order (`meanAbsDelta`). Samples without a time count for the loaded median but not for jitter. With fewer than 3 timed samples there is no jitter and `jitterMs` is left out of the result. It comes from the same source as loaded latency, with no fallback to idle, and no engine event carries it.

| Value | Source |
|---|---|
| Download | Total bytes over total time, the same as the M-Lab reference client |
| Upload | The last server measurement, `TCPInfo.BytesReceived / ElapsedTime` |
| Idle latency | `MinRTT`; under a VPN, the TV's lowest `tcpi_min_rtt` (ADR 0011) |
| Loaded latency | Median download `RTT`; under a VPN, the TV's median `tcpi_rtt` (ADR 0011) |
| Jitter | Mean absolute difference of consecutive download `RTT` samples, same source as loaded latency; undefined below 3 samples |

The engine uses a single stream, as the ndt7 design intends. Protocol reference: https://github.com/m-lab/ndt-server/blob/main/spec/ndt7-protocol.md

Code layout: `kepler/ndt7/core` (pure, host-tested), `kepler/ndt7/net` (POSIX sockets, host-tested over `socketpair`), `kepler/turbo-modules` (glue). Run `pnpm run test:native` for the host C++ tests.

### 6.3 Integration

- `app/providers/speedTestEngine.ts` builds `NativeNdt7Engine` with its dependencies (native module, event emitter, `fetch`, `now`). If the native module is missing, every run fails with `connect_failed`.
- The session store owns the run: it creates the engine for each run, buffers engine events and flushes them to React at about 4 Hz. During download and upload each flush adds one bar with the latest value, so the chart is time-based (upload samples arrive in batches between blocking sends), up to 120 bars. Events and results from a stopped run are dropped.
- Stop test calls `AbortController.abort()`, which calls `Ndt7Native.cancel` (the socket is shut down) and rejects with `aborted`. The UI then returns Home silently.
- If the app goes to the background (`AppState` `background`) mid-test, the test is aborted silently and the app returns Home. `inactive` (system overlays such as Alexa) does not abort.
- If the device goes offline mid-test, the run fails as `connectionLost`.
- A finished test opens the Result screen at once. The result stays in the session store until the next run starts.

## 7. Connection insights and device information

- `GeoIpProvider.lookup(signal): Promise<ConnectionInfo>`, where `ConnectionInfo = {ip, countryCode, country, city?, isp?}`.
- `fallbackChain([ipinfo, geojs])`:
  - Primary: `https://ipinfo.io/json`.
  - Fallback: `https://get.geojs.io/v1/ip/geo.json`.
  - Neither needs a token. Rate limits apply per client IP, so one fetch per launch is fine.
  - One 5 s deadline covers the whole chain; each attempt gets at most 3 s, so an unreachable ipinfo still leaves time for geojs.
- Insights are never fetched before consent.

Device screen rows:

| Row | Source |
|---|---|
| Model | `getModel()` codename, mapped to a marketing name through `DEVICE_PROFILES` (ADR 0007); the codename when unknown |
| System | "Vega OS {version}" from `getSystemVersion()`; "Vega OS" is fixed copy |
| Connection | Transport and Wi‑Fi band |
| Public IP | Geo insights (only if visible) |
| Country | Geo insights (only if visible) |
| Provider | Geo insights (only if visible) |
| Device limit | `DEVICE_PROFILES`, keyed by codename; "—" if the model is unknown |
| App version | App metadata |

A row whose data the platform doesn't expose is omitted. Vega has no memory API, so the design's Free memory row is replaced by Provider.

The header's right side shows, left to right: the country chip and name, the public IP and a divider (only with visible insights), then the network dot and label. Network labels: Offline (red dot), Wi‑Fi · {2.4|5|6} GHz, Wi‑Fi (band unknown), Ethernet, Connected (any other transport). Network status comes from NetInfo (`keplerscript-netmgr-lib`) with reachability probes off, so nothing leaves the device before consent (ADR 0007).

## 8. Verdict

### 8.1 Rules

```ts
STREAM_CHECKS = [
  {id: 'hd',    label: 'HD 720p',            minMbps: 3},
  {id: 'fhd',   label: 'Full HD 1080p',      minMbps: 5},
  {id: 'uhd',   label: '4K Ultra HD',        minMbps: 25},
  {id: 'uhd2x', label: 'Two 4K TVs at once', minMbps: 50},
];
// bloat = loadedLatencyMs − idleLatencyMs
LAG_GRADES: <30 A, <60 B, <200 C, <400 D, otherwise F
```

**Tier** is based on download speed:

| Download | Tier |
|---|---|
| ≥ 25 Mbps | `good` |
| ≥ 5 Mbps | `limited` |
| Lower | `poor` |

If the tier is `good` and the lag grade is D or F, the tier drops to `limited`.

**Tones:**
- Tier: `good` is lime, `limited` is amber, `poor` is coral.
- Grade: A and B are lime, C is amber, D and F are coral.

**`nearDeviceLimit`** is true only when the device limit is known, the transport is Wi‑Fi, and download ≥ 60% of the limit.

**Displayed values:** thresholds compare what the screen shows. Download is rounded like the Mbps text (`roundMbps`), so 24.96 Mbps shows "25.0" and passes 4K. Bloat is the difference of the whole-ms idle and loaded values, never below 0.

| Outcome | When |
|---|---|
| `twoUhd` | good, dl ≥ 50 |
| `oneUhd` | good, dl < 50 |
| `laggy` | dl ≥ 25, dropped to limited by grade D or F |
| `limited` | 5 ≤ dl < 25 |
| `hdOnly` | 3 ≤ dl < 5 |
| `buffering` | dl < 3 |

`app/selectors.ts` builds the verdict (`selectVerdict`) from the session result, the device profile and the transport. The Result and Latency screens only receive it as props.

**Number format:** values ≥ 100 are rounded to whole numbers. Values below 100 show 1 decimal.

### 8.2 Quality levels and jitter

**Quality levels** (`verdict/domain/qualityLevels.ts`, ADR 0015). `qualityLevels(downloadBps)` returns the four `STREAM_CHECKS` levels with `marginMbps`: the shown download (`shownMbps`, the same rounding as `evaluate`) minus the level's minimum.

- The Quality screen shows the measured download once, and for each level "Typically needs N Mbps" with "N Mbps to spare", "Just enough" or "N Mbps short". Numbers here drop a trailing ".0" (`formatMbpsPlain`).
- It uses download only. The lag grade never changes a level. The screen adds a note about stalls when the grade is in `LAGGY_GRADES` (D or F), via `selectQualityView` in `app/selectors.ts`.

**Jitter** (`verdict/domain/jitter.ts`). `jitterLevel` maps the shown whole-ms value (`Math.round`) to a level and tone: under 10 ms Steady (good), under 30 ms Uneven (warn), otherwise Unstable (bad). The Latency screen shows jitter as a third card with the level label and one explanation line. These are starting values, to be confirmed in device QA. Jitter is display only: it does not enter `evaluate`, the grade or the history.

### 8.3 Copy

| Case | Headline | Sub |
|---|---|---|
| good, dl ≥ 50 | Ready for 4K. | Two 4K streams at once, no buffering expected. Your connection is in great shape. |
| good, 25 ≤ dl < 50 | Ready for 4K. | One 4K stream runs smoothly. A second 4K TV at the same time may buffer. |
| downgraded by lag (dl ≥ 25, grade D/F) | Fast, but laggy. | Speed is enough for 4K, but delay spikes when your network is busy. That can still cause stalls — see Why it lags. |
| limited | Full HD, yes. 4K may buffer. | Speed is enough for 1080p. For 4K, move the stick closer to the router or switch to 5 GHz. |
| poor, dl ≥ 3 | HD only. Full HD may buffer. | Only HD is likely to play smoothly. Your Wi‑Fi is overloaded or too weak where the TV is. |
| poor, dl < 3 | Streaming will buffer. | Even HD needs more. Your Wi‑Fi is overloaded or too weak where the TV is. |

Not on Wi‑Fi (Ethernet or unknown transport), the Wi‑Fi advice would point at the wrong cause, so three subs change (`verdictContent.outcomeSub`):

| Case | Sub, not on Wi‑Fi |
|---|---|
| limited | Speed is enough for 1080p. For 4K, pause other downloads on your network or check your internet plan. |
| poor, dl ≥ 3 | Only HD is likely to play smoothly. Your internet plan is too slow or your network is busy. |
| poor, dl < 3 | Even HD needs more. Your internet plan is too slow or your network is busy. |

Latency screen headlines:

| Grade | Headline |
|---|---|
| A or B | "Grade {g}. Smooth, even when busy." |
| C | "Grade C. Lag spikes when busy." |
| D or F | "Grade {g}. This is why it stalls." |

The 6 design scenarios (`good`, `goodSingle4K`, `fastButLaggy`, `limited`, `poorHdOnly`, `poor`) serve as the reference test cases.

## 9. UI

- **Tokens** live in `shared/ui/tokens.ts`:

| Token | Values |
|---|---|
| Background | `#0B0C0E` |
| Surface | `#15171B` |
| Borders | `#22252A`, `#2A2E34` |
| Text | `#F2F2EE` |
| Muted text | `#8E929A`, `#A4A8AF`, `#C4C7CC` |
| Lime | `#C8F560` |
| Amber | `#FFC24B` |
| Coral | `#FF7A66` |
| Offline red | `#FF4D4D` |
| Radii | 20 / 24 / 28 / pill |
| Fonts | Geist, Geist Mono |

- **Scale:** the design is drawn at 1920×1080. `scale(px)` converts design pixels using the window width, so values are copied 1:1 from the design.
- **Focus:**
  - Primitives (`FocusButton` in primary and secondary variants, `FocusCard`) are built on Vega focus management.
  - Focused style: 3px lime border, scale 1.05. Primary buttons fill lime.
  - Disabled-but-focusable style: grey, scale 1.03, and pressing does nothing.
  - Exception: at the daily limit the start button leaves the D-pad order until midnight, and the nearest working button takes focus (`useBlockedFocus`).
- **Initial focus:**

| Screen | Initial focus |
|---|---|
| Home | Start (Device & connection at the daily limit) |
| Result | Test again (Quality levels at the daily limit) |
| Quality | Back to result |
| Latency | Back to result |
| Privacy (pending) | Accept |
| Privacy (decided) | Back |
| Stop dialog | Keep testing |
| Exit dialog | Stay |
| Error overlay | Try again (Back to home at the daily limit) |
| History | Save history |
| Clear dialog | Keep history |
| Report example | I'm interested |
| Report thanks | Back to result |

- **Animations** use `Animated` with the native driver only (`transform`, `opacity`); RN 0.83 aborts when native and JS drivers mix on one view. The bar chart is `Animated.View` bars with no chart library: each scales from its bottom edge (`scaleY`) on a stepped scale (1/1.5/2/3/5/7.5 per decade, `speedtest/ui/chartScale.ts`), so rescales are rare and glide. Step fills glide with `scaleX`, and the live reading fades in on each phase change.
- **Icons** are in-house SVG paths in `shared/ui/icons` (ADR 0009); Geist has no ✓ or ✕ glyph.
- **No error codes:** technical error details never appear in the UI.

### 9.1 Test error overlay

The overlay uses the same component as the Stop dialog (`shared/ui/Dialog`).

On error:
- The test freezes: live values and bars are kept, and the blinking dots stop.
- Buttons are "Try again" (primary) and "Back to home".
- A failure doesn't start the cooldown.

| UI variant | Codes | Title | Body |
|---|---|---|---|
| `connectionLost` | `network_lost`, or offline during the test | Connection lost. | Your TV dropped off the internet during the test. Check your Wi‑Fi or network cable, then try again. |
| `serversUnavailable` | `locate_failed`, `no_servers` | Test servers are busy. | We couldn't reach a test server right now. This usually clears up in a minute. |
| `interrupted` | `connect_failed`, `timeout`, `protocol` | The test didn't finish. | Something interrupted the measurement before we got a reliable result. Running it again usually works. (The last sentence is left out at the daily limit.) |

At the daily limit, every variant shows a disabled Try again and the reason (5.4). While the device is offline, `connectionLost` shows a disabled Try again and the hint "Waiting for connection…". `aborted` is never shown in the UI. Error codes go only to the dev logger.

## 10. Testing

- Tests live in `test/`, mirroring `src/`, named `*.test.ts(x)`.
- Cover the essential parts first: `verdict/` (table tests over the 6 design scenarios and every threshold boundary), `speedtest/domain/`, `speedtest/engines/` (`FakeNdt7Native`, sanitized M-Lab fixtures; native code via `pnpm run test:native`), stores, and key screen flows with React Native Testing Library. There are no coverage thresholds for now.
- Screen flows to cover: cold start (pending, accepted, withdrawn), accept including a failed insights fetch, withdrawing consent, the Stop dialog, the 3 error variants, the cooldown.
- No snapshot tests. No real network, timers or device APIs in tests.
- Fixtures use documentation IPs (`203.0.113.0/24`, `2001:db8::/32`), fake UUIDs, and no `access_token` values.
- D-pad focus and real-device behavior are checked manually on a device.

## 11. Test history

ADR 0012. `app/providers/historyRecorder.ts` watches the session store and records each finished test into `history/historyStore`, unless history is off. Failed and stopped tests are not saved.

| Field | Source |
|---|---|
| When | `result.finishedAt`; shown as "Today, 8:41 PM", "Yesterday, …" or "Oct 14, …" in local time |
| Download, Upload, Idle ping, Loaded ping | The result, formatted like the Result screen |
| Grade | `verdict.grade` at the time of the test, stored |
| IP address, Country | `selectVisibleInsights` at the time; "—" and "Unknown" when the lookup had failed |
| VPN | Insights `vpn`: On, Off, or "—" when unknown |

- Only the 50 latest results are kept. "Save history" off stops saving and keeps saved results; "Clear history" asks first, then deletes all of them. With nothing saved, Clear is greyed out.
- The table is not focusable: focus stays on the switch and Clear, and ▲/▼ scroll the rows (`useDpadScroll`, as on the Privacy screen). Rows are memoized.
- Home's History card shows "Off", "No results yet" or "N saved results". The Result actions are Test again, Quality levels, Why it lags and History, in that order; there is no Back button (the Back key goes Home).
- Withdrawing consent doesn't hide or delete the history.

## 12. Sounds

ADR 0017. `app/providers/soundCues.ts` connects the session to `SoundPlayer`; the engine and the session store know nothing about sound.

| Moment | What happens |
|---|---|
| Home or Result is on screen, a test is allowed and Sound is on | One player is open with `start` loaded, silent (`app/hooks/useStartSound.ts`) |
| Start or Test again is pressed | `start` plays if it is loaded; the test begins in the same call either way |
| Try again after an error | No sound |
| Before the first connection to a test server | The player closes, even mid-sound |
| Download and upload | No player, no file loading |
| The run ends with a result, or fails | `done` or `error` plays from a new player |
| The user stops the test, turns Sound off, or the app goes to the background | The player closes |
| Another screen, the cooldown, the daily limit, or no network | A loaded `start` is closed |

- A blocked press, moving the focus and opening an old result are silent.
- The `Sound` switch is on Home, under the cards, on by default. Down from the cards reaches it, Up goes back.
- `pnpm run sounds` writes `assets/sounds/`; `node scripts/sounds.mjs --check` compares the files and their loudness.

## 13. Report line and usage counts

ADR 0018. `useResultLine` (`app/hooks/`) decides what Result shows at the bottom of the right column; `ResultScreen` only draws it.

| Finished test | Line |
|---|---|
| US time zone, consent given, counts on, no answer yet | The question, with See an example and Not interested |
| Declined on this result or on its example | "Okay, this won't show again." |
| Anything else | Nothing |

- The line moves nothing and never takes the initial focus. Down from any button and Right from History lead to it; Up and Left lead back. When it goes away while it has the focus, the focus returns to Test again (Quality levels at the daily limit).
- `Anonymous usage counts` is on Home next to Sound, on by default, only with a US time zone and consent given.
- `UsageCounts` is told about consent and running tests by `app/providers/usageCounts.ts`. It saves and sends when Home or Result shows and when an answer is given, never while a test runs.
- `pnpm run build:test` builds a release package for our own checks; `scripts/check-package.sh store|test <vpkg>` tells the two kinds apart.

## 14. Decisions

- [0001 Modular domain architecture](adr/0001-modular-domain-architecture.md)
- [0002 ndt7 as the first speed test engine](adr/0002-ndt7-first-speed-test-engine.md) (superseded by 0006)
- [0003 Zustand for state management](adr/0003-zustand-state-management.md)
- [0004 Tokenless geo-IP providers](adr/0004-tokenless-geo-ip-providers.md)
- [0005 Consent-gated insights](adr/0005-consent-gated-insights.md)
- [0006 Native ndt7 engine (C++ Turbo Module)](adr/0006-native-ndt7-engine.md)
- [0007 Vega device and network adapters](adr/0007-vega-device-and-network-adapters.md)
- [0008 MMKV for persisted consent](adr/0008-mmkv-for-persisted-consent.md)
- [0009 Vega SVG for in-house icons](adr/0009-vega-svg-for-icons.md)
- [0010 Changesets for versioning and release notes](adr/0010-changesets-versioning.md)
- [0011 VPN detection and device-side latency under VPN](adr/0011-vpn-detection-and-device-latency.md)
- [0012 Local test history](adr/0012-local-test-history.md)
- [0014 Streaming figures per service](adr/0014-service-streaming-figures.md) (superseded by 0015)
- [0015 Generic quality levels instead of service names](adr/0015-generic-quality-levels.md)
- [0016 Daily test limit](adr/0016-daily-test-limit.md)
- [0017 Sounds around a speed test](adr/0017-sounds-around-a-test.md)
- [0018 Report line and anonymous usage counts](adr/0018-report-line-and-usage-counts.md)
- [0019 Built with Vega SDK 2.0 for Vega OS 2.0](adr/0019-vega-os-2-target.md)
