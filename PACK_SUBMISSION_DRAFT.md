## Lane 3 Showcase Pack Submission: `knolo-pack-dam-spillway-flood-gate-auth` (Apache-2.0, Part of #294)

- **Repository:** https://github.com/newgodev/knolo-pack-dam-spillway-flood-gate-auth
- **License:** Apache-2.0 (`LICENSE` included; `knolo-box export --license Apache-2.0`, `findings: []`, `overrides: []`, `scopes: ["files"]`, never `--allow-private`)
- **Pinned Knowledge Image:** `proof/dam-spillway-flood-gate-auth.knolo` (`11036` bytes, `5` chunks, byte-identical deterministic rebuild verified)
- **Pinned `byteSha256`:** `a56ce57efee2b94e37585861520a23352155ff997be28d0f49c55d9518c0efcf`
- **Pinned `stateRoot`:** `sha256-8098e538476e9020a305cd028b8c57dd66cbcc7cbdb5c8bbb6ea218918c7512d`
- **Independent Specification Oracle:** `3456` discrete synthetic states cross-checked (`0` mismatches)
- **Separate Search Receipts:** full-policy `qr_94c2dfc6e089425cb064de0d` (5/5 rules) vs partial-policy `qr_45876722046543748673377a` (2/5 rules -> `ABSTAIN_INCOMPLETE_POLICY`)
- **Pinned Packages:** `@knolo/cli@6.2.14`, `@knolo/box@0.1.4`, `@knolo/core@6.2.8`, `@knolo/mcp@0.2.7`
- **CI Workflow:** `.github/workflows/ci.yml` (Node 20 & Node 22 matrix running `npm ci --ignore-scripts --no-audit --no-fund`, `npm run demo`, `npm test`, and `npm run verify`)

### What This Pack Demonstrates

Synthetic hydroelectric reservoir spillway flood-gate authorization Knowledge Image pack enforcing distinct chief-hydrologist and control-room dual signoff, maintenance lockout interlocks, 15-minute downstream warning siren confirmation, river-channel evacuation clearance, structural chute and 115% inflow crest discharge caps, and fail-closed abstention on stale, offline, or divergent headwater gauge telemetry.

- Separates Layer 1 (`knolo receipt verify` / `cite` + pinned `.knolo` SHA-256 & `stateRoot`) from Layer 2 (offline deterministic hydroelectric spillway gate dual-signoff, siren-clearance, and crest-cap checker).
- Includes a completely independent specification oracle (`src/oracle.mjs`, zero shared code with `src/checker.mjs`) exhaustively cross-checking **3456 discrete synthetic states** with **0 mismatches**.
- Includes explicit fail-closed negative cases for incomplete/truncated logs and conflicting records, separate receipts per search (`full-policy` vs `partial-policy`), tamper fail-closed checks, and 44+ exotic/adversarial input guards passing under Node 22, Real-Node-20 `DOMException` simulation, and `Object.freeze(Object.prototype)`.

> **Receipt vs. Claim Boundary:** A receipt is an integrity check; it does not prove an external claim is true.

### Local `knolo receipt verify` Output (`@knolo/cli@6.2.14`)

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

### Local `knolo receipt cite` Output (`@knolo/cli@6.2.14`)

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

### Offline Checker, Independent Oracle & Negative Test Results

- `npm test` (`node --test test.mjs`): **6/6 tests pass (0 fail, 0 skipped)** on Node 22, Real-Node-20 `DOMException` simulation, and `Object.freeze(Object.prototype)`.
- `npm run verify`: `pureAscii: true`, `lfOnly: true`, `findingsCount: 0`, `byteIdenticalRebuild: true`, `tamperedReceiptRejected: true`, `tamperedPackRejected: true`, `casesVerified: 8`, `oracleStatesChecked: 3456`.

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

### Entrant, License & AI Disclosure

I (`@newgodev`) am the human entrant, confirm the right to contribute all original synthetic corpus documents, code, and Knowledge Image artifacts under **Apache-2.0**, and stand behind this submission (References #294). Disclosed AI coding and audit assistance was used during development and testing; all builds, `knolo receipt verify`, `knolo receipt cite`, tamper checks, oracle sweeps, and offline tests were run and verified locally. A receipt is an integrity check; it does not prove an external claim is true.
