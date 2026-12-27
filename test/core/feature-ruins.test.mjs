import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { E, T } from './harness.mjs';
const require = createRequire(import.meta.url);
const F = require('../../src/core/features.js');
const { DARK, LIGHT } = require('../../dist/term/palette.js');

// Loads the feature a second time to get its find() alone, so that these tests do
// not depend on what other features put at the same commits.
let find;
{
  const register = F.register, file = require.resolve('../../src/core/features/ruins.js');
  F.register = (f) => { find = f.find; };
  delete require.cache[file];
  require(file);
  F.register = register;
}

const NOW = 1800000000, DAY = 86400;
// main: a (2000 days ago) - b (1 day ago); more commits as [hash, parents, days ago]
// and more refs as { full name: hash }.
function model(commits, refs, meta = {}, head = {}) {
  const all = [['a', [], 2000], ['b', ['a'], 1], ...commits];
  return E.buildModel([
    { kind: 'meta', repo: 'r', capturedAt: NOW, defaultBranch: 'main', ...meta },
    { kind: 'head', hash: 'b', ref: 'refs/heads/main', ...head },
    ...Object.entries({ 'refs/heads/main': 'b', ...refs }).map(([name, target]) => ({ kind: 'ref', name, target })),
    ...all.map(([h, p, days]) => ({ kind: 'commit', h, p, ct: NOW - days * DAY, at: NOW - days * DAY, s: h })),
  ]);
}
// The ruins of a model as { commit: sprite }; like the hook, skips commits that are filtered out.
const ruins = (m, o = {}) => {
  const L = E.layout(m, { spacing: 8, pad: 8, ...o });
  return Object.fromEntries(find(m, L).filter((it) => L.idx.has(it.commit)).map((it) => [it.commit, it.sprite]));
};
const names = (m, o) => Object.keys(ruins(m, o)).sort();
const old = [['x', ['a'], 200]];
const ref = { 'refs/heads/old': 'x' };

test('an unmerged branch becomes a ruin after 90 days', () => {
  assert.deepEqual(names(model(old, ref)), ['x']);
  assert.deepEqual(names(model([['x', ['a'], 90]], ref)), ['x']);
  assert.deepEqual(names(model([['x', ['a'], 89]], ref)), []);
  assert.deepEqual(names(model(old, { 'refs/remotes/origin/old': 'x' })), ['x']);
});

test('ruins fall further after one year and after two, and stay small', () => {
  const at = (days) => ruins(model([['x', ['a'], days]], ref)).x;
  const stages = [at(364), at(365), at(730)];
  assert.equal(new Set(stages).size, 3);
  assert.equal(at(90), stages[0]);
  assert.equal(at(729), stages[1]);
  const mass = stages.map((s) => s.u.join('').replace(/ /g, '').length);
  assert.ok(mass[0] > mass[1] && mass[1] > mass[2], 'less is left standing');
  for (const s of stages) {
    assert.ok(s.w <= 9 && s.h <= 3);
    for (const r of s.a) assert.match(r, /^[\x20-\x7e]*$/);
    for (const k of s.p.join('')) assert.ok(DARK['s' + k] && LIGHT['s' + k], 'colour ' + k);
  }
});

test('merged and built-upon branches are not ruins', () => {
  assert.deepEqual(names(model([...old, ['m', ['b', 'x'], 0]], { ...ref, 'refs/heads/main': 'm' })), []);
  assert.deepEqual(names(model([...old, ['y', ['x'], 5]], { ...ref, 'refs/heads/next': 'y' })), []);
});

test('the default, main-path, checked-out and tagged branches are never ruins', () => {
  assert.deepEqual(names(model(old, ref, { defaultBranch: 'old' })), []);
  assert.deepEqual(names(model(old, { 'refs/remotes/origin/main': 'x' }, { defaultBranch: null })), []);
  assert.deepEqual(names(model(old, ref, {}, { hash: 'x', ref: 'refs/heads/old' })), []);
  assert.deepEqual(names(model(old, ref, {}, { hash: 'x', ref: null, detached: true })), []);
  assert.deepEqual(names(model(old, { ...ref, 'refs/tags/v1': 'x' })), []);
});

test('a stale remote copy is no ruin while its local branch lives', () => {
  const both = [...old, ['y', ['a'], 3]];
  assert.deepEqual(names(model(both, { 'refs/remotes/origin/w': 'x', 'refs/heads/w': 'y' })), []);
  assert.deepEqual(names(model(both, { 'refs/remotes/origin/w': 'x', 'refs/heads/other': 'y' })), ['x']);
});

test('a history with its own root is no ruin', () => {
  assert.deepEqual(names(model([['x', [], 200]], { 'refs/heads/gh-pages': 'x' })), []);
});

test('filters: hidden branches and tips have no ruin, and hiding a merge makes none', () => {
  assert.deepEqual(names(model(old, ref), { hidden: new Set(['refs/heads/old']) }), []);
  const two = model([['w', ['a'], 300], ['x', ['w'], 200]], ref);
  assert.deepEqual(names(two), ['x']);
  assert.deepEqual(names(two, { until: NOW - 250 * DAY }), []);
  const merged = model([...old, ['m', ['b', 'x'], 0]], { ...ref, 'refs/heads/main': 'm' });
  assert.deepEqual(names(merged, { until: NOW - DAY }), []);
  assert.deepEqual(names(model(old, ref, { filters: { until: '100d' } })), [], 'later merges are not loaded');
});

test('without a snapshot time nothing is judged', () => {
  assert.deepEqual(names(model(old, ref, { capturedAt: undefined })), []);
});

test('ruins are drawn in the world with either character set, not in the graph', () => {
  const m = model(old, ref);
  assert.match(T.renderStatic(m, {}).toText(), /██▛▀▀▜█▟▌/);
  assert.match(T.renderStatic(m, { unicode: false }).toText(), /##F""7#J\|/);
  assert.doesNotMatch(T.renderStatic(m, { view: 'graph' }).toText(), /██▛▀▀▜█▟▌/);
});

test('the figure stands in the gateway of a selected ruin', () => {
  const a = new T.App(model(old, ref), {});
  a.frame(130, 40);
  a.s.sel = 'x';
  const txt = a.frame(130, 40).toText();
  assert.match(txt, /██▛▀[^▀]▜█▟▌/, 'head under the arch');
  assert.match(txt, /▐█▌ [^ ]▐██▌/, 'feet in the gateway');
});

test('thousands of abandoned branches stay cheap', () => {
  const commits = [], refs = {};
  for (let i = 0; i < 5000; i++) { commits.push(['x' + i, ['a'], 100 + (i % 900)]); refs['refs/heads/b' + i] = 'x' + i; }
  const m = model(commits, refs);
  const L = E.layout(m, { spacing: 8, pad: 8 });
  const t = performance.now();
  assert.equal(find(m, L).length, 5000);
  assert.ok(performance.now() - t < 500);
});
