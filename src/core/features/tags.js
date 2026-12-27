/* Tags: monuments. The contract is in ../features.js.
 *
 * What stands at a tagged commit depends on the kind of release, read from the tag's
 * name; when a commit has several tags, the grandest counts:
 *   major     v2.0.0, v1.0, v3          a triumphal arch
 *   minor     v1.4.0, 0.2               a column with a statue
 *   patch     v1.4.2                    a milestone
 *   pre       v2.0.0-rc.1, 1.0b2        a stone still in its scaffolding
 *   other     demo-day, 2024-01-15      a cairn
 * A tag more than a year old, at the time of the snapshot, is chipped and mossy.
 * The name itself is never drawn here: the flag label already shows it.
 */
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  const WD = root.GTWorld || require('../world.js');
  const YEAR = 365 * 86400;

  // Each kind: [fresh, weathered]. The arch leaves room for the figure to stand in it.
  // Four rows at most: trails can be three rows apart, and a trail drawn over the top
  // row would hide the part that tells the kinds apart.
  const MONUMENTS = {
    major: [
      WD.spr([' ▗▟█▙▖ ', '▟█████▙', '██▛▀▜██', '██   ██'], 'w', [' yyyyy ']),
      WD.spr([' ▗▟▙   ', '▟████▙▖', '█▓▛▀▜██', '██   ▓█'], 'w', [' ddd   ', '     gg', ' g', 'gg   gg']),
    ],
    minor: [
      WD.spr([' ♟ ', '▀█▀', '▐█▌', '▟█▙'], 'w', [' y ']),
      WD.spr([' ▖ ', '▀█▘', '▐▓▌', '▟█▙'], 'w', [' d ', '', 'g  ', 'ggg']),
    ],
    pre: [
      WD.spr(['┏━━━┓', '┃▗▄▖┃', '╋▐█▌╋', '┃▟█▙┃'], 'b', ['', ' www ', ' www ', ' www ']),
      WD.spr(['┏━   ', '┃▗▄▖ ', '╋▐█▌╋', '┃▟█▙┃'], 'b', ['', ' www ', ' www ', ' ggg ']),
    ],
    patch: [
      WD.spr(['▗▄▖', '███'], 'r'),
      WD.spr(['▗▄ ', '█▓█'], 'r', ['', 'g g']),
    ],
    other: [
      WD.spr(['  ▪  ', ' ▗█▖ ', '▟█▓█▙'], 'r'),
      WD.spr([' ▗▄▖ ', '▟█▓█▙'], 'r', ['', 'gg  g']),
    ],
  };
  // Grandest first. In a clash between two monuments the grander one stands, but the
  // steps stay under 1 so the order between features does not change.
  const RANK = ['major', 'minor', 'pre', 'patch', 'other'];
  const PRIORITY = 30;

  const DOTTED = /(?:^|[^0-9.])(\d+(?:[._]\d+)+)(.*)$/; // 1.2.3, go1.21, pkg@1.0.0, REL_15_2
  const SINGLE = /(?:^|[^a-z0-9])v(\d+)(?![0-9])(.*)$/i; // v2, action/v3
  const PRE = /(?:^|[^a-z])(?:alpha|beta|preview|pre|rc|cr|dev|snapshot|canary|nightly|next|milestone|insiders|a|b|m)(?![a-z])/i;

  /** The version in a tag name: { nums, pre }, or null when it has none. */
  function version(name) {
    const hit = DOTTED.exec(name) || SINGLE.exec(name);
    return hit && { nums: hit[1].split(/[._]/).map(Number), pre: PRE.test(hit[2]) };
  }

  function kindOf(v) {
    if (!v) return 'other';
    if (v.pre) return 'pre';
    const [major, minor = 0, ...rest] = v.nums;
    if (rest.some((n) => n > 0)) return 'patch';
    return major > 0 && minor === 0 ? 'major' : 'minor';
  }

  /** The kind of monument for the names of all the tags on one commit. */
  function monument(names) {
    const vs = names.map(version);
    // v1 and v1.4 that move along with v1.4.2 say nothing new: that is a patch.
    const covered = new Set();
    for (const v of vs) if (v) for (let k = 1; k < Math.min(v.nums.length, 5); k++) covered.add(v.nums.slice(0, k).join('.'));
    const kinds = new Set(vs.filter((v) => !v || v.pre || !covered.has(v.nums.join('.'))).map(kindOf));
    return RANK.find((k) => kinds.has(k));
  }

  function find(m, L) {
    const byCommit = new Map();
    for (const r of m.refs) {
      if (r.kind !== 'tag' || !L.refSet.has(r) || !L.idx.has(r.target)) continue;
      const list = byCommit.get(r.target);
      if (list) list.push(r); else byCommit.set(r.target, [r]);
    }
    const now = m.meta && m.meta.capturedAt;
    const out = [];
    for (const [commit, refs] of byCommit) {
      const kind = monument(refs.map((r) => r.short));
      // the first tagging counts; a lightweight tag has no date of its own
      let t = Infinity;
      for (const r of refs) t = Math.min(t, r.taggerTime || m.commits.get(commit).committerTime);
      const old = now - t > YEAR ? 1 : 0;
      out.push({ commit, sprite: MONUMENTS[kind][old], priority: PRIORITY + (RANK.length - 1 - RANK.indexOf(kind)) / 10 });
    }
    return out;
  }

  const api = { MONUMENTS, monument, find };
  F.register({ name: 'tags', find });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
