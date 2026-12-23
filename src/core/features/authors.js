/* git-timeline · a figure of their own for each author
 *
 * Eight heads on six bodies make 48 figures. A hash of the author's email picks one.
 * If somebody already has it, the newcomer takes the next free one: authors choose in
 * the order of their first loaded commit, so later commits and later people never
 * change the figure of anyone who was there before, and neither do filters. Only from
 * the 49th author on are figures shared. Loading a different stretch of history (-n,
 * --since, or fetching older commits) can move authors whose choices clash.
 *
 * Figures differ in shape only: they all keep the accent colour that marks the
 * selection, since other colours already mean branches. The glyphs are one column
 * wide and never emoji. None is a commit, merge, HEAD or tag mark, except the round
 * head the figure has always had. The Unicode and ASCII sets match by position but are
 * not lookalikes. Changing the number of glyphs gives almost everyone a new figure.
 */
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  const UNICODE = { heads: Array.from('●○■□▼◊ΘΩ'), feet: Array.from('▲Δ∩╩║█') };
  const ASCII = { heads: Array.from('o8%$&^=Y'), feet: Array.from('AHnWIX') };
  const COUNT = UNICODE.heads.length * UNICODE.feet.length;
  const STEP = 11; // shares no factor with COUNT, so it visits every figure; changes head and body
  const cache = new WeakMap(); // model -> identity -> figure number

  // One person may commit under several spellings of their name, so the email decides.
  function identity(c) {
    const email = c.authorEmail.trim().toLowerCase();
    return email || c.authorName.normalize('NFC').trim().toLowerCase();
  }

  // FNV-1a, then a final mix so that similar addresses still land far apart.
  function hash(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // Everyone's figure as a number, worked out once per loaded history.
  function assign(m) {
    const first = new Map(); // identity -> time of the first commit
    for (const c of m.list) {
      const id = identity(c), t = first.get(id);
      if (t === undefined || c.committerTime < t) first.set(id, c.committerTime);
    }
    const order = Array.from(first).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
    const slots = new Map(), taken = new Set();
    for (const [id] of order) {
      let n = hash(id) % COUNT;
      while (taken.size < COUNT && taken.has(n)) n = (n + STEP) % COUNT;
      taken.add(n);
      slots.set(id, n);
    }
    return slots;
  }

  function figure(m, commit, o) {
    const c = m.commits.get(commit);
    if (!c) return null;
    let slots = cache.get(m);
    if (!slots) cache.set(m, (slots = assign(m)));
    const set = o.unicode ? UNICODE : ASCII, n = slots.get(identity(c));
    return { feet: set.feet[Math.floor(n / set.heads.length)], head: set.heads[n % set.heads.length] };
  }

  F.register({ name: 'authors', figure });
})(typeof globalThis !== 'undefined' ? globalThis : this);
