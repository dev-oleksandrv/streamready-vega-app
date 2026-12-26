# 0016. Daily test limit

- Status: Accepted
- Date: 2026-12-25

## Context

M-Lab runs the test servers for free, for everyone. Its [acceptable use policy](https://www.measurementlab.net/aup/) (last updated July 15, 2025, checked 2026-12-25) says that interactive users must not run more than 40 tests per day, and that M-Lab may rate-limit clients. The 30 s cooldown alone allows far more than that.

## Decision

- **20 tests per device and day** (`DAILY_TEST_LIMIT`), on purpose half of what M-Lab allows. Several devices can share one connection, and a clock or time zone change can start a second count on the same day.
- **What counts:** a run that opened a connection to a test server, whether it then finishes, fails or is stopped. The engine's `server` event marks that moment. A run that finds no server doesn't count. Download and upload together are one test.
- **When it is saved:** at that event, not at the end, so closing the app mid-test doesn't lose the count.
- **What is saved:** the local date and the count, under `streamready.daily-tests`, through the shared `KeyValueStorage` (ADR 0008). `speedtest/store/dailyTestsStore` is a second store in the module, because the session is never persisted and the count always is. It is separate from history, so turning history off or clearing it changes nothing.
- **The day is the TV's local date.** Any date other than the saved one is a new day, including an earlier one. A clock moved back can therefore never lock the app until some future date. Reading never writes, so a clock that is wrong until it syncs after boot doesn't lose the count.
- **Damaged data** counts as no tests.
- **UI:** `canStartTest` gets the reason `dailyLimit`, checked before the cooldown. Home, Result and the test error dialog grey their start button and say why and when the next test is possible. `useDailyLimit` re-checks the clock every 15 s while the limit is on, so the button comes back after midnight without a restart.
- **Focus:** other blocked states are short, so their button keeps focus. This one can last all day, so the button leaves the D-pad order and focus goes to the nearest working one (`useBlockedFocus`). When the limit ends, focus stays where it is.

## Consequences

- Changing the TV's date resets the count. The limit protects a shared service from heavy use; it is not a security control.
- The privacy policy (sections 06, 08 and 09) covers the new record.
- Uninstalling the app deletes the count.
