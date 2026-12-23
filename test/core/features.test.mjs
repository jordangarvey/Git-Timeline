import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { T, app } from './harness.mjs';
const require = createRequire(import.meta.url);
const F = require('../../src/core/features.js');
const WD = require('../../src/core/world.js');

const sprite = (ch) => WD.spr([ch.repeat(5), ch.repeat(5)], 'R');
// The figure stands on the selected commit, so select the one before HEAD to see
// HEAD's sprite whole.
const beside = (view = 'world') => { const a = app('main', { view }); a.frame(130, 40); a.key('ArrowLeft'); return a; };
const draw = (a) => a.frame(130, 40).toText();
// Registers a feature for one test.
const withFeature = (t, feature) => t.after(F.register(feature));

test('a feature sprite stands at its commit, with the scenery cleared around it', (t) => {
  const a = beside();
  const before = draw(a);
  withFeature(t, { name: 't', find: (m) => [{ commit: m.head.hash, sprite: sprite('Q') }] });
  const after = draw(a);
  assert.doesNotMatch(before, /Q{5}/);
  assert.match(after, /Q{5}/);
  assert.match(after, /◉/, 'history is still drawn');
});

test('the higher priority wins a clash, whatever the registration order', (t) => {
  const a = beside();
  withFeature(t, { name: 'low', find: (m) => [{ commit: m.head.hash, sprite: sprite('J'), priority: 1 }] });
  withFeature(t, { name: 'high', find: (m) => [{ commit: m.head.hash, sprite: sprite('Q'), priority: 2 }] });
  const txt = draw(a);
  assert.match(txt, /Q{5}/);
  assert.doesNotMatch(txt, /J{5}/);
});

test('branch items resolve to the branch, unknown commits and branches are skipped', (t) => {
  const a = beside();
  withFeature(t, { name: 'b', find: () => [{ branch: 'main', sprite: sprite('Q') }, { branch: 'nope', sprite: sprite('J') }, { commit: 'f'.repeat(40), sprite: sprite('J') }] });
  const txt = draw(a);
  assert.match(txt, /Q{5}/);
  assert.doesNotMatch(txt, /J{5}/);
});

test('features show in the static snapshot, and not in the graph view', (t) => {
  withFeature(t, { name: 's', find: (m) => [{ commit: m.head.hash, sprite: sprite('Q') }] });
  assert.match(T.renderStatic(app('main').m, {}).toText(), /Q{5}/);
  assert.doesNotMatch(draw(beside('graph')), /Q{5}/);
});

test('a feature can replace the figure at the selected commit', (t) => {
  const a = app('main');
  withFeature(t, { name: 'f', figure: () => ({ feet: 'Q', head: 'J' }) });
  const scr = a.frame(130, 40);
  const at = scr.ch.indexOf('Q');
  assert.ok(at >= 130, 'feet drawn');
  assert.equal(scr.ch[at - 130], 'J');
});
