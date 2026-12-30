# Knolo Hydroelectric Dam Spillway Flood-Gate Dual-Signoff Authorization Pack

`knolo-pack-dam-spillway-flood-gate-auth` is a standalone, offline-reproducible **Apache-2.0** Knolo Knowledge Image showcase pack (References `HiveForensics-AI/knolo-core#294`, Lane 3).

Synthetic hydroelectric reservoir spillway flood-gate authorization Knowledge Image pack enforcing distinct chief-hydrologist and control-room dual signoff, maintenance lockout interlocks, 15-minute downstream warning siren confirmation, river-channel evacuation clearance, structural chute and 115% inflow crest discharge caps, and fail-closed abstention on stale, offline, or divergent headwater gauge telemetry.

> **Integrity vs. Claim Notice:** A receipt is an integrity check; it does not prove an external claim is true.

## Key Properties

- Separates Layer 1 (`knolo receipt verify` / `cite` + pinned `.knolo` SHA-256 & `stateRoot`) from Layer 2 (offline deterministic hydroelectric spillway gate dual-signoff, siren-clearance, and crest-cap checker).
- Includes a completely independent specification oracle (`src/oracle.mjs`, zero shared code with `src/checker.mjs`) exhaustively cross-checking **3456 discrete synthetic states** with **0 mismatches**.
- Enforces fail-closed abstention on incomplete/corrupted records and conflicting observations, plus separate search receipts (`full-policy.receipt.json` vs `partial-policy.receipt.json`) proving that a cryptographically valid partial receipt (`limit: 2`) still yields **`ABSTAIN_INCOMPLETE_POLICY`**.
- **100% Pure ASCII & LF-only** across all source, documentation, corpus, and fixture files (enforced by `scripts/audit-pack.mjs`).
- **Zero network / zero live LLM dependency**: builds, mounts via `@knolo/mcp@0.2.7` stdio, exports redacted receipts via `@knolo/cli@6.2.14`, verifies, cites, and runs all offline checker + oracle + adversarial tests cleanly on Node 20 and Node 22 with zero `Object.prototype` mutation.
- **Zero secrets and zero private scopes**: built with `@knolo/box@0.1.4` (`files` scope only, `--license Apache-2.0`, `findings: []`, `overrides: []`, never passing `--allow-private`) and validated with `@knolo/core@6.2.8` `checkKnowledgePublishV5`.

## Pinned Knowledge Image (`Apache-2.0`)

| Property | Value |
| --- | --- |
| Repository | `https://github.com/newgodev/knolo-pack-dam-spillway-flood-gate-auth` |
| License | `Apache-2.0` |
| Image Path | `proof/dam-spillway-flood-gate-auth.knolo` |
| Format | Knolo V5 Knowledge Image (`.knolo`) |
| `byteSha256` | `a56ce57efee2b94e37585861520a23352155ff997be28d0f49c55d9518c0efcf` |
| `stateRoot` | `sha256-8098e538476e9020a305cd028b8c57dd66cbcc7cbdb5c8bbb6ea218918c7512d` |
| Size / Chunks | `11036` bytes / `5` atomic chunks (`scopes: ["files"]`) |
| Independent Oracle | `3456` discrete states cross-checked, `0` mismatches |
| Pinned Tooling | `@knolo/cli@6.2.14`, `@knolo/box@0.1.4`, `@knolo/core@6.2.8`, `@knolo/mcp@0.2.7` |
| Publish Audit | `findings: []`, `overrides: []`, `allowPrivateUsed: false` |

## Synthetic Corpus (`corpus/`)

All entities, identifiers, logs, and scenarios in this repository are 100% synthetic benchmark data created for this Apache-2.0 pack.

| File | `RULE_ID` | Summary |
| --- | --- | --- |
| `corpus/01-reservoir-crest-and-inflow-caps.md` | `crest-inflow-caps` | Normal max pool (245m), emergency flood crest (250m), structural chute cap (1800 cms), and 115% inflow discharge cap. |
| `corpus/02-dual-signoff-and-dispatch-auth.md` | `dual-signoff-auth` | Mandatory distinct chief-hydrologist + control-room operator dual signoff and maintenance lockout interlock. |
| `corpus/03-downstream-siren-and-clearance.md` | `downstream-siren-clearance` | Downstream warning siren confirmation (>=15 min lead time) and occupied-zone evacuation clearance. |
| `corpus/04-sensor-telemetry-and-gauge-staleness.md` | `sensor-gauge-integrity` | 300-second sensor/gauge freshness cap, >=2 online headwater gauges, and 0.25m max gauge divergence abstention. |
| `corpus/05-spillway-precedence-and-receipt-boundary.md` | `spillway-boundary` | Deterministic verdict precedence and explicit Layer 1 receipt integrity vs Layer 2 claim boundary. |

## Architecture: Layer 1 (Receipt Integrity) vs. Layer 2 (Offline Policy Checker & Oracle)

1. **Layer 1 (`src/knolo-harness.mjs`):** Verifies the `.knolo` image's pinned `byteSha256` and `stateRoot`, executes `knolo receipt verify` and `knolo receipt cite` via `@knolo/cli@6.2.14`, and decodes cited chunks using fatal UTF-8 validation. Each search (`full-policy` vs `partial-policy`) issues its own distinct receipt (`qr_94c2dfc6e089425cb064de0d` vs `qr_45876722046543748673377a`). Any tampered image byte, tampered receipt digest, or mismatched pin fails closed (`INTEGRITY_REJECTED`).
2. **Layer 2 (`src/checker.mjs`, `src/oracle.mjs`, `src/safe-input.mjs`):** Independently parses the cited rules (`src/rules.mjs`), evaluates synthetic cases deterministically, and cross-checks `3456` discrete states against a zero-shared-code specification oracle (`src/oracle.mjs`). All untrusted object/array/prototype operations run inside defensive `try/catch` guards rejecting `-0`, `NaN`, `Infinity`, revoked `Proxy` objects, 44+ stripped exotic built-ins (`DOMException`, `EventTarget`, `Headers`, `FormData`, `Request`, `Response`, Streams, all 9 `Intl.*`, iterators, `WeakRef`, `FinalizationRegistry`, handled rejected `Promise`), throwing getters/`.length` Proxies, `0 -> -0` mutating length, sparse `[10_000_000]` arrays, and prototype-pollution keys with zero `Object.prototype` mutation.
3. **Partial-Retrieval Proof:** Querying with `limit: 2` (`proof/partial-policy.receipt.json`, receipt `qr_45876722046543748673377a`) yields a cryptographically valid Knolo receipt (`verify.ok === true`), yet Layer 2 returns **`ABSTAIN_INCOMPLETE_POLICY`** because required rules `downstream-siren-clearance, dual-signoff-auth, sensor-gauge-integrity` were omitted. A receipt is an integrity check; it does not prove an external claim is true.

## Quickstart & Offline Verification

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm test
npm run verify
```

To rebuild the `.knolo` image and proof artifacts from scratch:

```sh
npm run build
npm run verify
```

## Recorded `knolo receipt verify` and `knolo receipt cite` Output (`@knolo/cli@6.2.14`)

Full-policy search receipt (`proof/full-policy.receipt.json`):

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/full-policy.receipt.json --pack proof/dam-spillway-flood-gate-auth.knolo
```

```json
{
  "ok": true,
  "version": "knolo-receipt-bundle-v1",
  "type": "openclaw-knolo-query-v1",
  "receiptId": "qr_94c2dfc6e089425cb064de0d",
  "byteSha256": "a56ce57efee2b94e37585861520a23352155ff997be28d0f49c55d9518c0efcf",
  "stateRoot": "sha256-8098e538476e9020a305cd028b8c57dd66cbcc7cbdb5c8bbb6ea218918c7512d",
  "principal": "box:reader",
  "redactedCaller": true,
  "integrity": "record-and-replay",
  "decision": "allow"
}
```

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/full-policy.receipt.json --pack proof/dam-spillway-flood-gate-auth.knolo
```

```json
{
  "version": "knolo-verified-answer-v1",
  "bundleSha256": "sha256-0bf997333924d88bba361e57c91ef71165b55f2fffef2a8f45bcfabef7f78f91",
  "pack": {
    "byteSha256": "a56ce57efee2b94e37585861520a23352155ff997be28d0f49c55d9518c0efcf",
    "stateRoot": "sha256-8098e538476e9020a305cd028b8c57dd66cbcc7cbdb5c8bbb6ea218918c7512d"
  }
}
```

Separate partial-policy search receipt (`proof/partial-policy.receipt.json`, proves `verify.ok === true` -> Layer 2 `ABSTAIN_INCOMPLETE_POLICY`):

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/partial-policy.receipt.json --pack proof/dam-spillway-flood-gate-auth.knolo
```

```json
{
  "ok": true,
  "version": "knolo-receipt-bundle-v1",
  "type": "openclaw-knolo-query-v1",
  "receiptId": "qr_45876722046543748673377a",
  "byteSha256": "a56ce57efee2b94e37585861520a23352155ff997be28d0f49c55d9518c0efcf",
  "stateRoot": "sha256-8098e538476e9020a305cd028b8c57dd66cbcc7cbdb5c8bbb6ea218918c7512d",
  "principal": "box:reader",
  "redactedCaller": true,
  "integrity": "record-and-replay",
  "decision": "allow"
}
```

## Synthetic Case Evaluation Summary (Layer 2 Offline Checker)

| Case ID | Expected Verdict | Actual Verdict | Layer 1 Receipt OK | Findings |
| --- | --- | --- | --- | ---: |
| `approve-emergency-crest-override-release` | `APPROVE_EMERGENCY_CREST_RELEASE` | `APPROVE_EMERGENCY_CREST_RELEASE` | `True` | 0 |
| `approve-normal-spillway-release` | `APPROVE_SPILLWAY_GATE_RELEASE` | `APPROVE_SPILLWAY_GATE_RELEASE` | `True` | 0 |
| `deny-inflow-crest-cap-exceeded` | `DENY_INFLOW_CREST_CAP_EXCEEDED` | `DENY_INFLOW_CREST_CAP_EXCEEDED` | `True` | 1 |
| `deny-maintenance-lockout-active` | `DENY_MAINTENANCE_LOCKOUT_ACTIVE` | `DENY_MAINTENANCE_LOCKOUT_ACTIVE` | `True` | 1 |
| `deny-missing-dual-signoff` | `DENY_DUAL_SIGNOFF_MISSING` | `DENY_DUAL_SIGNOFF_MISSING` | `True` | 1 |
| `deny-siren-lead-time-unconfirmed` | `DENY_DOWNSTREAM_SIREN_UNCONFIRMED` | `DENY_DOWNSTREAM_SIREN_UNCONFIRMED` | `True` | 1 |
| `negative-ambiguous-divergent-headwater-gauges` | `ABSTAIN_CONFLICTING_GAUGE_READINGS` | `ABSTAIN_CONFLICTING_GAUGE_READINGS` | `True` | 1 |
| `negative-incomplete-stale-gauge-telemetry` | `ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY` | `ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY` | `True` | 2 |

## License, Entrant & AI Disclosure

- **License:** Apache License 2.0 (see [`LICENSE`](LICENSE)).
- **Entrant & Disclosure:** Human entrant `@newgodev` confirms authorship/right to contribute all original work in this repository under Apache-2.0 and stands behind this submission. Disclosed AI coding and verification assistance was used during development and testing; all Knowledge Image builds, receipt verifications, citations, tamper checks, oracle sweeps, and offline checker runs were executed and verified directly.
- **Boundary Statement:** A receipt is an integrity check; it does not prove an external claim is true.
