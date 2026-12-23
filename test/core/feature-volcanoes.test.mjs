import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { E, T, app } from './harness.mjs';
const require = createRequire(import.meta.url);
const F = require('../../src/core/features.js');
const { LIGHT, DARK } = require('../../dist/term/palette.js');

const N = 200;
const hash = (i) => i.toString(16).padStart(40, '0');
function model(n = N) {
  const recs = [{ kind: 'meta', repo: 'r', capturedAt: 1e9 }, { kind: 'head', hash: hash(n - 1), ref: 'refs/heads/main' }, { kind: 'ref', name: 'refs/heads/main', target: hash(n - 1) }];
  for (let i = 0; i < n; i++) recs.push({ kind: 'commit', h: hash(i), p: i ? [hash(i - 1)] : [], at: 1e8 + i * 3600, ct: 1e8 + i * 3600, s: 'c' + i });
  return E.buildModel(recs);
}
// Where volcanoes stand: { commit index: sprite height }.
function erupting(m) {
  const L = E.layout(m, { spacing: 20, pad: 20 });
  const at = new Map(L.nodes.map((n) => [n.x, parseInt(n.h, 16)]));
  const out = {};
  for (const p of F.place(m, L, { x0: 0, x1: L.width, yOf: () => 30, laneOn: () => true })) {
    if (p.sp.u.some((r) => r.includes('◢▀█▀◣'))) out[at.get(p.x + (p.sp.w >> 1))] = p.sp;
  }
  return out;
}
const sized = (over, base = 2, n = N) => {
  const m = model(n);
  m.sizes = new Map(m.list.map((c) => [c.hash, base]));
  for (const [i, v] of Object.entries(over)) m.sizes.set(hash(+i), v);
  return m;
};
const where = (m) => Object.keys(erupting(m)).map(Number);

test('commits far above the usual size erupt, the biggest ones higher', () => {
  const got = erupting(sized({ 20: 40, 60: 400, 100: 29 }));
  assert.deepEqual(Object.keys(got), ['20', '60']);
  assert.ok(got[60].h > got[20].h);
});

test('no sizes, or nothing that stands out, means no volcanoes', () => {
  assert.deepEqual(where(model()), []);
  const none = model(); none.sizes = new Map();
  assert.deepEqual(where(none), []);
  assert.deepEqual(where(sized({})), []);
  assert.deepEqual(where(sized({ 5: 25 })), [], 'below the minimum');
  assert.deepEqual(where(sized({ 5: 90 }, 10)), [], 'usual for this repository');
  assert.deepEqual(where(sized({ 5: 120 }, 10)), [5]);
});

test('volcanoes stay rare: one commit in fifty, or three in a short history', () => {
  const over = {};
  for (let i = 0; i < 20; i++) over[i * 5] = 100 + i;
  assert.deepEqual(where(sized(over)), [80, 85, 90, 95]);
  assert.deepEqual(where(sized({ 1: 60, 4: 90, 7: 80, 10: 70 }, 1, 12)), [4, 7, 10]);
});

test('sizes that arrive later show up in the next layout', () => {
  const m = model();
  assert.deepEqual(where(m), []);
  m.sizes = sized({ 7: 50 }).sizes;
  assert.deepEqual(where(m), [7]);
});

test('sprites are small, have ASCII rows, and use colours both palettes know', () => {
  for (const sp of Object.values(erupting(sized({ 20: 40, 60: 400 })))) {
    assert.ok(sp.w <= 9 && sp.h <= 5);
    for (const fr of [sp, ...sp.f]) {
      for (const k of ['u', 'a', 'p']) assert.ok(fr[k].length === sp.h && fr[k].every((r) => r.length === sp.w));
      assert.ok(fr.a.every((r) => /^[\x20-\x7e]*$/.test(r)));
      for (const pal of [LIGHT, DARK]) for (const c of new Set(fr.p.join(''))) assert.ok(pal['s' + c], 's' + c);
    }
    for (const c of new Set(sp.b.join('').replace(/ /g, ''))) for (const pal of [LIGHT, DARK]) assert.ok(pal['s' + c], 's' + c);
  }
});

test('drawn in the world view, in Unicode and ASCII, and never in the graph', () => {
  const a = app('main', { view: 'world' });
  a.m.sizes = new Map(a.m.list.map((c) => [c.hash, 1]));
  a.m.sizes.set(a.m.head.hash, 100);
  assert.match(T.renderStatic(a.m, {}).toText(), /◢▀█▀◣/);
  assert.match(T.renderStatic(a.m, { unicode: false }).toText(), /\/"#"\\/);
  assert.doesNotMatch(T.renderStatic(a.m, { view: 'graph' }).toText(), /◢▀█▀◣/);
});

// This feature alone: the bare model below holds only what it reads, and would not
// do for the other features that F.place runs.
function alone() {
  const path = require.resolve('../../src/core/features/volcanoes.js');
  let feature;
  globalThis.GTFeatures = { register: (f) => { feature = f; } };
  delete require.cache[path];
  try { require(path); } finally { delete globalThis.GTFeatures; }
  return feature;
}

test('finding volcanoes among 50,000 commits is quick', () => {
  const m = { sizes: new Map() };
  for (let i = 0; i < 50000; i++) m.sizes.set(hash(i), i % 997 ? 1 + (i % 7) : 500);
  const volcanoes = alone();
  const t = performance.now();
  const found = volcanoes.find(m);
  assert.ok(performance.now() - t < 500);
  assert.equal(found.length, 51);
});
