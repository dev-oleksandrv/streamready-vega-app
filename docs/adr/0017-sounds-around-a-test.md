# 0017. Sounds around a speed test

- Status: Accepted
- Date: 2026-12-26

## Context

A test takes about 25 seconds, and people look away from the TV meanwhile. A short sound can say that the test began, that the result is ready, or that the test failed. Sound must not change what is measured: playing audio takes CPU time and memory on a 1 GB stick.

Vega plays audio through its media library, `@amazon-devices/react-native-w3cmedia`. The app supports Vega OS 1.2 and later, and an app that needs a newer system library can't be installed on an older OS.

## Decision

- **Three sounds:** `start` when the user starts a test from Home or Result, `done` when the result is ready, `error` when the test failed. Nothing else makes a sound: not a blocked button, a retry after an error, a stopped test, moving the focus or opening an old result.
- **Library version:** `react-native-w3cmedia` 2.3.2, held by the lockfile. The SDK's compatibility contract for OS 1.2 lists exactly this version, and OS 1.2 ships the same bundle, byte for byte. It serves React Native 0.72 and 0.83; `2.3.2-rn-83` is an earlier preview. The contract for OS 2.0 lists 2.3.5 with the same module, `IW3cmedia_3`. The minimum and target OS stay 1.2.
- **Manifest:** the module above, the two modules it depends on (media controls and media descriptor, added by the build), and the services `com.amazon.audio.stream` and `com.amazon.audio.control` as `wants`. No privilege and no network access.
- **Never during a measurement.** `withSilentMeasurement` (`app/providers/soundCues.ts`) wraps the engine from outside. When a run enters the `latency` phase, just before the first connection to a test server, it closes the player, even in the middle of a sound. It never waits for a sound to end. `done` and `error` get a new player once the run has ended. The engine knows nothing about sound.
- **One player per sound, and never more than one.** A player is created for a sound and closed when it ends, so a rewound player, which can play seconds late, is never needed. If the end is never reported, the player is closed after 3 seconds.
- **Closing is synchronous** (`deinitializeSync`), so nothing is left open when a connection opens or the app goes to the background. It usually takes tens of milliseconds and gives up after 1 second.
- **`start` is loaded ahead.** A test server is often found in about 200 ms, and on a Fire TV Stick opening a player and loading a file takes longer than that: a `start` opened in the press was closed before it was heard. So `useStartSound` (`app/hooks/`) keeps a player open with the file loaded while Home or Result is on screen, a test is allowed and Sound is on. The press only calls `play()`. The player is closed on other screens, during the cooldown, at the daily limit, offline, in the background and when Sound is turned off. If it isn't ready at the press, there is no `start`. The test begins in the same call either way.
- **`start` is short,** 0.12 s, to fit in before the first connection. Its file goes on in silence up to 1 s: on the virtual device, closing a player took about 100 ms, but up to 400 ms near the end of its file, and the first connection waits for that.
- **The library is a `require` on demand,** so a device where it fails to load only loses the sounds.
- **Player settings:** `USAGE_NOTIFICATION`, because the system fades `USAGE_MEDIA` in over 150 ms. `MediaPlayer.isPlayerSessionEnabled = false` before the first player: otherwise the library connects to the media keys and Alexa, and without that service the app freezes for a second. This field is public in the package's types but not documented; check it when the version changes.
- **Failures are silent.** No retry, no message, no delay.
- **The files are ours.** `scripts/sounds.mjs` computes them from formulas: FLAC, 48 kHz, mono, always the same bytes, the loudest 50 ms at −25 dBFS and no peak above −9 dBFS. A test compares the files with the script. Each file ends with at least 0.15 s of silence, because the player reports the end before the last samples are out.
- **Switch:** `Sound` on Home, on by default, saved as `{enabled}` under `streamready.sound` through the shared `KeyValueStorage` (ADR 0008). Missing or damaged data means on. The new `sound` module owns the store, the player and the provider.

## Consequences

- When a test server is found very quickly, the `start` sound can still be cut short. The measurement comes first.
- A player stays open while Home or Result waits for a press. It is silent and does nothing, but it holds its memory.
- `start` has its own hook and file. Removing it means deleting `useStartSound`, `load()` and `start.flac`; `done` and `error` don't depend on them.
- The media library writes many lines to the system log by itself, in release builds too. The app adds none.
- The privacy policy (section 06) lists the saved choice.
- Updating the library needs a check against the contract of the oldest supported OS.
