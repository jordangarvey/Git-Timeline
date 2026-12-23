// Abandoned branches: ruins. Priority 10. Not built yet; the contract is in ../features.js.
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  F.register({ name: 'ruins', find: () => [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
