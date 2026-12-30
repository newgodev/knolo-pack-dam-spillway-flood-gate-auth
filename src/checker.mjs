// Layer 2: Deterministic offline dam spillway flood-gate authorization checker.
// Separate from Layer 1 receipt verification.
// A receipt is an integrity check; it does not prove an external claim is true.
// Apache-2.0.
import {
  isPlainObjectSafe,
  safeArrayItem,
  safeArrayLength,
  safeArrayLengthUnchanged,
  safeBoolean,
  safeFiniteNumber,
  safeGet,
  safeIsArray,
  safeNonEmptyString,
  safeString,
} from './safe-input.mjs';
import { RECEIPT_DISCLAIMER } from './rules.mjs';

function pickHighestPrecedence(verdicts, precedenceList, fallbackVerdict) {
  let best = fallbackVerdict;
  let bestRank = precedenceList.indexOf(best);
  if (bestRank === -1) bestRank = precedenceList.length;
  for (const v of verdicts) {
    const rank = precedenceList.indexOf(v);
    if (rank !== -1 && rank < bestRank) {
      best = v;
      bestRank = rank;
    }
  }
  return best;
}

export function evaluateSpillwayCase(assembledPolicy, rawCase) {
  const baseMeta = { layer: 'offline-policy-decision', disclaimer: RECEIPT_DISCLAIMER };

  if (!isPlainObjectSafe(assembledPolicy) || assembledPolicy.complete !== true || !assembledPolicy.policy) {
    const missing =
      isPlainObjectSafe(assembledPolicy) && safeIsArray(assembledPolicy.missingRuleIds)
        ? assembledPolicy.missingRuleIds
        : ['unknown-policy-state'];
    return {
      ...baseMeta,
      ok: true,
      verdict: 'ABSTAIN_INCOMPLETE_POLICY',
      reason: `missing rules: ${missing.join(', ')}`,
      findings: [],
    };
  }
  const policy = assembledPolicy.policy;

  if (!isPlainObjectSafe(rawCase)) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'case-must-be-plain-object', findings: [] };
  }

  const fields = [
    'caseId',
    'gateId',
    'inflowCms',
    'inflowSensorAgeSeconds',
    'requestedDischargeCms',
    'gateMaintenanceLockout',
    'chiefHydrologistAuth',
    'chiefHydrologistId',
    'controlRoomOperatorAuth',
    'controlRoomOperatorId',
    'downstreamSirenConfirmed',
    'sirenLeadTimeMinutes',
    'downstreamZoneOccupied',
    'evacuationCleared',
    'gauges',
  ];
  const got = Object.create(null);
  for (const f of fields) {
    const res = safeGet(rawCase, f);
    if (!res.ok && !res.missing) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `throwing-getter:${f}`, findings: [] };
    }
    got[f] = res;
  }

  const caseId = safeNonEmptyString(got.caseId.value);
  const gateId = safeString(got.gateId.value);
  const inflowCms = safeFiniteNumber(got.inflowCms.value);
  const inflowAge = safeFiniteNumber(got.inflowSensorAgeSeconds.value);
  const reqDischarge = safeFiniteNumber(got.requestedDischargeCms.value);
  const lockout = safeBoolean(got.gateMaintenanceLockout.value);
  const hydroAuth = safeBoolean(got.chiefHydrologistAuth.value);
  const hydroId = safeString(got.chiefHydrologistId.value);
  const ctrlAuth = safeBoolean(got.controlRoomOperatorAuth.value);
  const ctrlId = safeString(got.controlRoomOperatorId.value);
  const sirenOk = safeBoolean(got.downstreamSirenConfirmed.value);
  const sirenLead = safeFiniteNumber(got.sirenLeadTimeMinutes.value);
  const zoneOcc = safeBoolean(got.downstreamZoneOccupied.value);
  const evacClear = safeBoolean(got.evacuationCleared.value);

  if (
    !caseId.ok ||
    !gateId.ok ||
    !inflowCms.ok ||
    inflowCms.value <= 0 ||
    !inflowAge.ok ||
    inflowAge.value < 0 ||
    !reqDischarge.ok ||
    reqDischarge.value < policy.minReleaseStepCms ||
    !lockout.ok ||
    !hydroAuth.ok ||
    !hydroId.ok ||
    !ctrlAuth.ok ||
    !ctrlId.ok ||
    !sirenOk.ok ||
    !sirenLead.ok ||
    sirenLead.value < 0 ||
    !zoneOcc.ok ||
    !evacClear.ok
  ) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'invalid-top-level-parameters', findings: [] };
  }

  const gLen = got.gauges.ok ? safeArrayLength(got.gauges.value) : { ok: false, length: 0, reason: 'missing-gauges' };
  if (!gLen.ok) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `gauges:${gLen.reason}`, findings: [] };
  }

  const findings = [];
  const verdicts = [];

  if (gateId.value.length === 0) {
    verdicts.push('ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY');
    findings.push({ kind: 'telemetry', detail: 'missing-gateId' });
  }
  if (inflowAge.value > policy.sensorMaxAgeSeconds) {
    verdicts.push('ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY');
    findings.push({ kind: 'telemetry', detail: `inflowSensorAgeSeconds=${inflowAge.value}>${policy.sensorMaxAgeSeconds}` });
  }

  const parsedGauges = [];
  const byGaugeId = new Map();
  let onlineFreshCount = 0;
  let minElev = Infinity;
  let maxElev = -Infinity;
  let sumElev = 0;

  for (let i = 0; i < gLen.length; i += 1) {
    if (!safeArrayLengthUnchanged(got.gauges.value, gLen.length)) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'gauges-array-mutated', findings: [] };
    }
    const item = safeArrayItem(got.gauges.value, i);
    if (!item.ok || !isPlainObjectSafe(item.value)) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `gauges[${i}]:invalid-object`, findings: [] };
    }
    const rGid = safeGet(item.value, 'gaugeId');
    const rElev = safeGet(item.value, 'elevationMeters');
    const rAge = safeGet(item.value, 'ageSeconds');
    const rStat = safeGet(item.value, 'status');
    if (!rGid.ok || !rElev.ok || !rAge.ok || !rStat.ok) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `gauges[${i}]:missing-or-throwing-fields`, findings: [] };
    }
    const gid = safeNonEmptyString(rGid.value);
    const elev = safeFiniteNumber(rElev.value);
    const age = safeFiniteNumber(rAge.value);
    const stat = safeString(rStat.value);
    if (!gid.ok || !elev.ok || elev.value <= 0 || !age.ok || age.value < 0 || !stat.ok) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `gauges[${i}]:invalid-field-types`, findings: [] };
    }
    if (!policy.allowedGaugeStatuses.has(stat.value)) {
      verdicts.push('ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY');
      findings.push({ kind: 'telemetry', detail: `${gid.value}:unknown-status:${stat.value}` });
    }
    const row = { gaugeId: gid.value, elevationMeters: elev.value, ageSeconds: age.value, status: stat.value };
    if (policy.rejectDuplicateGaugeConflicts && byGaugeId.has(row.gaugeId)) {
      const prev = byGaugeId.get(row.gaugeId);
      if (Math.abs(prev.elevationMeters - row.elevationMeters) > 1e-9 || prev.status !== row.status) {
        verdicts.push('ABSTAIN_CONFLICTING_GAUGE_READINGS');
        findings.push({ kind: 'gauge-conflict', detail: `duplicate-gauge:${row.gaugeId}` });
      }
    } else {
      byGaugeId.set(row.gaugeId, row);
    }

    if (row.status !== 'ONLINE' || row.ageSeconds > policy.sensorMaxAgeSeconds) {
      verdicts.push('ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY');
      findings.push({ kind: 'telemetry', detail: `${row.gaugeId}:status=${row.status},age=${row.ageSeconds}` });
    } else {
      onlineFreshCount += 1;
      if (row.elevationMeters < minElev) minElev = row.elevationMeters;
      if (row.elevationMeters > maxElev) maxElev = row.elevationMeters;
      sumElev += row.elevationMeters;
    }
    parsedGauges.push(row);
  }
  if (!safeArrayLengthUnchanged(got.gauges.value, gLen.length)) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'gauges-array-mutated', findings: [] };
  }

  if (onlineFreshCount < policy.minOnlineGauges) {
    verdicts.push('ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY');
    findings.push({ kind: 'telemetry', detail: `onlineFreshCount=${onlineFreshCount}<${policy.minOnlineGauges}` });
  }
  if (onlineFreshCount >= 2 && Number((maxElev - minElev).toFixed(6)) > policy.maxGaugeDivergenceMeters) {
    verdicts.push('ABSTAIN_CONFLICTING_GAUGE_READINGS');
    findings.push({ kind: 'gauge-divergence', detail: `spread=${(maxElev - minElev).toFixed(3)}m>${policy.maxGaugeDivergenceMeters}m` });
  }

  const preVerdict = pickHighestPrecedence(verdicts, policy.verdictPrecedence, 'APPROVE_SPILLWAY_GATE_RELEASE');
  if (preVerdict.startsWith('ABSTAIN_')) {
    return { ...baseMeta, ok: true, caseId: caseId.value, verdict: preVerdict, reason: `fail-closed on ${findings.length} telemetry/gauge defect(s)`, findings };
  }

  const meanElevation = sumElev / onlineFreshCount;
  const isEmergencyCrest = meanElevation >= policy.emergencyCrestMeters;

  if (policy.enforceMaintenanceLockout && lockout.value) {
    verdicts.push('DENY_MAINTENANCE_LOCKOUT_ACTIVE');
    findings.push({ kind: 'lockout', detail: 'gateMaintenanceLockout=true' });
  }

  const signersDistinct = !policy.requireDistinctSigners || (hydroId.value.length > 0 && ctrlId.value.length > 0 && hydroId.value !== ctrlId.value);
  if (policy.requireDualSignoff && (!hydroAuth.value || !ctrlAuth.value || !signersDistinct)) {
    verdicts.push('DENY_DUAL_SIGNOFF_MISSING');
    findings.push({ kind: 'dual-signoff', detail: `hydro=${hydroAuth.value},ctrl=${ctrlAuth.value},distinct=${signersDistinct}` });
  }

  if (policy.requireSirenConfirmation && (!sirenOk.value || sirenLead.value < policy.minSirenLeadMinutes)) {
    verdicts.push('DENY_DOWNSTREAM_SIREN_UNCONFIRMED');
    findings.push({ kind: 'siren', detail: `confirmed=${sirenOk.value},leadMin=${sirenLead.value}` });
  }

  if (policy.requireEvacuationClear && zoneOcc.value && !evacClear.value) {
    verdicts.push('DENY_DOWNSTREAM_EVACUATION_PENDING');
    findings.push({ kind: 'evacuation', detail: 'downstreamZoneOccupied=true,evacuationCleared=false' });
  }

  if (reqDischarge.value > policy.maxSafeDischargeCms) {
    verdicts.push('DENY_EXCEEDS_CHUTE_CAPACITY');
    findings.push({ kind: 'chute-capacity', detail: `req=${reqDischarge.value}>max=${policy.maxSafeDischargeCms}` });
  }

  const maxNormalDischarge = (inflowCms.value * policy.maxNetOutflowRatioPct) / 100;
  if (!isEmergencyCrest && reqDischarge.value > maxNormalDischarge + 1e-9) {
    verdicts.push('DENY_INFLOW_CREST_CAP_EXCEEDED');
    findings.push({ kind: 'inflow-cap', detail: `req=${reqDischarge.value}>cap=${maxNormalDischarge.toFixed(2)}` });
  }

  const fallback = isEmergencyCrest ? 'APPROVE_EMERGENCY_CREST_RELEASE' : 'APPROVE_SPILLWAY_GATE_RELEASE';
  const finalVerdict = pickHighestPrecedence(verdicts, policy.verdictPrecedence, fallback);
  return {
    ...baseMeta,
    ok: true,
    caseId: caseId.value,
    verdict: finalVerdict,
    metrics: { meanElevationMeters: Number(meanElevation.toFixed(4)), maxNormalDischargeCms: Number(maxNormalDischarge.toFixed(2)) },
    reason: findings.length === 0 ? (isEmergencyCrest ? 'emergency-crest-release-authorized' : 'spillway-gate-release-authorized') : `${findings.length} spillway denial(s)`,
    findings,
  };
}

export function combineIntegrityAndDecision(receiptCheck, policyDecision) {
  const rcOk = isPlainObjectSafe(receiptCheck) ? safeGet(receiptCheck, 'ok') : { ok: false, value: false };
  if (!rcOk.ok || rcOk.value !== true) {
    return { ok: false, finalVerdict: 'INTEGRITY_REJECTED', receiptCheck, policyDecision: null, disclaimer: RECEIPT_DISCLAIMER };
  }
  if (!isPlainObjectSafe(policyDecision)) {
    return { ok: false, finalVerdict: 'INVALID_INPUT_REJECTED', receiptCheck, policyDecision: null, disclaimer: RECEIPT_DISCLAIMER };
  }
  const pdOk = safeGet(policyDecision, 'ok');
  const pdVerdict = safeGet(policyDecision, 'verdict');
  if (!pdOk.ok || typeof pdOk.value !== 'boolean' || !pdVerdict.ok || typeof pdVerdict.value !== 'string') {
    return { ok: false, finalVerdict: 'INVALID_INPUT_REJECTED', receiptCheck, policyDecision: null, disclaimer: RECEIPT_DISCLAIMER };
  }
  return { ok: pdOk.value, finalVerdict: pdVerdict.value, receiptCheck, policyDecision, disclaimer: RECEIPT_DISCLAIMER };
}
