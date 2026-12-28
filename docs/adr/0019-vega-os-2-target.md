# 0019. Built with Vega SDK 2.0 for Vega OS 2.0

- Status: Accepted
- Date: 2026-12-28

## Context

Vega OS 2.0 is out and SDK 2.0 builds for it. TVs still on 1.2 must keep working. The Vega CLI builds with whichever SDK is active on the machine, so the same commit could give different packages.

## Decision

- **`target = "2.0"`, `min = "1.2"`** in `manifest.toml`. The [compatibility guide](https://developer.amazon.com/docs/vega/2.0/upgrade-os-version-compatibility) allows this pair. `vega project doctor` finds no API that is missing on 1.2 and no dependency to raise.
- **No `/com.amazon.vega.os@IVega_*` entries by hand.** The build adds them: `IVega_1_2` as needed, `IVega_2_0` as wanted.
- **The SDK version is in `vega-sdk-requirements.json`,** which the Vega CLI reads for this project only. `scripts/with-sdk.sh` runs every build with it, because an SDK's own `bin` folder earlier in `PATH` hides the CLI. Without that SDK the build stops.
- **The package is the proof, not the setting.** `scripts/check-package.sh`, which `scripts/release.sh` runs, reads the SDK version, the OS versions and the build number from the VPKG. It stops on another SDK, on a package not for 2.0, and on a build number that is 0 or not above every `v*+N` tag.

## Consequences

- An API that exists only on Vega OS 2.0 needs a guard and a fallback for 1.2.
- A new SDK is one change in `vega-sdk-requirements.json`, followed by `vega project doctor`.
- The build number check knows only what is tagged, so every build sent to the store needs its tag.
