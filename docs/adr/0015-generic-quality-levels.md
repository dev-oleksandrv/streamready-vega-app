# 0015. Generic quality levels instead of service names

- Status: Accepted
- Date: 2026-12-25

## Context

[ADR 0014](0014-service-streaming-figures.md) added a table of six streaming services with a minimum speed for each quality. It left one question open: whether the Amazon Appstore allows those names.

- The Appstore's [intellectual property policy](https://developer.amazon.com/docs/policy-center/intellectual-property) asks for permission before an app or its listing uses third-party brand names, and a disclaimer does not replace that permission. StreamReady has no such permission.
- The figures belong to other companies, change without notice, and half of them were generic values anyway.
- Without the names, a list of qualities with a pass or fail would repeat what the Result screen already shows.

## Decision

- **No service names** in the app, its data, or its current docs. The table, its sources and the disclaimer are removed.
- **Quality levels instead.** `qualityLevels(downloadBps)` in `verdict/domain/qualityLevels.ts` returns the four `STREAM_CHECKS` levels: HD 720p, Full HD 1080p, 4K Ultra HD, two 4K TVs at once. `STREAM_CHECKS` stays the only place with thresholds.
- **The screen shows the margin.** Result answers "is it enough?". The Quality screen adds by how much: the measured speed, what each level typically needs, and the Mbps to spare or short.
- **Shown values.** The margin is calculated from the download as displayed, so the numbers on the screen always add up.
- **Download only**, as before. Lag adds a note and never changes a level.

## Consequences

- One set of thresholds, no figures that go stale, nothing to re-check on other companies' pages.
- Users no longer see that a particular app needs less or more than the typical value. The screen says that some apps differ.
