// Independent dam spillway flood-gate authorization oracle for
// knolo-pack-dam-spillway-flood-gate-auth. Shares zero code with src/checker.mjs.
// Apache-2.0.
import assert from 'node:assert/strict';

export function oracleVerdict(tc) {
  if (tc.inflowSensorAgeSeconds > 300) return 'ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY';
  const g1 = tc.gauges[0];
  const g2 = tc.gauges[1];
  if (g1.status !== 'ONLINE' || g2.status !== 'ONLINE' || g1.ageSeconds > 300 || g2.ageSeconds > 300) {
    return 'ABSTAIN_STALE_OR_INCOMPLETE_TELEMETRY';
  }
  const spread = Number(Math.abs(g1.elevationMeters - g2.elevationMeters).toFixed(6));
  if (spread > 0.25) return 'ABSTAIN_CONFLICTING_GAUGE_READINGS';

  if (tc.gateMaintenanceLockout) return 'DENY_MAINTENANCE_LOCKOUT_ACTIVE';
  if (!tc.chiefHydrologistAuth || !tc.controlRoomOperatorAuth || tc.chiefHydrologistId === tc.controlRoomOperatorId) {
    return 'DENY_DUAL_SIGNOFF_MISSING';
  }
  if (!tc.downstreamSirenConfirmed || tc.sirenLeadTimeMinutes < 15) {
    return 'DENY_DOWNSTREAM_SIREN_UNCONFIRMED';
  }
  if (tc.downstreamZoneOccupied && !tc.evacuationCleared) {
    return 'DENY_DOWNSTREAM_EVACUATION_PENDING';
  }
  if (tc.requestedDischargeCms > 1800) {
    return 'DENY_EXCEEDS_CHUTE_CAPACITY';
  }
  const meanElev = (g1.elevationMeters + g2.elevationMeters) / 2;
  const emergCrest = meanElev >= 250.0;
  if (!emergCrest && tc.requestedDischargeCms > tc.inflowCms * 1.15 + 1e-9) {
    return 'DENY_INFLOW_CREST_CAP_EXCEEDED';
  }
  return emergCrest ? 'APPROVE_EMERGENCY_CREST_RELEASE' : 'APPROVE_SPILLWAY_GATE_RELEASE';
}

export function runExhaustiveOracle(assembledPolicy, evaluateFn) {
  let checked = 0;
  let mismatches = 0;

  const elevations = [240.0, 245.0, 249.5, 250.5];
  const gaugeModes = [
    { age1: 30, age2: 45, delta: 0.04, stat2: 'ONLINE' },
    { age1: 310, age2: 45, delta: 0.04, stat2: 'ONLINE' },
    { age1: 30, age2: 45, delta: 0.35, stat2: 'ONLINE' },
    { age1: 30, age2: 45, delta: 0.04, stat2: 'OFFLINE' },
  ];
  const signoffs = [
    { h: true, c: true, hId: 'HYD-01', cId: 'OPS-02' },
    { h: true, c: false, hId: 'HYD-01', cId: 'OPS-02' },
    { h: true, c: true, hId: 'HYD-01', cId: 'HYD-01' },
  ];
  const lockouts = [false, true];
  const sirens = [
    { ok: true, lead: 20 },
    { ok: false, lead: 20 },
    { ok: true, lead: 10 },
  ];
  const downstreams = [
    { occ: false, clr: true },
    { occ: true, clr: false },
  ];
  const flows = [
    { inflow: 800, req: 800 },
    { inflow: 1000, req: 1150 },
    { inflow: 1000, req: 1200 },
    { inflow: 1400, req: 1600 },
    { inflow: 1500, req: 1750 },
    { inflow: 1600, req: 1900 },
  ];

  // 4 * 4 * 3 * 2 * 3 * 2 * 6 = 3,456 discrete states
  for (const baseElev of elevations) {
    for (const gm of gaugeModes) {
      for (const sf of signoffs) {
        for (const gateMaintenanceLockout of lockouts) {
          for (const sr of sirens) {
            for (const ds of downstreams) {
              for (const fl of flows) {
                const tc = {
                  caseId: `dam-o-${checked}`,
                  gateId: 'GATE-N1',
                  inflowCms: fl.inflow,
                  inflowSensorAgeSeconds: 20,
                  requestedDischargeCms: fl.req,
                  gateMaintenanceLockout,
                  chiefHydrologistAuth: sf.h,
                  chiefHydrologistId: sf.hId,
                  controlRoomOperatorAuth: sf.c,
                  controlRoomOperatorId: sf.cId,
                  downstreamSirenConfirmed: sr.ok,
                  sirenLeadTimeMinutes: sr.lead,
                  downstreamZoneOccupied: ds.occ,
                  evacuationCleared: ds.clr,
                  gauges: [
                    { gaugeId: 'HW-A', elevationMeters: baseElev, ageSeconds: gm.age1, status: 'ONLINE' },
                    { gaugeId: 'HW-B', elevationMeters: Number((baseElev + gm.delta).toFixed(3)), ageSeconds: gm.age2, status: gm.stat2 },
                  ],
                };
                const expected = oracleVerdict(tc);
                const actual = evaluateFn(assembledPolicy, tc).verdict;
                if (actual !== expected) mismatches += 1;
                checked += 1;
              }
            }
          }
        }
      }
    }
  }

  assert.equal(mismatches, 0, `Oracle found ${mismatches} mismatch(es) across ${checked} states`);
  return { statesChecked: checked, mismatches };
}
