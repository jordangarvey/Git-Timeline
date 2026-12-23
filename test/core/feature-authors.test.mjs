import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { E, app, VIEWS } from './harness.mjs';
const require = createRequire(import.meta.url);
const F = require('../../src/core/features.js');

const HEADS = { true: '●○■□▼◊☼Ω', false: 'o8%$&^=Y' };
const FEET = { true: '▲Δ∩╩║█', false: 'AHnWIX' };
const commit = (h, an, ae) => ({ kind: 'commit', h, p: [], an, ae, at: 1, ct: 1, s: 'x' });
const one = (an, ae, unicode = true) => {
  const f = F.figure(E.buildModel([commit('a'.repeat(40), an, ae)]), 'a'.repeat(40), { unicode });
  return f.head + f.feet;
};
const newest = (m, key) => m.list.filter((c) => c.authorKey === key).sort((a, b) => b.committerTime - a.committerTime)[0].hash;

const figures = (m, unicode = true) => new Map(m.authors.map((a) => {
  const f = F.figure(m, newest(m, a.key), { unicode });
  return [a.email, f.head + f.feet];
}));
const people = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ ...commit(String(from + i).padStart(40, '0'), '', 'user' + (from + i) + '@example.com'), ct: from + i }));

test('the example authors get six different figures, in Unicode and in ASCII', () => {
  const m = app('main').m;
  assert.equal(m.authors.length, 6);
  for (const unicode of [true, false]) assert.equal(new Set(figures(m, unicode).values()).size, 6);
});

test('an author keeps the same figure on every run', () => {
  // Fixed values: changing the glyphs or the hash gives everyone a new figure.
  assert.equal(one('Sam Carter', 'sam@example.com'), '●∩');
  assert.equal(one('Sam Carter', 'sam@example.com', false), 'on');
  assert.deepEqual(figures(app('main').m), figures(app('main').m));
  const m = app('main').m, by = figures(m);
  for (const c of m.list) {
    const f = F.figure(m, c.hash, { unicode: true });
    assert.equal(f.head + f.feet, by.get(c.authorEmail), 'every commit of an author has the same figure');
  }
});

test('48 authors all differ, and later ones never change an earlier figure', () => {
  const all = people(60);
  const full = figures(E.buildModel(all.slice().reverse())); // the order commits load in does not matter
  assert.equal(new Set(all.slice(0, 48).map((c) => full.get(c.ae))).size, 48);
  assert.equal(full.size, 60, 'authors beyond the 48th still get one');
  for (const n of [1, 5, 20, 48]) for (const [email, fig] of figures(E.buildModel(all.slice(0, n)))) assert.equal(fig, full.get(email));
});

test('the email decides, and the name only when there is no email', () => {
  assert.equal(one('Sam', 'Sam@Example.com '), one('Sam Carter', 'sam@example.com'));
  assert.equal(one('Zoe\u0308', ''), one('Zoë', ''));
  const nameless = new Set(['Ann', 'Bo', 'Cy', 'Di', 'Ed'].map((n) => one(n, '')));
  assert.ok(nameless.size > 1);
  assert.equal(one('', '').length, 2);
});

test('first choices are spread evenly over every figure, and every glyph is one column', () => {
  for (const unicode of [true, false]) {
    const count = new Map();
    for (let i = 0; i < 4800; i++) { const f = one('', 'user' + i + '@example.com', unicode); count.set(f, (count.get(f) || 0) + 1); }
    assert.equal(count.size, 48);
    assert.ok(Math.min(...count.values()) > 50 && Math.max(...count.values()) < 160);
    for (const f of count.keys()) {
      assert.ok(HEADS[unicode].includes(f[0]) && FEET[unicode].includes(f[1]), f);
      assert.equal(E.width(f), 2);
      assert.doesNotMatch(f, /\p{Emoji_Presentation}|\p{Extended_Pictographic}/u);
      if (!unicode) assert.match(f, /^[!-~]{2}$/);
    }
  }
});

test('text from the repository never reaches the figure', () => {
  assert.match(one('\x1b[31m漢', '\x1b]0;x\x07漢'), new RegExp('^[' + HEADS.true + '][' + FEET.true + ']$'));
});

test('the figure is drawn, head over feet, for commits by each author', () => {
  for (const unicode of [true, false]) for (const view of VIEWS) {
    const { m } = app('main');
    for (const au of m.authors) {
      const a = app('main', { view, unicode, sel: newest(m, au.key) }); // the first frame centres on it
      const scr = a.frame(130, 40);
      const f = F.figure(a.m, a.s.sel, { unicode });
      const at = scr.ch.findIndex((ch, i) => ch === f.head && /\btv\b/.test(scr.st[i]) && scr.ch[i + 130] === f.feet && /\btv\b/.test(scr.st[i + 130]));
      assert.equal(at >= 0, view === 'world', au.name + ' ' + view);
    }
  }
});
