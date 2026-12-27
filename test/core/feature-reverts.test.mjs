import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { E, T, env } from './harness.mjs';
const require = createRequire(import.meta.url);
const R = require('../../src/core/features/reverts.js');

const T0 = 1767603600;
const id = (n) => n.toString(16).padStart(8, '0').repeat(5);
// Commits in a line, one hour apart: [subject, body]. Commit n has the hash id(n), from 1.
function line(...msgs) {
  const recs = [{ kind: 'meta', repo: 'r', capturedAt: T0 + 1e6, defaultBranch: 'main' }];
  msgs.forEach(([s, b], i) => {
    const t = T0 + i * 3600;
    recs.push({ kind: 'commit', h: id(i + 1), p: i ? [id(i)] : [], an: 'A', ae: 'a@x', at: t, cn: 'A', ce: 'a@x', ct: t, s, b: b || '' });
  });
  recs.push({ kind: 'head', hash: id(msgs.length), ref: 'refs/heads/main', detached: false, unborn: false });
  recs.push({ kind: 'ref', name: 'refs/heads/main', target: id(msgs.length), targetType: 'commit' });
  return E.buildModel(recs);
}
const by = (h) => 'This reverts commit ' + h + '.';
// Strikes as commit numbers, in order.
const hits = (m) => {
  const s = R.strikes(m), n = (hs) => hs.map((h) => parseInt(h.slice(0, 8), 16)).sort((a, b) => a - b);
  return { meteors: n(s.meteors), craters: n(s.craters) };
};

test("git's own revert message: a meteor at the revert, a crater at its target", () => {
  assert.deepEqual(hits(line(['a'], ['b'], ['c'], ['Revert "b"', by(id(2))])), { meteors: [4], craters: [2] });
  assert.deepEqual(hits(line(['a'], ['b'], ['Drop b', 'It broke things. ' + by(id(2).slice(0, 8))])), { meteors: [3], craters: [2] }, 'reworded subject, short hash');
});

test('a reverted merge hits the merge only, and a list hits every commit in it', () => {
  assert.deepEqual(hits(line(['a'], ['b'], ['m'], ['Revert "m"', 'This reverts commit ' + id(3) + ', reversing\nchanges made to ' + id(2) + '.'])), { meteors: [4], craters: [3] });
  assert.deepEqual(hits(line(['a'], ['b'], ['c'], ['d'], ['Undo', 'This reverts commits ' + id(1) + ', ' + id(2) + ' and ' + id(4) + '.'])), { meteors: [5], craters: [1, 2, 4] });
});

test('without a usable hash, the quoted subject finds the newest earlier commit', () => {
  assert.deepEqual(hits(line(['x'], ['x'], ['Revert "x"'], ['x'])), { meteors: [3], craters: [2] });
  assert.deepEqual(hits(line(['x (#12)'], ['y'], ['Revert "x (#12)" (#13)'])), { meteors: [3], craters: [1] });
  assert.deepEqual(hits(line(['x (#12)'], ['y'], ['Revert "x" (#13)'])), { meteors: [3], craters: [1] });
  assert.deepEqual(hits(line(['feat: x'], ['y'], ['revert: feat: x'])), { meteors: [3], craters: [1] });
  assert.deepEqual(hits(line(['x'], ['y'], ['Revert "x"', by('f'.repeat(40))])), { meteors: [3], craters: [1] }, 'the hash went away in a rebase');
  assert.deepEqual(hits(line(['y'], ['Revert "gone"', by('f'.repeat(40))])), { meteors: [2], craters: [] }, 'target not loaded');
});

test('ordinary commits that mention reverting are left alone', () => {
  assert.deepEqual(hits(line(['a'], ['Revert to the old colours'], ['Reverting is hard'], ['Add revert command'],
    ['Squashed feature', '* try it\n\n* Revert "try it"\n\n' + by('e'.repeat(40))], ['Self', by(id(6))])), { meteors: [], craters: [] });
});

test('reverting a revert restores the work, and reverting that takes it away again', () => {
  const msgs = [['a'], ['x'], ['Revert "x"', by(id(2))], ['Reapply "x"', by(id(3))]];
  assert.deepEqual(hits(line(...msgs)), { meteors: [4], craters: [3] });
  assert.deepEqual(hits(line(['a'], ['x'], ['Revert "x"'], ['Reapply "x"'])), { meteors: [4], craters: [3] }, 'by subject');
  assert.deepEqual(hits(line(...msgs, ['Revert "Reapply "x""', by(id(4))])), { meteors: [3, 5], craters: [2, 4] });
});

test('sprites are five wide, pure ASCII in the fallback, with colours in both palettes', () => {
  const { LIGHT, DARK } = require('../../dist/term/palette.js');
  for (const s of [R.METEOR, R.CRATER]) {
    assert.equal(s.w, 5);
    assert.ok(s.h <= 5);
    for (const fr of s.f) {
      for (const r of fr.a) assert.match(r, /^[\x20-\x7e]{5}$/);
      for (const k of fr.p.join('')) assert.ok(LIGHT['s' + k] && DARK['s' + k], 'colour ' + k);
    }
  }
});

test('both are drawn, even side by side when zoomed right out', () => {
  const m = line(['a'], ['b'], ['x'], ['Revert "x"', by(id(3))], ['c'], ['d']);
  const has = (txt, s, ascii) => { const f = ascii ? s.a : s.u; assert.ok(txt.includes(f[s.h - 1].trim()), f[s.h - 1] + '\n' + txt); };
  for (const unicode of [true, false]) {
    const snap = T.renderStatic(m, { unicode }).toText();
    has(snap, R.METEOR, !unicode); has(snap, R.CRATER, !unicode);
    const a = new T.App(m, env); // the figure stands on HEAD, away from both
    a.s.unicode = unicode;
    a.frame(65, 40);
    for (let i = 0; i < 12; i++) a.key('[');
    const txt = a.frame(65, 40).toText();
    assert.equal(a.L.nodes[3].x - a.L.nodes[2].x, 5);
    has(txt, R.METEOR, !unicode); has(txt, R.CRATER, !unicode);
  }
});

test('finding strikes stays cheap on 50,000 commits, a third of them reverts', () => {
  const msgs = [];
  for (let i = 1; i <= 50000; i++) msgs.push(i % 3 ? ['same subject'] : i % 2 ? ['Revert "same subject"'] : ['Revert "y"', by(id(i - 1).slice(0, 12))]);
  const m = line(...msgs);
  require('../../src/core/world.js').ranks(m); // the world view needs these anyway
  const t = performance.now();
  const s = R.strikes(m);
  const ms = performance.now() - t;
  assert.equal(s.meteors.length, 16666);
  assert.ok(ms < 1500, 'took ' + ms.toFixed(0) + ' ms');
  console.log('# reverts: 50000 commits in ' + ms.toFixed(0) + ' ms');
});
