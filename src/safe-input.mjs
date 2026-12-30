// Defensive fail-closed input inspection helpers (Node 20 & Node 22 safe).
// Guards all untrusted object/array/prototype operations inside try/catch,
// rejects -0, NaN, Infinity, revoked Proxies, throwing getters, throwing .length
// Proxies, sparse arrays, 0 -> -0 length mutation, prototype-pollution keys,
// and 44+ exotic built-ins (including stripped DOMException, EventTarget,
// Headers, FormData, Request, Response, Streams, all 9 Intl.*, iterators,
// WeakRef, FinalizationRegistry, and handled rejected Promises) with zero
// Object.prototype mutation and zero Error.isError dependency.
// Apache-2.0.
const ARRAY_IS_ARRAY = Array.isArray;
const OBJ_GET_PROTOTYPE_OF = Object.getPrototypeOf;
const OBJ_GET_OWN_PROPERTY_DESCRIPTOR = Object.getOwnPropertyDescriptor;
const OBJ_GET_OWN_PROPERTY_SYMBOLS = Object.getOwnPropertySymbols;
const OBJ_HAS_OWN = Object.prototype.hasOwnProperty;
const OBJ_TO_STRING = Object.prototype.toString;
const REFLECT_APPLY = Reflect.apply;
const REFLECT_OWN_KEYS = Reflect.ownKeys;
const PROMISE_THEN = Promise.prototype.then;
const NOOP = () => {};
const SENTINEL = {};

function suppressPromiseRejection(value) {
  try {
    const chained = REFLECT_APPLY(PROMISE_THEN, value, [NOOP, NOOP]);
    if (chained && typeof chained.catch === 'function') chained.catch(NOOP);
  } catch {
    // not a Promise
  }
}

export const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const MAX_SAFE_ARRAY_ITEMS = 10_000;

function getNodeUtilTypes() {
  try {
    const proc = globalThis.process;
    if (proc && typeof proc.getBuiltinModule === 'function') {
      return proc.getBuiltinModule('node:util')?.types;
    }
  } catch {
    // unavailable (Node 20 or restricted runtime)
  }
  return undefined;
}

function getGlobalCtor(name) {
  const v = globalThis[name];
  return typeof v === 'function' ? v : undefined;
}

function getProtoGetter(ctor, prop) {
  if (!ctor?.prototype) return undefined;
  const g = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(ctor.prototype, prop)?.get;
  return typeof g === 'function' ? g : undefined;
}

function getProtoMethod(ctor, prop) {
  if (!ctor?.prototype) return undefined;
  const fn = ctor.prototype[prop];
  return typeof fn === 'function' ? fn : undefined;
}

function collectProtoSymbolGetters(ctor) {
  if (!ctor?.prototype) return [];
  const out = [];
  for (const sym of OBJ_GET_OWN_PROPERTY_SYMBOLS(ctor.prototype)) {
    const g = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(ctor.prototype, sym)?.get;
    if (typeof g === 'function') out.push(g);
  }
  return out;
}

const HOST_BRAND_SYMBOLS = (() => {
  const syms = new Set();
  const makers = [
    () => new globalThis.EventTarget(),
    () => new globalThis.FormData(),
    () => new globalThis.Request('https://example.invalid'),
    () => new globalThis.Response(''),
    () => {
      const mc = new globalThis.MessageChannel();
      try {
        return mc.port1;
      } finally {
        mc.port1.close();
        mc.port2.close();
      }
    },
  ];
  for (const make of makers) {
    try {
      for (const s of OBJ_GET_OWN_PROPERTY_SYMBOLS(make())) syms.add(s);
    } catch {
      // unavailable in runtime
    }
  }
  return [...syms];
})();

function getIntlMethod(name, method) {
  return getProtoMethod(globalThis.Intl?.[name], method);
}

function getIntlGetter(name, prop) {
  return getProtoGetter(globalThis.Intl?.[name], prop);
}

const ALWAYS_BRAND_PROBES = (() => {
  const entries = [
    [getProtoMethod(getGlobalCtor('WeakRef'), 'deref'), []],
    [getProtoMethod(getGlobalCtor('FinalizationRegistry'), 'unregister'), [SENTINEL]],
    [getProtoGetter(getGlobalCtor('URL'), 'href'), []],
    [getProtoMethod(getGlobalCtor('URLSearchParams'), 'has'), ['x']],
    [getProtoGetter(getGlobalCtor('AbortSignal'), 'aborted'), []],
    [getProtoGetter(getGlobalCtor('AbortController'), 'signal'), []],
    [getProtoGetter(getGlobalCtor('Blob'), 'size'), []],
    [getProtoMethod(getGlobalCtor('Headers'), 'has'), ['x']],
    [getProtoMethod(getGlobalCtor('FormData'), 'has'), ['x']],
    [getProtoGetter(getGlobalCtor('Request'), 'url'), []],
    [getProtoGetter(getGlobalCtor('Response'), 'status'), []],
    [getProtoGetter(getGlobalCtor('TextEncoder'), 'encoding'), []],
    [getProtoGetter(getGlobalCtor('TextDecoder'), 'encoding'), []],
    [getProtoGetter(getGlobalCtor('DOMException'), 'name'), []],
    [getProtoGetter(getGlobalCtor('ReadableStream'), 'locked'), []],
    [getProtoGetter(getGlobalCtor('WritableStream'), 'locked'), []],
    [getProtoGetter(getGlobalCtor('TransformStream'), 'readable'), []],
    [getProtoGetter(getGlobalCtor('Event'), 'type'), []],
    [getProtoGetter(getGlobalCtor('MessageChannel'), 'port1'), []],
    [getProtoGetter(getGlobalCtor('BroadcastChannel'), 'name'), []],
    [getIntlMethod('Collator', 'resolvedOptions'), []],
    [getIntlMethod('DateTimeFormat', 'resolvedOptions'), []],
    [getIntlMethod('DisplayNames', 'resolvedOptions'), []],
    [getIntlMethod('DurationFormat', 'resolvedOptions'), []],
    [getIntlMethod('ListFormat', 'resolvedOptions'), []],
    [getIntlGetter('Locale', 'baseName'), []],
    [getIntlMethod('NumberFormat', 'resolvedOptions'), []],
    [getIntlMethod('PluralRules', 'resolvedOptions'), []],
    [getIntlMethod('RelativeTimeFormat', 'resolvedOptions'), []],
    [getIntlMethod('Segmenter', 'resolvedOptions'), []],
    [OBJ_GET_PROTOTYPE_OF([][Symbol.iterator]())?.next, []],
    [OBJ_GET_PROTOTYPE_OF(''[Symbol.iterator]())?.next, []],
    [OBJ_GET_PROTOTYPE_OF(''.matchAll(/a/g))?.next, []],
  ];
  for (const getter of collectProtoSymbolGetters(getGlobalCtor('Headers'))) {
    entries.push([getter, []]);
  }
  return entries.filter((item) => typeof item[0] === 'function');
})();

const FALLBACK_CORE_PROBES = (() => {
  const entries = [
    [getProtoMethod(Date, 'valueOf'), []],
    [getProtoGetter(RegExp, 'source'), []],
    [getProtoGetter(Map, 'size'), []],
    [getProtoGetter(Set, 'size'), []],
    [getProtoMethod(WeakMap, 'has'), [SENTINEL]],
    [getProtoMethod(WeakSet, 'has'), [SENTINEL]],
    [getProtoMethod(Promise, 'then'), [NOOP, NOOP]],
    [getProtoGetter(ArrayBuffer, 'byteLength'), []],
    [getProtoGetter(getGlobalCtor('SharedArrayBuffer'), 'byteLength'), []],
    [getProtoGetter(DataView, 'byteLength'), []],
    [getProtoMethod(Boolean, 'valueOf'), []],
    [getProtoMethod(Number, 'valueOf'), []],
    [getProtoMethod(String, 'valueOf'), []],
    [getProtoMethod(Symbol, 'valueOf'), []],
    [getProtoMethod(getGlobalCtor('BigInt'), 'valueOf'), []],
    [OBJ_GET_PROTOTYPE_OF(new Map()[Symbol.iterator]())?.next, []],
    [OBJ_GET_PROTOTYPE_OF(new Set()[Symbol.iterator]())?.next, []],
    [OBJ_GET_PROTOTYPE_OF((function* () {})())?.next, []],
  ];
  return entries.filter((item) => typeof item[0] === 'function');
})();

const TYPED_ARRAY_TAG_BRAND = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(
  OBJ_GET_PROTOTYPE_OF(Uint8Array.prototype),
  Symbol.toStringTag
)?.get;

function withSuppressedStackTrace(fn) {
  const desc = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(Error, 'stackTraceLimit');
  if (!desc || desc.writable !== true || typeof desc.value !== 'number') {
    return fn();
  }
  const prev = desc.value;
  try {
    Error.stackTraceLimit = 0;
    return fn();
  } finally {
    try {
      Error.stackTraceLimit = prev;
    } catch {
      // ignore
    }
  }
}

export function safeIsArray(value) {
  try {
    return ARRAY_IS_ARRAY(value);
  } catch {
    return false;
  }
}

export function safeGetProto(value) {
  try {
    return { ok: true, proto: OBJ_GET_PROTOTYPE_OF(value) };
  } catch {
    return { ok: false, proto: null };
  }
}

export function safeOwnKeys(value) {
  try {
    return { ok: true, keys: REFLECT_OWN_KEYS(value) };
  } catch {
    return { ok: false, keys: [] };
  }
}

export function safeGet(obj, key) {
  let desc;
  try {
    desc = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(obj, key);
  } catch {
    return { ok: false, missing: false, value: undefined };
  }
  if (!desc) {
    return { ok: false, missing: true, value: undefined };
  }
  try {
    const value =
      'get' in desc
        ? typeof desc.get === 'function'
          ? REFLECT_APPLY(desc.get, obj, [])
          : undefined
        : desc.value;
    return { ok: true, missing: false, value };
  } catch {
    return { ok: false, missing: false, value: undefined };
  }
}

export function safeArrayLength(arr, maxLen = MAX_SAFE_ARRAY_ITEMS) {
  if (!safeIsArray(arr)) return { ok: false, length: 0, reason: 'not-an-array' };
  let len;
  try {
    len = arr.length;
  } catch {
    return { ok: false, length: 0, reason: 'array-length-threw' };
  }
  const num = safeFiniteNumber(len);
  if (!num.ok || !Number.isInteger(num.value) || num.value < 0 || num.value > maxLen) {
    return { ok: false, length: 0, reason: 'invalid-or-unbounded-array-length' };
  }
  return { ok: true, length: num.value };
}

export function safeArrayLengthUnchanged(arr, expectedLen) {
  let current;
  try {
    current = arr.length;
  } catch {
    return false;
  }
  return Object.is(current, expectedLen);
}

export function safeArrayItem(arr, index) {
  let desc;
  try {
    desc = OBJ_GET_OWN_PROPERTY_DESCRIPTOR(arr, String(index));
  } catch {
    return { ok: false, value: undefined };
  }
  if (!desc) return { ok: false, value: undefined };
  try {
    const value =
      'get' in desc
        ? typeof desc.get === 'function'
          ? REFLECT_APPLY(desc.get, arr, [])
          : undefined
        : desc.value;
    return { ok: true, value };
  } catch {
    return { ok: false, value: undefined };
  }
}

function hasBuiltinBrand(value) {
  try {
    if (REFLECT_APPLY(OBJ_HAS_OWN, value, [Symbol.toStringTag])) {
      suppressPromiseRejection(value);
      return true;
    }
    if (REFLECT_APPLY(OBJ_TO_STRING, value, []) !== '[object Object]') {
      suppressPromiseRejection(value);
      return true;
    }
  } catch {
    return true;
  }
  try {
    for (let i = 0; i < HOST_BRAND_SYMBOLS.length; i += 1) {
      if (REFLECT_APPLY(OBJ_HAS_OWN, value, [HOST_BRAND_SYMBOLS[i]])) return true;
    }
  } catch {
    return true;
  }
  const utilTypes = getNodeUtilTypes();
  if (utilTypes !== undefined) {
    try {
      if (utilTypes.isPromise?.(value)) {
        suppressPromiseRejection(value);
        return true;
      }
      if (
        utilTypes.isNativeError?.(value) ||
        utilTypes.isDate?.(value) ||
        utilTypes.isRegExp?.(value) ||
        utilTypes.isMap?.(value) ||
        utilTypes.isSet?.(value) ||
        utilTypes.isWeakMap?.(value) ||
        utilTypes.isWeakSet?.(value) ||
        utilTypes.isAnyArrayBuffer?.(value) ||
        utilTypes.isArrayBufferView?.(value) ||
        utilTypes.isBoxedPrimitive?.(value) ||
        utilTypes.isArgumentsObject?.(value) ||
        utilTypes.isGeneratorObject?.(value) ||
        utilTypes.isAsyncFunction?.(value) ||
        utilTypes.isMapIterator?.(value) ||
        utilTypes.isSetIterator?.(value) ||
        utilTypes.isModuleNamespaceObject?.(value) ||
        utilTypes.isExternal?.(value) ||
        (OBJ_GET_OWN_PROPERTY_SYMBOLS(value).length > 0 &&
          (utilTypes.isCryptoKey?.(value) || utilTypes.isKeyObject?.(value)))
      ) {
        return true;
      }
    } catch {
      return true;
    }
  } else {
    try {
      if (value instanceof Error || ArrayBuffer.isView(value)) return true;
    } catch {
      return true;
    }
    if (TYPED_ARRAY_TAG_BRAND) {
      try {
        if (REFLECT_APPLY(TYPED_ARRAY_TAG_BRAND, value, []) !== undefined) return true;
      } catch {
        // not a TypedArray
      }
    }
  }

  return withSuppressedStackTrace(() => {
    if (utilTypes === undefined) {
      for (let i = 0; i < FALLBACK_CORE_PROBES.length; i += 1) {
        const [fn, args] = FALLBACK_CORE_PROBES[i];
        try {
          REFLECT_APPLY(fn, value, args);
          return true;
        } catch {
          // not this built-in
        }
      }
    }
    for (let i = 0; i < ALWAYS_BRAND_PROBES.length; i += 1) {
      const [fn, args] = ALWAYS_BRAND_PROBES[i];
      try {
        REFLECT_APPLY(fn, value, args);
        return true;
      } catch {
        // not this built-in
      }
    }
    return false;
  });
}

export function isPlainObjectSafe(value) {
  if (value === null || typeof value !== 'object') return false;
  if (safeIsArray(value)) return false;
  const protoRes = safeGetProto(value);
  if (!protoRes.ok) return false;
  if (protoRes.proto !== Object.prototype && protoRes.proto !== null) {
    suppressPromiseRejection(value);
    return false;
  }
  if (hasBuiltinBrand(value)) return false;
  const own = safeOwnKeys(value);
  if (!own.ok) return false;
  for (const k of own.keys) {
    if (typeof k === 'string' && FORBIDDEN_KEYS.has(k)) return false;
  }
  return true;
}

export function safeFiniteNumber(value) {
  try {
    if (typeof value !== 'number') return { ok: false, reason: 'not-a-number' };
    if (Object.is(value, -0)) return { ok: false, reason: 'negative-zero-rejected' };
    if (!Number.isFinite(value)) return { ok: false, reason: 'non-finite-number' };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'number-read-error' };
  }
}

export function safeNonNegInt(value) {
  const num = safeFiniteNumber(value);
  if (!num.ok) return num;
  if (!Number.isInteger(num.value) || num.value < 0) {
    return { ok: false, reason: 'not-non-negative-integer' };
  }
  return num;
}

export function safeNonEmptyString(value) {
  try {
    if (typeof value !== 'string') return { ok: false, reason: 'not-a-string' };
    const trimmed = value.trim();
    if (trimmed.length === 0) return { ok: false, reason: 'empty-string' };
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, reason: 'string-read-error' };
  }
}

export function safeString(value) {
  try {
    if (typeof value !== 'string') return { ok: false, reason: 'not-a-string' };
    return { ok: true, value: value.trim() };
  } catch {
    return { ok: false, reason: 'string-read-error' };
  }
}

export function safeBoolean(value) {
  try {
    if (typeof value !== 'boolean') return { ok: false, reason: 'not-a-boolean' };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'boolean-read-error' };
  }
}
