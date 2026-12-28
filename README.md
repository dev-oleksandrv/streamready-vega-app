# StreamReady

Internet speed test for Fire TV (Vega OS) that tells you whether your TV can stream in 4K.

## What it measures

- **Download** and **upload** speed
- **Idle latency** (ping)
- **Latency under load** — graded A–F, the usual cause of buffering on a "fast" connection
- **Jitter** — how much the delay jumps while downloading
- **Streaming verdict** — HD 720p, Full HD 1080p, 4K, and two 4K TVs at once
- **Quality levels** — how much speed you have to spare, or how much is missing, for each of those

Measurements use the open [M-Lab ndt7](https://www.measurementlab.net/) protocol, implemented directly over WebSocket for Vega. The app runs up to 20 tests a day per device, to stay well within M-Lab's [acceptable use policy](https://www.measurementlab.net/aup/).

## Privacy

Speed tests run against Measurement Lab (M-Lab) servers. M-Lab publishes test results, including the client IP address, as open data for internet research. The app also looks up your public IP, country, city and provider through a third-party geo-IP service.

StreamReady asks for consent before running any test or IP lookup, and consent can be withdrawn at any time.

On TVs set to a US time zone, the app also counts three steps around the monthly report example, each once and with no identifier. The Anonymous usage counts switch on Home turns this off.

The full policy, the same text the app shows, is in [PRIVACY.md](PRIVACY.md).

## Requirements

- [Vega SDK](https://developer.amazon.com/docs/vega/latest/) 2.0.13986. The build picks it by itself, whichever SDK is active
- Node.js ≥ 22
- pnpm 12

## Getting started

```bash
pnpm install
pnpm run check        # lint + typecheck + tests
pnpm run build:debug  # Vega debug build
```

See the [Vega documentation](https://developer.amazon.com/docs/vega/latest/) for installing and running the build on a device.

## Project structure

```
src/app/       composition root: navigation, providers (DI), header, cross-module selectors
src/modules/   privacy · speedtest (engines/ndt7) · verdict · insights · home · history · sound · report
src/shared/    ui (tokens, focus primitives), lib (http, format, logger, storage)
test/          mirrors src/ 1:1; test/support/ holds fakes and fixtures
```

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision records in [docs/adr/](docs/adr/).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).

## Sounds

The sounds are our own work. `scripts/sounds.mjs` computes them from formulas, without recordings or libraries, and always writes the same bytes (`pnpm run sounds`).

| File in `assets/sounds/` | Heard when | How it is made | License |
|---|---|---|---|
| `start.flac` | You press Start or Test again | Two rising sine notes, D5 and A5, 0.12 s | Apache-2.0 |
| `done.flac` | The result is ready | Three sine notes, D5, A5 and D6, 0.68 s | Apache-2.0 |
| `error.flac` | The test failed | Two falling sine notes, A4 and F4, 0.38 s | Apache-2.0 |

## License

[Apache-2.0](LICENSE)
