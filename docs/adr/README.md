# Architecture Decision Records

An ADR records one significant decision: the context, what was decided, and what follows from it.

## Rules

- One decision per file, named `NNNN-kebab-title.md` with the next free number.
- Once accepted, an ADR is not edited, except to update its status.
- To change a decision, write a new ADR. It links to the old one, and the old one's status becomes "Superseded by NNNN".
- Write an ADR when you add a module, a measurement engine, a geo-IP provider or a store, or change how parts fit together.

## Template

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context

## Decision

## Consequences
```

## Index

- [0001 Modular domain architecture](0001-modular-domain-architecture.md)
- [0002 ndt7 as the first speed test engine](0002-ndt7-first-speed-test-engine.md) (superseded by 0006)
- [0003 Zustand for state management](0003-zustand-state-management.md)
- [0004 Tokenless geo-IP providers](0004-tokenless-geo-ip-providers.md)
- [0005 Consent-gated insights](0005-consent-gated-insights.md)
- [0006 Native ndt7 engine (C++ Turbo Module)](0006-native-ndt7-engine.md)
- [0007 Vega device and network adapters](0007-vega-device-and-network-adapters.md)
- [0008 MMKV for persisted consent](0008-mmkv-for-persisted-consent.md)
- [0009 Vega SVG for in-house icons](0009-vega-svg-for-icons.md)
- [0010 Changesets for versioning and release notes](0010-changesets-versioning.md)
- [0011 VPN detection and device-side latency under VPN](0011-vpn-detection-and-device-latency.md)
- [0012 Local test history](0012-local-test-history.md)
- [0014 Streaming figures per service](0014-service-streaming-figures.md) (superseded by 0015)
- [0015 Generic quality levels instead of service names](0015-generic-quality-levels.md)
- [0016 Daily test limit](0016-daily-test-limit.md)
- [0017 Sounds around a speed test](0017-sounds-around-a-test.md)
- [0018 Report line and anonymous usage counts](0018-report-line-and-usage-counts.md)
- [0019 Built with Vega SDK 2.0 for Vega OS 2.0](0019-vega-os-2-target.md)
