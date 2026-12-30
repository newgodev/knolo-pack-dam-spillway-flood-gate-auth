# Dam Spillway Flood Gate Authorization Policy Rule 02: Dual Signoff and Maintenance Lockout

POLICY_PACK: knolo-pack-dam-spillway-flood-gate-auth
POLICY_VERSION: 1.0.0
RULE_ID: dual-signoff-auth
KEYWORDS: dam spillway flood gate authorization policy rule dual signoff maintenance lockout

**Scope**

All dam spillway flood gate authorization policy rule evaluations enforce two-person control and physical maintenance interlocks:

- `REQUIRE_DUAL_OPERATOR_SIGNOFF = true`
- `REQUIRE_DISTINCT_SIGNERS = true`
- `ENFORCE_MAINTENANCE_LOCKOUT = true`

**Authorization Rules**

1. If `gateMaintenanceLockout` is `true`, spillway gate actuation is strictly blocked (`DENY_MAINTENANCE_LOCKOUT_ACTIVE`).
2. Both `chiefHydrologistAuth: true` and `controlRoomOperatorAuth: true` with non-empty distinct identifiers (`chiefHydrologistId !== controlRoomOperatorId`) are mandatory; otherwise fail closed with `DENY_DUAL_SIGNOFF_MISSING`.
