// Deterministic corpus rule parser and query constants for
// knolo-pack-dam-spillway-flood-gate-auth.
// Apache-2.0.
import { createHash } from 'node:crypto';
import { safeIsArray } from './safe-input.mjs';

export const PACK_SLUG = 'dam-spillway-flood-gate-auth';
export const RECEIPT_DISCLAIMER = 'A receipt is an integrity check; it does not prove an external claim is true.';
export const CANONICAL_QUERY = 'dam spillway flood gate authorization policy rule';
export const PARTIAL_QUERY = 'dam spillway flood gate authorization policy rule';
export const REQUIRED_RULE_IDS = [
  'crest-inflow-caps',
  'downstream-siren-clearance',
  'dual-signoff-auth',
  'sensor-gauge-integrity',
  'spillway-boundary',
];

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function parseKv(text, key) {
  const re = new RegExp('`' + key + '\\s*=\\s*([^`\\r\\n]+)`');
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

export function parseRuleChunk(text) {
  if (typeof text !== 'string') throw new Error('Chunk content must be a string');
  const idMatch = text.match(/^RULE_ID:\s*([a-z0-9-]+)\s*$/m);
  const packMatch = text.match(/^POLICY_PACK:\s*([a-z0-9-]+)\s*$/m);
  const verMatch = text.match(/^POLICY_VERSION:\s*([0-9.]+)\s*$/m);
  if (!idMatch || !packMatch || !verMatch) throw new Error('Malformed corpus chunk header');
  const ruleId = idMatch[1];
  const policyPack = packMatch[1];
  const policyVersion = verMatch[1];
  const params = {};

  if (ruleId === 'crest-inflow-caps') {
    params.normalMaxPoolMeters = Number(parseKv(text, 'NORMAL_MAX_POOL_METERS'));
    params.emergencyCrestMeters = Number(parseKv(text, 'EMERGENCY_CREST_METERS'));
    params.maxSafeDischargeCms = Number(parseKv(text, 'MAX_SAFE_DISCHARGE_CMS'));
    params.maxNetOutflowRatioPct = Number(parseKv(text, 'MAX_NET_OUTFLOW_RATIO_PCT'));
    params.minReleaseStepCms = Number(parseKv(text, 'MIN_RELEASE_STEP_CMS'));
  } else if (ruleId === 'dual-signoff-auth') {
    params.requireDualSignoff = parseKv(text, 'REQUIRE_DUAL_OPERATOR_SIGNOFF') === 'true';
    params.requireDistinctSigners = parseKv(text, 'REQUIRE_DISTINCT_SIGNERS') === 'true';
    params.enforceMaintenanceLockout = parseKv(text, 'ENFORCE_MAINTENANCE_LOCKOUT') === 'true';
  } else if (ruleId === 'downstream-siren-clearance') {
    params.requireSirenConfirmation = parseKv(text, 'REQUIRE_SIREN_CONFIRMATION') === 'true';
    params.minSirenLeadMinutes = Number(parseKv(text, 'MIN_SIREN_LEAD_MINUTES'));
    params.requireEvacuationClear = parseKv(text, 'REQUIRE_DOWNSTREAM_EVACUATION_CLEAR') === 'true';
  } else if (ruleId === 'sensor-gauge-integrity') {
    params.sensorMaxAgeSeconds = Number(parseKv(text, 'SENSOR_MAX_AGE_SECONDS'));
    params.minOnlineGauges = Number(parseKv(text, 'MIN_ONLINE_GAUGES'));
    params.maxGaugeDivergenceMeters = Number(parseKv(text, 'MAX_GAUGE_DIVERGENCE_METERS'));
    params.allowedGaugeStatuses = new Set((parseKv(text, 'ALLOWED_GAUGE_STATUSES') || '').split(',').map((s) => s.trim()).filter(Boolean));
    params.rejectDuplicateGaugeConflicts = parseKv(text, 'REJECT_DUPLICATE_GAUGE_CONFLICTS') === 'true';
  } else if (ruleId === 'spillway-boundary') {
    params.verdictPrecedence = (parseKv(text, 'VERDICT_PRECEDENCE') || '').split(',').map((s) => s.trim()).filter(Boolean);
    params.requiredRuleCount = Number(parseKv(text, 'REQUIRED_RULE_COUNT'));
  }
  return { ruleId, policyPack, policyVersion, params };
}

export function assemblePolicyFromChunks(chunkTexts) {
  if (!safeIsArray(chunkTexts)) {
    return { complete: false, retrievedRuleIds: [], missingRuleIds: [...REQUIRED_RULE_IDS], policy: null };
  }
  const byId = new Map();
  for (const text of chunkTexts) {
    const parsed = parseRuleChunk(text);
    byId.set(parsed.ruleId, parsed);
  }
  const retrievedRuleIds = [...byId.keys()].sort();
  const missingRuleIds = REQUIRED_RULE_IDS.filter((id) => !byId.has(id));
  if (missingRuleIds.length > 0) return { complete: false, retrievedRuleIds, missingRuleIds, policy: null };

  return {
    complete: true,
    retrievedRuleIds,
    missingRuleIds: [],
    policy: {
      policyPack: byId.get('crest-inflow-caps').policyPack,
      policyVersion: byId.get('crest-inflow-caps').policyVersion,
      ...byId.get('crest-inflow-caps').params,
      ...byId.get('dual-signoff-auth').params,
      ...byId.get('downstream-siren-clearance').params,
      ...byId.get('sensor-gauge-integrity').params,
      verdictPrecedence: byId.get('spillway-boundary').params.verdictPrecedence,
    },
  };
}
