# Dam Spillway Flood Gate Authorization Policy Rule 01: Reservoir Crest and Inflow Caps

POLICY_PACK: knolo-pack-dam-spillway-flood-gate-auth
POLICY_VERSION: 1.0.0
RULE_ID: crest-inflow-caps
KEYWORDS: dam spillway flood gate authorization policy rule reservoir crest inflow cap

**Scope**

All dam spillway flood gate authorization policy rule evaluations enforce hydroelectric reservoir elevation thresholds, structural spillway chute limits, and inflow-proportional discharge caps:

- `NORMAL_MAX_POOL_METERS = 245.0`
- `EMERGENCY_CREST_METERS = 250.0`
- `MAX_SAFE_DISCHARGE_CMS = 1800`
- `MAX_NET_OUTFLOW_RATIO_PCT = 115`
- `MIN_RELEASE_STEP_CMS = 10`

**Discharge Limits**

1. Requested spillway discharge (`requestedDischargeCms`) must never exceed structural chute capacity (`1800` cubic meters per second); exceeding triggers `DENY_EXCEEDS_CHUTE_CAPACITY`.
2. When verified mean headwater elevation is below the emergency flood crest (`250.0` meters), requested spillway discharge must not exceed `115%` of measured inflow (`inflowCms`); exceeding triggers `DENY_INFLOW_CREST_CAP_EXCEEDED` to prevent artificial downstream flood waves.
3. When verified mean headwater elevation is at or above `250.0` meters, emergency crest relief is authorized up to `1800` cms (`APPROVE_EMERGENCY_CREST_RELEASE`) provided all telemetry, lockout, dual-signoff, and downstream siren rules pass.
