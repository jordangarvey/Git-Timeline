/* git-timeline · world view features
 *
 * The one place where repository history turns into extra scenery. A feature says
 * what to draw and at which commit; this file places it, settles clashes, and
 * world.js keeps the random scenery out of its way. Trails, commits and labels are
 * drawn afterwards, so a feature can never hide history.
 *
 * register({
 *   name: 'reverts',
 *   // Called once per layout. Each item names a commit (hash) or a branch (its
 *   // newest visible commit). Commits that are filtered out are skipped.
 *   //   sprite    from GTWorld.spr(); stands above the commit, centred on it
 *   //   priority  the higher one wins when two sprites would overlap (default 0)
 *   //   lift      rows between the trail and the sprite's foot (default 1, or 2
 *   //             above a tag label)
 *   find: (model, layout) => [{ commit, sprite, priority, lift }],
 *   // Optional: replaces the little figure at the selected commit. Return null to
 *   // keep it. feet and head are one column wide; style is a screen class.
 *   figure: (model, hash, { unicode }) => ({ feet, head, style }),
 * });
 */
(function (root) {
  'use strict';
  const registry = [];
  const cache = new WeakMap(); // layout -> { version, spots }
  let version = 0;
  const MARGIN = 80; // columns beyond the screen that still take part in clashes

  /** Adds a feature and returns a function that removes it again. */
  function register(feature) {
    registry.push(feature);
    version++;
    return () => {
      const i = registry.indexOf(feature);
      if (i >= 0) { registry.splice(i, 1); version++; }
    };
  }

  // Every item of every feature, at its world column and lane, best first.
  function spots(m, L) {
    const hit = cache.get(L);
    if (hit && hit.version === version) return hit.spots;
    const out = [];
    for (const f of registry) {
      if (!f.find) continue;
      for (const it of f.find(m, L)) {
        let h = it.commit;
        if (it.branch !== undefined) {
          const chain = L.shown.find((c) => c.name === it.branch);
          h = chain && chain.vis[chain.vis.length - 1];
        }
        if (!h || !L.idx.has(h) || !it.sprite) continue;
        const n = L.nodes[L.idx.get(h)];
        const tagged = m.commits.get(h).refs.some((r) => r.kind === 'tag' && L.refSet.has(r));
        out.push({ x: n.x, lane: n.lane, sprite: it.sprite, priority: it.priority || 0, lift: it.lift != null ? it.lift : tagged ? 2 : 1 });
      }
    }
    out.sort((a, b) => b.priority - a.priority || a.x - b.x);
    cache.set(L, { version, spots: out });
    return out;
  }

  /** The sprites to paint near columns x0..x1: [{ sp, x, base }], none overlapping. */
  function place(m, L, o) {
    const out = [];
    for (const s of spots(m, L)) {
      const sp = s.sprite, x = s.x - (sp.w >> 1), base = o.yOf(s.lane) - s.lift;
      if (x > o.x1 + MARGIN || x + sp.w < o.x0 - MARGIN || !o.laneOn(s.lane)) continue;
      const free = out.every((p) => x + sp.w <= p.x || p.x + p.sp.w <= x || base <= p.base - p.sp.h || base - sp.h >= p.base);
      if (free) out.push({ sp, x, base });
    }
    return out;
  }

  /** The figure for the selected commit from the newest feature that has one, or null. */
  function figure(m, hash, o) {
    for (let i = registry.length - 1; i >= 0; i--) {
      const f = registry[i];
      const fig = f.figure && f.figure(m, hash, o);
      if (fig) return fig;
    }
    return null;
  }

  const api = { register, place, figure };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GTFeatures = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
