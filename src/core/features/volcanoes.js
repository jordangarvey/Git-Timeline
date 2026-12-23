/* Huge commits erupt as volcanoes. Priority 20.
 *
 * Size is the number of files a commit changed (model.sizes, null until it is read).
 * What counts as huge depends on the repository: at least 30 files, at least ten times
 * the median commit, and among the largest 2% (or the largest three, in a short
 * history). Five times that bar earns a bigger volcano. Unlike the grey mountains of the scenery, these are brick red, with lava
 * running down the front and rocks in the air.
 */
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  const WD = root.GTWorld || require('../world.js');

  const MIN_FILES = 30, TIMES_MEDIAN = 10, SHARE = 0.02, ALWAYS = 3, TIMES_BAR = 5;

  const SMALL = WD.spr(
    [' ▖░▒░▗ ', '▘ ▗█▖ ▝', ' ◢▀█▀◣ ', '◢██▒██◣'], 'k',
    [' offfo ', 'l oyo l', '  lyl  ', '   y   '],
    {
      back: ['', '', '', '   l   '],
      frames: [['▗ ▒░▒ ▖', ' ▝▗█▖▘ ', ' ◢▀█▀◣ ', '◢██▒██◣']],
      framePaint: [['o fff o', ' loyol ', '  lyl  ', '   y   ']],
    });
  const BIG = WD.spr(
    [' ▖ ▒░▒ ▗ ', '▘ ░▗█▖░ ▝', '  ◢▀█▀◣  ', ' ◢██▒██◣ ', '◢██▒█▒██◣'], 'k',
    [' o fff o ', 'l foyof l', '   lyl   ', '    y    ', '   y y   '],
    {
      back: ['', '', '', '    l    ', '   l l   '],
      frames: [['▗ ░▒░▒░ ▖', ' ▝ ▗█▖ ▘ ', '  ◢▀█▀◣  ', ' ◢██▒██◣ ', '◢██▒█▒██◣']],
      framePaint: [['o fffff o', ' l oyo l ', '   lyl   ', '    y    ', '   y y   ']],
    });

  const cache = new WeakMap(); // sizes -> items; the sizes never change once read

  function find(m) {
    if (!m.sizes || !m.sizes.size) return [];
    let items = cache.get(m.sizes);
    if (!items) {
      const sorted = Float64Array.from(m.sizes.values()).sort().reverse();
      const next = sorted[Math.max(ALWAYS, Math.ceil(sorted.length * SHARE))] || 0; // the largest that does not make the share
      const bar = Math.max(MIN_FILES, TIMES_MEDIAN * sorted[sorted.length >> 1], next + 1);
      items = [];
      for (const [commit, files] of m.sizes) {
        if (files >= bar) items.push({ commit, sprite: files >= TIMES_BAR * bar ? BIG : SMALL, priority: 20 });
      }
      cache.set(m.sizes, items);
    }
    return items;
  }

  F.register({ name: 'volcanoes', find });
})(typeof globalThis !== 'undefined' ? globalThis : this);
