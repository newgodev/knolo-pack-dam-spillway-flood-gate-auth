// Offline test suite for knolo-pack-dam-spillway-flood-gate-auth.
// Covers Layer 1 verify/cite & separate receipts, Layer 2 synthetic cases,
// independent 3456-state specification oracle, receipt-vs-claim boundary,
// tamper fail-closed checks, and 44+ exotic/adversarial untrusted inputs with
// ZERO Object.prototype mutation and ZERO unhandled rejections.
// Apache-2.0.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ROOT_DIR, cliReceiptCite, cliReceiptVerify, verifyReceiptIntegrityLayer } from './src/knolo-harness.mjs';
import { RECEIPT_DISCLAIMER, REQUIRED_RULE_IDS, assemblePolicyFromChunks } from './src/rules.mjs';
import { combineIntegrityAndDecision, evaluateSpillwayCase } from './src/checker.mjs';
import { runExhaustiveOracle } from './src/oracle.mjs';

const pins = JSON.parse(await readFile(path.join(ROOT_DIR, 'proof', 'pins.json'), 'utf8'));
const packPath = path.join(ROOT_DIR, pins.pack);
const fullReceiptPath = path.join(ROOT_DIR, 'proof', 'full-policy.receipt.json');
const partialReceiptPath = path.join(ROOT_DIR, 'proof', 'partial-policy.receipt.json');

async function loadAssembledPolicy() {
  const integrity = await verifyReceiptIntegrityLayer({ bundlePath: fullReceiptPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
  assert.equal(integrity.ok, true);
  const assembled = assemblePolicyFromChunks(integrity.citedChunkTexts);
  assert.equal(assembled.complete, true);
  assert.deepEqual(assembled.retrievedRuleIds, REQUIRED_RULE_IDS);
  return { integrity, assembled };
}

test('Layer 1: committed full and partial receipts are separate and pass knolo receipt verify and cite with exact pin parity', async () => {
  const verFull = await cliReceiptVerify(fullReceiptPath, packPath);
  assert.equal(verFull.ok, true);
  assert.equal(verFull.json.ok, true);
  assert.equal(verFull.json.byteSha256, pins.sha256);
  assert.equal(verFull.json.stateRoot, pins.stateRoot);
  assert.equal(verFull.json.redactedCaller, true);

  const verPart = await cliReceiptVerify(partialReceiptPath, packPath);
  assert.equal(verPart.ok, true);
  assert.equal(verPart.json.ok, true);
  assert.notEqual(verFull.json.receiptId, verPart.json.receiptId);

  const cite = await cliReceiptCite(fullReceiptPath, packPath);
  assert.equal(cite.ok, true);
  assert.equal(cite.json.version, 'knolo-verified-answer-v1');
  assert.equal(cite.json.pack.byteSha256, pins.sha256);
  assert.equal(cite.json.pack.stateRoot, pins.stateRoot);
});

test('Layer 2: all 8 synthetic domain cases match expected verdicts', async () => {
  const { integrity, assembled } = await loadAssembledPolicy();
  const files = (await readdir(path.join(ROOT_DIR, 'cases'))).filter((f) => f.endsWith('.json')).sort();
  assert.equal(files.length, 8);
  for (const file of files) {
    const c = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', file), 'utf8'));
    const decision = evaluateSpillwayCase(assembled, c);
    assert.equal(decision.ok, true, `${file}: expected ok=true`);
    assert.equal(decision.disclaimer, RECEIPT_DISCLAIMER);
    assert.equal(combineIntegrityAndDecision(integrity, decision).finalVerdict, c.expectedVerdict, `${file}: verdict mismatch`);
  }
});

test('Independent specification oracle cross-check: 3456 discrete states achieve 0 mismatches', async () => {
  const { assembled } = await loadAssembledPolicy();
  const report = runExhaustiveOracle(assembled, evaluateSpillwayCase);
  assert.equal(report.statesChecked, 3456);
  assert.equal(report.mismatches, 0);
});

test('Receipt vs claim boundary: valid partial receipt (limit=2) yields ABSTAIN_INCOMPLETE_POLICY', async () => {
  const partialIntegrity = await verifyReceiptIntegrityLayer({ bundlePath: partialReceiptPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
  assert.equal(partialIntegrity.ok, true);
  const partialAssembled = assemblePolicyFromChunks(partialIntegrity.citedChunkTexts);
  assert.equal(partialAssembled.complete, false);
  const clean = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', 'approve-normal-spillway-release.json'), 'utf8'));
  assert.equal(combineIntegrityAndDecision(partialIntegrity, evaluateSpillwayCase(partialAssembled, clean)).finalVerdict, 'ABSTAIN_INCOMPLETE_POLICY');
});

test('Fail-closed tamper checks: tampered receipt digest, tampered .knolo pack, and wrong pin all fail closed', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'knolo-pack-tamper-'));
  try {
    const bundle = JSON.parse(await readFile(fullReceiptPath, 'utf8'));
    bundle.receipt.recordDigest = `sha256-${'5'.repeat(64)}`;
    const badPath = path.join(tmp, 'bad.receipt.json');
    await writeFile(badPath, `${JSON.stringify(bundle, null, 2)}\n`, 'utf8');
    const r1 = await verifyReceiptIntegrityLayer({ bundlePath: badPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
    assert.equal(r1.ok, false);
    assert.equal(combineIntegrityAndDecision(r1, { ok: true, verdict: 'APPROVE_SPILLWAY_GATE_RELEASE' }).finalVerdict, 'INTEGRITY_REJECTED');

    const badPack = Buffer.from(await readFile(packPath));
    badPack[badPack.length - 1] ^= 0x99;
    const badPackPath = path.join(tmp, 'bad.knolo');
    await writeFile(badPackPath, badPack);
    assert.equal((await cliReceiptVerify(fullReceiptPath, badPackPath)).ok, false);

    const wrongPin = await verifyReceiptIntegrityLayer({ bundlePath: fullReceiptPath, packPath, expectedSha256: 'e'.repeat(64), expectedStateRoot: pins.stateRoot });
    assert.equal(wrongPin.ok, false);
    assert.equal(combineIntegrityAndDecision(wrongPin, { ok: true, verdict: 'APPROVE_SPILLWAY_GATE_RELEASE' }).finalVerdict, 'INTEGRITY_REJECTED');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('Adversarial untrusted inputs: 44+ stripped exotics (incl. DOMException, EventTarget, Headers, Intl, rejected Promise), revoked Proxy, sparse 10M, 0 -> -0 mutLen, -0, NaN, __proto__', async () => {
  let unhandled = 0;
  const onUnhandled = () => { unhandled += 1; };
  process.on('unhandledRejection', onUnhandled);
  try {
    const { assembled } = await loadAssembledPolicy();
    const base = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', 'approve-normal-spillway-release.json'), 'utf8'));

    const rejected = Promise.reject(new Error('probe'));
    rejected.catch(() => {});
    const factories = [
      () => new Error('e'),
      () => new TypeError('t'),
      () => new DOMException('d'),
      () => new Date(),
      () => /abc/,
      () => new Map(),
      () => new Set(),
      () => new WeakMap(),
      () => new WeakSet(),
      () => new WeakRef({}),
      () => new FinalizationRegistry(() => {}),
      () => new ArrayBuffer(8),
      () => new Uint8Array(4),
      () => new DataView(new ArrayBuffer(8)),
      () => new Boolean(true),
      () => new Number(1),
      () => new String('s'),
      () => new URL('https://example.invalid'),
      () => new URLSearchParams('a=1'),
      () => new AbortController(),
      () => new AbortController().signal,
      () => new Blob(['x']),
      () => new Headers(),
      () => new FormData(),
      () => new Request('https://example.invalid'),
      () => new Response('ok'),
      () => new EventTarget(),
      () => new TextEncoder(),
      () => new TextDecoder(),
      () => new Event('x'),
      () => new ReadableStream(),
      () => new WritableStream(),
      () => new TransformStream(),
      () => [][Symbol.iterator](),
      () => ''[Symbol.iterator](),
      () => 'a'.matchAll(/a/g),
      () => (function* () {})(),
      () => new Intl.Collator('en-US'),
      () => new Intl.DateTimeFormat('en-US'),
      () => new Intl.DisplayNames(['en'], { type: 'region' }),
      () => new Intl.ListFormat('en-US'),
      () => new Intl.Locale('en-US'),
      () => new Intl.NumberFormat('en-US'),
      () => new Intl.PluralRules('en-US'),
      () => new Intl.RelativeTimeFormat('en-US'),
      () => new Intl.Segmenter('en-US'),
      () => {
        const mc = new MessageChannel();
        mc.port1.close();
        mc.port2.close();
        return mc.port1;
      },
    ];
    const unhandledStripped = Promise.reject(new Error('unhandled-probe'));
    const unhandledTagged = Object.defineProperty(Object.setPrototypeOf(Promise.reject(new Error('unhandled-tag')), null), Symbol.toStringTag, { value: 'Object' });
    const unhandledDirect = Promise.reject(new Error('unhandled-direct'));
    const exotics = [
      Object.assign(Object.setPrototypeOf(rejected, null), base),
      Object.assign(Object.setPrototypeOf(unhandledStripped, null), base),
      Object.assign(unhandledTagged, base),
      Object.assign(unhandledDirect, base),
    ];
    for (const make of factories) {
      exotics.push(Object.assign(Object.setPrototypeOf(make(), null), base));
      exotics.push(Object.assign(Object.setPrototypeOf(make(), Object.prototype), base));
    }
    const rev = Proxy.revocable({ ...base }, {});
    rev.revoke();
    exotics.push(rev.proxy);
    exotics.push(Object.defineProperty({ ...base }, Symbol.toStringTag, { value: 'Object' }));

    for (const ex of exotics) {
      assert.equal(evaluateSpillwayCase(assembled, ex).verdict, 'INVALID_INPUT_REJECTED');
    }

    const trap = { ...base };
    Object.defineProperty(trap, 'inflowCms', { enumerable: true, get() { throw new Error('boom'); } });
    assert.equal(evaluateSpillwayCase(assembled, trap).verdict, 'INVALID_INPUT_REJECTED');

    const throwingLen = new Proxy([], { get(t, p, r) { if (p === 'length') throw new Error('boom-len'); return Reflect.get(t, p, r); } });
    assert.equal(evaluateSpillwayCase(assembled, { ...base, gauges: throwingLen }).verdict, 'INVALID_INPUT_REJECTED');

    let lenReads = 0;
    const mutLen = new Proxy([], {
      get(t, p, r) {
        if (p === 'length') {
          lenReads += 1;
          return lenReads === 1 ? 0 : -0;
        }
        return Reflect.get(t, p, r);
      },
    });
    assert.equal(evaluateSpillwayCase(assembled, { ...base, gauges: mutLen }).verdict, 'INVALID_INPUT_REJECTED');

    const sparse = new Array(10_000_000);
    assert.equal(evaluateSpillwayCase(assembled, { ...base, gauges: sparse }).verdict, 'INVALID_INPUT_REJECTED');
    assert.equal(evaluateSpillwayCase(assembled, { ...base, gauges: new Array(1) }).verdict, 'INVALID_INPUT_REJECTED');

    assert.equal(evaluateSpillwayCase(assembled, { ...base, inflowCms: -0 }).verdict, 'INVALID_INPUT_REJECTED');
    assert.equal(evaluateSpillwayCase(assembled, { ...base, inflowCms: Number.NaN }).verdict, 'INVALID_INPUT_REJECTED');
    const negZeroItem = JSON.parse(JSON.stringify(base)); negZeroItem.gauges[0].elevationMeters = -0; assert.equal(evaluateSpillwayCase(assembled, negZeroItem).verdict, 'INVALID_INPUT_REJECTED');

    const polluted = JSON.parse('{"caseId":"p","__proto__":{"polluted":1}}');
    assert.equal(evaluateSpillwayCase(assembled, polluted).verdict, 'INVALID_INPUT_REJECTED');
    assert.equal(({}).polluted, undefined);

    await new Promise((r) => setTimeout(r, 15));
    assert.equal(unhandled, 0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});
