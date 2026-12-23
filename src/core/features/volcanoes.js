// Huge commits: volcanoes. Priority 20. Not built yet; the contract is in ../features.js.
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  F.register({ name: 'volcanoes', find: () => [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
