// A figure of their own for each author. Not built yet; the contract is in ../features.js.
(function (root) {
  'use strict';
  const F = root.GTFeatures || require('../features.js');
  F.register({ name: 'authors', figure: () => null });
})(typeof globalThis !== 'undefined' ? globalThis : this);
