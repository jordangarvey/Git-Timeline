/* Reverted work: meteor strikes. Priority 40; the contract is in ../features.js.
 *
 * A meteor comes down at the commit that does the reverting, heading back in time,
 * and a smoking crater marks the commit it hit.
 *
 * A commit is a revert when
 *   - its message says "This reverts commit <hash>" (what git writes) and that
 *     commit is loaded, or
 *   - its subject is Revert "...", Reapply "..." or the conventional "revert: ...".
 * The commit it hit is the one named by hash, else (squashed and rebased reverts) the
 * newest earlier commit with the quoted subject. If neither is loaded, only the
 * meteor shows.
 *
 * Reverting a revert brings the work back: the first revert gets the crater instead
 * of its meteor, and the original commit is whole again.
 */
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  const WD = root.GTWorld || require('../world.js');

  // Five columns each, so a revert right after the commit it undoes shows both.
  const METEOR = WD.spr(['  ╱ ╱', ' ╱▒╱ ', '◖█◗  '], 'o', ['  y f', ' oyo ', 'lRR  '],
    { frames: [['  ╱ ╱', ' ╱░╱ ', '◖█◗  ']] });
  const CRATER = WD.spr(['  ░  ', ' ▒   ', '◢◣▄◢◣'], 'R', ['  f  ', ' f   ', '  l  '],
    { frames: [[' ░   ', '  ▒  ', '◢◣▄◢◣']], framePaint: [[' f   ', '  f  ', '  o  ']] });

  // One hash or a list: "a", "a, b", "a, b and c". A reverted merge goes on with
  // ", reversing changes made to <hash>", which is not part of the list.
  const BY_HASH = /\bthis reverts commits?\s+([0-9a-f]{7,64}\b(?:(?:,\s*and\s|,|\s+and\s)\s*[0-9a-f]{7,64}\b)*)/gi;
  const PR = / \(#\d+\)$/; // GitHub adds the pull request number when it squashes

  /** The subject a revert's own subject quotes, or null when it is not a revert. */
  function quoted(subject) {
    const s = subject.replace(PR, '');
    let mt;
    if ((mt = /^revert "(.+)"$/i.exec(s))) return mt[1];
    if ((mt = /^reapply "(.+)"$/i.exec(s))) return 'Revert "' + mt[1] + '"'; // git's name for a reverted revert
    if ((mt = /^revert(?:\([^)]*\))?!?: *(\S.*)$/i.exec(s))) return mt[1];
    return null;
  }

  const cache = new WeakMap(); // model -> { meteors, craters }

  /** Which commits revert (meteors) and which are reverted (craters), as hashes. */
  function strikes(m) {
    const hit = cache.get(m);
    if (hit) return hit;
    const rank = WD.ranks(m); // hash -> position, parents first; iterates in that order
    let short = null; // first 7 digits -> hashes, built only if a message shortens one
    const resolve = (h) => {
      if (m.commits.has(h)) return h;
      if (!short) {
        short = new Map();
        for (const k of m.commits.keys()) {
          const a = short.get(k.slice(0, 7));
          if (a) a.push(k); else short.set(k.slice(0, 7), [k]);
        }
      }
      const found = (short.get(h.slice(0, 7)) || []).filter((k) => k.startsWith(h));
      return found.length === 1 ? found[0] : null;
    };

    const reverts = []; // [hash, the hashes it reverts], oldest first
    const latest = new Map(); // subject -> newest commit so far that has it
    for (const [h, r] of rank) {
      const c = m.commits.get(h);
      const targets = new Set();
      if (/this reverts/i.test(c.body)) {
        for (const mt of c.body.matchAll(BY_HASH)) {
          for (const x of mt[1].toLowerCase().match(/[0-9a-f]{7,64}/g) || []) {
            const t = resolve(x);
            if (t && rank.get(t) < r) targets.add(t); // only ever backwards, so there are no cycles
          }
        }
      }
      const title = quoted(c.subject);
      if (title !== null && !targets.size) {
        const t = latest.get(title) || latest.get(title.replace(PR, ''));
        if (t) targets.add(t);
      }
      if (title !== null || targets.size) reverts.push([h, targets]);
      latest.set(c.subject, h);
      latest.set(c.subject.replace(PR, ''), h);
    }

    // Newest first: a revert that was itself reverted no longer hits anything.
    const meteors = [], craters = new Set();
    for (let i = reverts.length - 1; i >= 0; i--) {
      const [h, targets] = reverts[i];
      if (craters.has(h)) continue;
      meteors.push(h);
      for (const t of targets) craters.add(t);
    }
    const out = { meteors, craters: Array.from(craters) };
    cache.set(m, out);
    return out;
  }

  function find(m) {
    const { meteors, craters } = strikes(m);
    return meteors.map((commit) => ({ commit, sprite: METEOR, priority: 40 }))
      .concat(craters.map((commit) => ({ commit, sprite: CRATER, priority: 40 })));
  }

  F.register({ name: 'reverts', find });
  if (typeof module === 'object' && module.exports) module.exports = { strikes, find, METEOR, CRATER };
})(typeof globalThis !== 'undefined' ? globalThis : this);
