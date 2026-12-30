# Dam Spillway Flood Gate Authorization Policy Rule 05: Verdict Precedence and Receipt Boundary

POLICY_PACK: knolo-pack-dam-spillway-flood-gate-auth
POLICY_VERSION: 1.0.0
RULE_ID: spillway-boundary
KEYWORDS: dam spillway flood gate authorization policy rule precedence receipt boundary

**Scope**

All dam spillway flood gate authorization policy rule evaluations follow a deterministic verdict precedence table and separate Layer 1 cryptographic receipt integrity from Layer 2 hydroelectric gate-control authorization:

- `VERDICT_PRECEDENCE = ABSTAIN_INCOMPLETE_POLICY,ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY,ABSTAIN_CONFLICTING_GAUGE_READINGS,DENY_MAINTENANCE_LOCKOUT_ACTIVE,DENY_DUAL_SIGNOFF_MISSING,DENY_DOWNSTREAM_SIREN_UNCONFIRMED,DENY_DOWNSTREAM_EVACUATION_PENDING,DENY_EXCEEDS_CHUTE_CAPACITY,DENY_INFLOW_CREST_CAP_EXCEEDED,APPROVE_EMERGENCY_CREST_RELEASE,APPROVE_SPILLWAY_GATE_RELEASE`
- `REQUIRED_RULE_COUNT = 5`

**Boundary Statement**

A receipt is an integrity check; it does not prove an external claim is true.
All five rules (`crest-inflow-caps`, `downstream-siren-clearance`, `dual-signoff-auth`, `sensor-gauge-integrity`, `spillway-boundary`) must be cited from the verified Knowledge Image before issuing an approval or denial. Missing any rule fails closed with `ABSTAIN_INCOMPLETE_POLICY`.
