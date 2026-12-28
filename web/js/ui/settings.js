(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var UPDATE_MSGS = {
    checking: 'Checking GitHub…',
    latest: 'You are on the latest version.',
    'update-found': 'New version found — downloading…',
    error: 'Could not reach GitHub. Try again later.'
  };

  window.__onUpdateStatus = function (status) {
    var el = $('update-status');
    if (el) el.textContent = UPDATE_MSGS[status] || '';
  };

  function render() {
    var v = 'web preview';
    try {
      if (window.AndroidBridge && window.AndroidBridge.getVersion) v = window.AndroidBridge.getVersion();
    } catch (e) {}
    $('set-version').textContent = v;
    $('update-status').textContent = '';
    D.nav.show('settings');
  }

  function checkUpdates() {
    var el = $('update-status');
    if (window.AndroidBridge && window.AndroidBridge.checkForUpdate) {
      el.textContent = UPDATE_MSGS.checking;
      window.AndroidBridge.checkForUpdate();
    } else {
      el.textContent = 'Update checks only work inside the installed app.';
    }
  }

  function init() {
    $('check-updates').addEventListener('click', checkUpdates);
  }

  D.ui.settings = { render: render, init: init };
})(window);
