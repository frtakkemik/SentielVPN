# ADR 0001 — Bare React Native (Community CLI), New Architecture, no Expo

Date: 2026-10-15 · Status: accepted

## Context
One shared UI for Android and iOS; the tunnel must be native (VpnService / NEPacketTunnelProvider). The team wants a single TypeScript codebase for UI and state.

## Decision
- React Native **0.87.1** via `@react-native-community/cli@20.2.0` (latest stable at the time, released 2026-08-26), TypeScript `strict` plus `noUncheckedIndexedAccess`.
- New Architecture (default): one app-local **TurboModule** `SentinelVpn` with a Codegen spec (`src/native/NativeSentinelVpn.ts`), including a typed `EventEmitter` for status.
- No Expo, no navigation or state libraries: four screens are a state switch; state is `useReducer` + context. Fewer native dependencies = smaller supply-chain and upgrade surface.

## Consequences
- iOS needs ObjC++ glue (`SentinelVpnModule.mm`) for the Swift implementation.
- Navigation features (deep links, stacks) would require revisiting this decision.
