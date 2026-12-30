# Dam Spillway Flood Gate Authorization Policy Rule 03: Downstream Warning Siren and Clearance

POLICY_PACK: knolo-pack-dam-spillway-flood-gate-auth
POLICY_VERSION: 1.0.0
RULE_ID: downstream-siren-clearance
KEYWORDS: dam spillway flood gate authorization policy rule downstream warning siren clearance

**Scope**

All dam spillway flood gate authorization policy rule evaluations require verified downstream acoustic warning siren confirmation and river-channel clearance before opening spillway gates:

- `REQUIRE_SIREN_CONFIRMATION = true`
- `MIN_SIREN_LEAD_MINUTES = 15`
- `REQUIRE_DOWNSTREAM_EVACUATION_CLEAR = true`

**Warning Controls**

1. Downstream warning sirens must be confirmed active (`downstreamSirenConfirmed: true`) with at least `15` minutes of verified lead time (`sirenLeadTimeMinutes >= 15`); otherwise fail closed with `DENY_DOWNSTREAM_SIREN_UNCONFIRMED`.
2. If `downstreamZoneOccupied` is `true` and `evacuationCleared` is `false`, gate opening is blocked (`DENY_DOWNSTREAM_EVACUATION_PENDING`).
