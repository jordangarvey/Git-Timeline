import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { E, T, history } from './harness.mjs';
const require = createRequire(import.meta.url);
const tags = require('../../src/core/features/tags.js');
const WD = require('../../src/core/world.js');
const { LIGHT, DARK } = await import('../../dist/term/palette.js');

const DAY = 86400, NOW = 1795222017;
// A straight line of commits, a day apart; tagged: { index: [ref fields, ...] }.
function repo(n, tagged, age = 0) {
  const recs = [
    { kind: 'meta', schema: 1, repo: 'r', capturedAt: NOW, defaultBranch: 'main' },
    { kind: 'head', hash: hash(n - 1), ref: 'refs/heads/main', detached: false, unborn: false },
    { kind: 'ref', name: 'refs/heads/main', target: hash(n - 1), targetType: 'commit', annotated: false },
  ];
  for (const [i, list] of Object.entries(tagged)) for (const r of list) recs.push({ kind: 'ref', target: hash(+i), targetType: 'commit', annotated: false, ...r, name: 'refs/tags/' + r.name });
  const base = history('main').find((r) => r.kind === 'commit');
  for (let i = n - 1; i >= 0; i--) {
    const t = NOW - age - (n - i) * DAY;
    recs.push({ ...base, h: hash(i), p: i ? [hash(i - 1)] : [], at: t, ct: t });
  }
  return E.buildModel(recs);
}
const hash = (i) => i.toString(16).padStart(40, '0');
const layout = (m, o = {}) => E.layout(m, { sec: 3600, spacing: 14, pad: 14, now: NOW, ...o });
const items = (m, o) => tags.find(m, layout(m, o));

test('the kind of release decides the monument', () => {
  const cases = {
    major: ['v1.0.0', '2.0', 'v3', 'pkg@4.0.0', 'action/v2', 'release-10.0.0', 'v1.0.0+build.5', 'v2.0.0-lts'],
    minor: ['v0.1.0', 'v1.4.0', '1.4', 'go1.21', 'REL_15_2'],
    patch: ['v1.4.2', 'v0.0.1', '1.0.1', '1.2.3.4', '1.0.3-alpine'],
    pre: ['v2.0.0-rc.1', '1.0b2', '1.0.0a1', 'v1.0.0-alpha', 'v3-beta', '1.2.0-SNAPSHOT', 'v1.0.0-canary-7f3'],
    other: ['demo-day', '2024-01-15', 'python3-support', 'latest', '名前'],
  };
  for (const [kind, names] of Object.entries(cases)) for (const n of names) assert.equal(tags.monument([n]), kind, n);
});

test('the grandest tag on a commit counts, but tags that follow a patch do not', () => {
  assert.equal(tags.monument(['demo', 'v1.0.1', 'v2.0.0']), 'major');
  assert.equal(tags.monument(['v2.0.0-rc.3', 'v2.0.0']), 'major');
  assert.equal(tags.monument(['v1', 'v1.4', 'v1.4.2']), 'patch');
  assert.equal(tags.monument(['v1', 'v1.4.0']), 'minor');
  assert.equal(tags.monument(['v2', 'v2.0', 'v2.0.0']), 'major');
});

test('long tag names are read quickly', () => {
  const t = performance.now();
  for (const s of ['1'.repeat(4000), '1.'.repeat(2000), 'v'.repeat(4000), 'a1'.repeat(2000), '1.0' + '-a_'.repeat(1300)]) tags.monument([s]);
  assert.ok(performance.now() - t < 500);
});

test('monuments are small, rectangular, ASCII-safe and in both palettes', () => {
  for (const [kind, pair] of Object.entries(tags.MONUMENTS)) {
    assert.notDeepEqual(pair[0].u, pair[1].u, kind + ': age shows without colour');
    for (const sp of pair) {
      assert.ok(sp.w <= 9 && sp.h <= 4, kind);
      sp.a.forEach((row, i) => { assert.match(row, /^[\x20-\x7e]*$/); assert.equal(row.length, sp.w); assert.equal(sp.p[i].length, sp.w); });
      for (const c of new Set(sp.p.join(''))) for (const pal of [LIGHT, DARK]) assert.ok(pal['s' + c], kind + ': s' + c);
    }
  }
});

test('one monument per tagged commit; a year on it is weathered', () => {
  const m = repo(10, { 2: [{ name: 'v1.0.0' }, { name: 'party' }], 5: [{ name: 'v1.0.1' }] });
  const got = items(m);
  assert.deepEqual(got.map((i) => i.commit).sort(), [hash(2), hash(5)]);
  assert.equal(got.find((i) => i.commit === hash(2)).sprite, tags.MONUMENTS.major[0]);
  assert.equal(got.find((i) => i.commit === hash(5)).sprite, tags.MONUMENTS.patch[0]);
  const old = repo(10, { 2: [{ name: 'v1.0.0' }], 5: [{ name: 'v1.0.1', annotated: true, taggerTime: NOW - DAY }] }, 400 * DAY);
  const o = items(old);
  assert.equal(o.find((i) => i.commit === hash(2)).sprite, tags.MONUMENTS.major[1], 'lightweight: the commit date');
  assert.equal(o.find((i) => i.commit === hash(5)).sprite, tags.MONUMENTS.patch[0], 'annotated: the tagging date');
});

test('hidden tags and filtered commits get no monument', () => {
  const m = repo(10, { 2: [{ name: 'v1.0.0' }], 8: [{ name: 'v1.1.0' }] });
  assert.deepEqual(items(m, { since: NOW - 5 * DAY }).map((i) => i.commit), [hash(8)]);
  assert.deepEqual(items(m, { hidden: new Set(['refs/tags/v1.1.0']) }).map((i) => i.commit), [hash(2)]);
});

test('drawn above the flag label, in Unicode and ASCII; the figure stands in the arch', () => {
  const m = repo(6, { 3: [{ name: 'v1.0.0' }] });
  for (const unicode of [true, false]) {
    const a = new T.App(m, { now: () => NOW * 1000, files: () => ({ status: 'ready', files: [] }), patch: () => ({ status: 'error' }) });
    a.s.unicode = unicode;
    a.frame(130, 40);
    for (const at of [5, 3]) { // the figure's head covers one cell of the arch
      a.s.sel = hash(at);
      const lines = a.frame(130, 40).toText().split('\n');
      const y = lines.findIndex((l) => l.includes((unicode ? '⚑' : '#') + 'v1.0.0'));
      assert.ok(y > 5, 'flag label drawn');
      const x = lines[y].indexOf((unicode ? '⚑' : '#') + 'v1.0.0') - 3;
      const sp = tags.MONUMENTS.major[0], rows = unicode ? sp.u : sp.a;
      rows.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch !== ' ' && !(at === 3 && r === 2 && c === 3)) assert.equal(lines[y - 4 + r][x + c], ch, 'row ' + r + ' col ' + c + ' sel ' + at);
      }));
    }
  }
});

test('between two monuments that touch, the grander one stands', () => {
  const m = repo(10, { 4: [{ name: 'v1.9.9' }], 5: [{ name: 'v2.0.0' }] });
  const [a, b] = [hash(4), hash(5)].map((h) => items(m).find((i) => i.commit === h));
  assert.ok(b.priority > a.priority && b.priority < 31 && a.priority >= 30);
});

test('thousands of tags in 50,000 commits stay cheap', () => {
  const tagged = {};
  for (let i = 0; i < 50000; i += 10) tagged[i] = [{ name: 'v1.' + i + '.0' }];
  const m = repo(50000, tagged), L = layout(m);
  const t = performance.now();
  assert.equal(tags.find(m, L).length, 5000);
  assert.ok(performance.now() - t < 1000);
});
