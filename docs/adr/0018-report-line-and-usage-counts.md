# 0018. Report line and anonymous usage counts

- Status: Accepted
- Date: 2026-12-28

## Context

The Result screen gets one line about a monthly report, with an example screen and a yes/no answer. Three steps around it are counted anonymously. Counting is a new kind of request, so it needs a switch, clear limits and a guarantee that it never changes what a speed test measures.

## Decision

- **One module, `report`,** owns the line's copy, the example and thanks screens, the answer, the switch and the counts. One store, saved under `streamready.report`: `answer`, `countsOn`, `counted`. A saved record that can't be read counts as switched off.
- **When the line shows:** on Result, so only after a finished test, on a TV with a US time zone, with consent given and the counts on, until the user answers. Leaving the example with Back is no answer. An answer is final.
- **Time zone:** `I18nManager.getSystemTimezone()`, compared on the TV with a list of the zones of the 50 states and Washington. Unknown or empty means not in the US. It is never saved or sent. `Intl` is not used: Vega supports only a part of it.
- **Steps:** `report_seen`, `report_example`, `report_interested`, each at most once per installation. Declining is not counted.
- **The counters are three bundled files** in `report/counts/`: `core.ts`, `streamready.ts` and `usTimeZone.ts`, copied as they are and not edited here (`.prettierignore` keeps the formatter away). They keep a queue in one record, `streamready.counts`, and send each step with `fetch`. The address of the receiver is only in `core.ts`.
- **`createUsageCounts` is a thin layer over it** and the only thing the app talks to. No call throws or waits:
  - Nothing is noted, read, saved or sent unless the TV is in the US, consent is given, the switch is on, and Home with the switch has been on screen since the launch.
  - Turning the switch off or withdrawing consent stops the request under way and deletes the record. The layer deletes it itself, because the counters save later, when they are no longer allowed to.
  - `counted` lives in our own store, so a step isn't counted again after the switch was off.
- **Never during a speed test.** `connectUsageCounts` (`app/providers/usageCounts.ts`) follows the session. `running` is set before the engine starts: at that moment a request under way is aborted, new ones are refused and saves wait for the end of the test. An aborted step is sent after the next launch.
- **A deliberate answer.** On the example, OK counts only as a new, short press: it starts at least 1 s after the screen opens, lasts under 500 ms, and isn't within 300 ms of the press before (`report/domain/pressGuard.ts`).
- **The line takes no layout space.** It is placed over the free area at the bottom of the right column, so nothing moves when it shows or goes. `ResultScreen` takes it as data and knows nothing about the report. `useLineFocus` leads the D-pad there and back with `nextFocus*`, because the line isn't below the buttons.
- **Two kinds of release package.** `packageKind.ts` reads the real time zone. `pnpm run build:test` makes Metro bundle `packageKind.testbuild.ts` instead: a fixed US time zone, `test: true` in every request and one log line per answer. `scripts/check-package.sh` looks for its mark in every copy of the code, and `scripts/release.sh` runs it on the store packages. Debug builds send `test: true` as well.
- **The policy date.** While the Privacy Policy holds `[release date]`, `scripts/release.sh` and the package check refuse to make a store release.

## Consequences

- The app now talks to a fourth outside service, only on TVs with a US time zone. The Privacy Policy has a section about it.
- A step can be counted twice when its answer is lost or the request is aborted after it arrived. There is no identifier to recognize a repeat by.
- A new step or a new field needs a change in the counters, the receiver and the Privacy Policy.
- Removing the feature means deleting `modules/report`, its two routes, `useResultLine`, `app/providers/usageCounts.ts` and the switch on Home.
