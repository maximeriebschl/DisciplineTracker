(function (root) {
  'use strict';

  var D = root.DT;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pctClass(p) { return p >= 80 ? 'g' : p >= 50 ? 'o' : 'r'; }
  function shortDate(ds) {
    return D.logic.parse(ds).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
  }

  D.ui = D.ui || {};
  D.ui.dom = { $: $, esc: esc, pctClass: pctClass, shortDate: shortDate };
})(window);
