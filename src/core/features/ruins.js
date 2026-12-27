/* git-timeline · abandoned branches crumble into ruins
 *
 * A branch is abandoned when all of this holds:
 *   - nothing was ever built on its newest commit: no merge, no other branch
 *   - no commit has landed on it, or on its local or remote twin, for 90 days
 *     before the snapshot (committer time, so a rebase counts as a visit)
 *   - it is not the default, main-path or checked-out branch
 *   - its newest commit has no tag: a tagged tip was finished, not forgotten
 *   - it left another trail: a history with its own root (gh-pages) is a place
 *     of its own
 * The ruin stands at the branch's newest commit and falls further with age.
 * A squash-merged branch looks unmerged to Git, so it becomes a ruin as well.
 */
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  const WD = root.GTWorld || require('../world.js');

  const DAY = 86400;
  // Youngest first: [days untouched, sprite]. Stone (r) with ivy (g) taking over.
  // At most 3 rows, the room between two trails. The middle stays low or hollow,
  // so the figure at the selected commit stands in the gateway.
  const STAGES = [
    [90, WD.spr(['▄ ▄▄▄▄  ▖', '██▛▀▀▜█▟▌', '▐█▌  ▐██▌'], 'r', ['         ', 'g        ', 'g       g'])],
    [365, WD.spr(['▗▖       ', '▟█▖   ▗▄ ', '██▌ ▖ ▐█▙'], 'r', ['g        ', ' g     g ', 'g   R   g'])],
    [730, WD.spr(['▗▄     ▖ ', '██▖▗ ▄▟█▖'], 'r', ['gg     g ', 'g  R  g g'])],
  ];

  // The branch name a local branch and its remote-tracking copies share.
  const twin = (r) => (r.kind === 'remote' ? r.short.slice(r.short.indexOf('/') + 1) : r.short);

  function find(m, L) {
    const now = m.meta && m.meta.capturedAt;
    // With --until, a merge after the cut is not loaded: nothing can be called abandoned.
    if (!now || (m.meta.filters && m.meta.filters.until)) return [];
    const touched = new Map(); // branch name -> its newest commit time, on any side
    for (const r of m.refs) {
      if (r.kind !== 'branch' && r.kind !== 'remote') continue;
      const k = twin(r), t = m.commits.get(r.target).committerTime;
      if (!(touched.get(k) >= t)) touched.set(k, t);
    }
    const kept = new Set([m.meta.defaultBranch, m.headBranch]);
    if (L.primary && L.primary.ref) kept.add(twin(L.primary.ref));

    const out = [];
    for (const ch of L.shown) {
      const r = ch.ref;
      if (!r || (r.kind !== 'branch' && r.kind !== 'remote') || kept.has(twin(r))) continue;
      const days = (now - touched.get(twin(r))) / DAY;
      if (!(days >= STAGES[0][0])) continue;
      if (m.children.has(r.target) || r.target === m.head.hash) continue;
      if (m.commits.get(r.target).refs.some((x) => x.kind === 'tag')) continue;
      const first = m.commits.get(ch.commits[0]);
      if (!first.parents.length && !first.shallow) continue;
      let sprite;
      for (const [min, sp] of STAGES) if (days >= min) sprite = sp;
      // By commit, not by branch: when the tip is filtered out, so is the ruin.
      out.push({ commit: r.target, sprite, priority: 10 });
    }
    return out;
  }

  F.register({ name: 'ruins', find });
})(typeof globalThis !== 'undefined' ? globalThis : this);
