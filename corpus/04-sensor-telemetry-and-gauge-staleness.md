# Dam Spillway Flood Gate Authorization Policy Rule 04: Stale Sensor and Gauge Divergence Guard

POLICY_PACK: knolo-pack-dam-spillway-flood-gate-auth
POLICY_VERSION: 1.0.0
RULE_ID: sensor-gauge-integrity
KEYWORDS: dam spillway flood gate authorization policy rule stale sensor gauge divergence

**Scope**

All dam spillway flood gate authorization policy rule evaluations fail closed when headwater elevation gauges or inflow sensors are stale, offline, incomplete, or mutually inconsistent:

- `SENSOR_MAX_AGE_SECONDS = 300`
- `MIN_ONLINE_GAUGES = 2`
- `MAX_GAUGE_DIVERGENCE_METERS = 0.25`
- `ALLOWED_GAUGE_STATUSES = ONLINE,DEGRADED,OFFLINE`
- `REJECT_DUPLICATE_GAUGE_CONFLICTS = true`

**Telemetry Integrity Controls**

1. At least `2` independent headwater gauges must report `status: ONLINE` with `ageSeconds <= 300`, and `inflowSensorAgeSeconds <= 300`; otherwise fail closed with `ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY`.
2. If the spread between maximum and minimum online gauge elevation exceeds `0.25` meters, or duplicate `gaugeId` records disagree, fail closed with `ABSTAIN_CONFLICTING_GAUGE_READINGS`.
