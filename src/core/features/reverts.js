// Reverted work: meteor strikes. Priority 40. Not built yet; the contract is in ../features.js.
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  F.register({ name: 'reverts', find: () => [] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
