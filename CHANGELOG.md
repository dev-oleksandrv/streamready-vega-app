# @voronkov/streamready

User-facing changes in each store release. Entries come from the changesets merged since the previous release (see [CONTRIBUTING.md](CONTRIBUTING.md#changesets)).

## 1.6.0

### Minor Changes

- 1e65c38: In the US, a finished test can now show a line about a monthly report on when your internet slows down, with a made-up example. StreamReady counts anonymously how many people see and like it; turn that off with Anonymous usage counts on the home screen. The Privacy Policy explains what is counted.

## 1.5.0

### Minor Changes

- 071cb3d: The Services screen is now Quality levels: see how much speed you have to spare, or how much is missing, for HD, Full HD, 4K and two 4K TVs at once. StreamReady now runs up to 20 tests a day, to go easy on M-Lab's free test servers. When you reach the limit, the app tells you when you can test again.
- 162bd31: Short sounds now tell you when a test starts, when your result is ready and when a test fails; turn them off with the new Sound switch on the home screen.

## 1.4.0

### Minor Changes

- 8fa2192: See which quality Netflix, Prime Video, YouTube, Disney+, Apple TV and HBO Max can play at your speed on the new Services screen. "Why it lags" now also shows jitter, how much the delay jumps while you download.

## 1.3.0

### Minor Changes

- 826903e: Adds History: your last 50 speed tests are saved on your TV with download, upload, ping, ping under load, grade, VPN state, IP address and country. Open it from the home screen or a result. Turn saving off or clear it at any time; the Privacy Policy explains what is kept.

## 1.2.0

### Minor Changes

- 865cb11: Back on the home screen now asks before leaving the app, so a stray press of the remote's Back button no longer closes StreamReady.

## 1.1.1

### Patch Changes

- 555af5b: Fixes the Ping, Download and Upload bars showing as full at the start of a second test. They now start empty and fill as each step runs.
- 75c70c7: Fixes the speed chart on the test screen ending short of the right edge. Download now fills the left half and upload the right half, so a finished test spans the full width.

## 1.1.0

### Minor Changes

- b5bfa70: Shows a "VPN on" badge in the header when a VPN is connected on the TV, since a VPN can slow streaming. Ping and lag under a VPN are now measured on the TV, instead of reading near 0 ms.

## 1.0.0

### Major Changes

- First release on the Amazon Appstore.
  - Measures download and upload speed, idle latency and latency under load with M-Lab ndt7.
  - Answers "Will my TV stream in 4K?" with checks for HD 720p, Full HD 1080p, 4K and two 4K TVs at once.
  - Grades latency under load from A to F, the usual cause of buffering on a fast connection.
  - Shows your public IP, country, city and provider, after you agree to the privacy policy.
