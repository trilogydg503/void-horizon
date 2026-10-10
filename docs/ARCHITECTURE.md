# VOID HORIZON — Architecture

> Status: Phase 0. This document records **verified** capabilities only. Anything
> not yet tested is listed as a gap or as untested.

## Starting architecture (from `AGENTS.md`)

- TypeScript + current stable Electron
- `WebContentsView` per website tab; a separate trusted local UI
- `@ghostery/adblocker-electron` as the initial blocking engine

## Versions checked on 2026-10-10 (`npm view`)

| Package | Version | Notes |
| --- | --- | --- |
| electron | 44.7.0 | `latest` dist-tag; 45 is in beta |
| @ghostery/adblocker-electron | 2.20.1 | MPL-2.0; last published 2026-10-09 |
| typescript | 7.0.2 | |

Versions actually used are pinned in `package-lock.json` once dependencies are installed.

## Process boundaries

| Area | Responsibility |
| --- | --- |
| Main process | Tab/session lifecycle, navigation policy, permissions, downloads |
| Trusted UI | Address bar, tabs, bookmarks, settings, Shield controls |
| Website views | Untrusted page content; no privileged application interface |
| Horizon Shield | Filter engine, policy, scoped exceptions, explainable events |
| Profile storage | Versioned settings, bookmarks/history, migrations |
| Diagnostics | Bounded local evidence, redacted export, no telemetry |

## Known Electron constraint: one `webRequest` listener per event

Electron's documentation: "Only the last attached `listener` will be used." A second
`onBeforeRequest` registration silently replaces the blocker's. One policy-pipeline
module will own every `webRequest` registration.

## Spike results

Pending.
