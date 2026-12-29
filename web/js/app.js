(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;
  var logic = D.logic;

  function today() { return logic.fmt(new Date()); }

  var loaded = D.storage.load(Date.now());
  var app = {
    tasks: loaded.tasks,
    done: loaded.done,
    time: loaded.time,
    error: loaded.error,
    readOnly: loaded.readOnly
  };
  D.app = app;
  D.today = today;
  D.persist = function () {
    D.storage.save(app);
  };

  if (app.error) {
    var banner = $('data-error');
    banner.textContent = app.error;
    banner.classList.remove('hidden');
  }

  var SCREENS = ['list', 'detail', 'analysis', 'add', 'dashboard', 'settings'];
  function show(name) {
    SCREENS.forEach(function (s) {
      var el = $('screen-' + s);
      if (el) el.classList.toggle('hidden', s !== name);
    });
  }
  function backToList() {
    D.ui.list.render();
  }
  D.nav = {
    show: show,
    backToList: backToList
  };

  $('nav-new').addEventListener('click', function () { D.ui.add.resetForm(); });
  $('hdr-dash').addEventListener('click', function () { D.ui.dashboard.render(); });
  $('hdr-settings').addEventListener('click', function () { D.ui.settings.render(); });
  $('settings-back').addEventListener('click', backToList);
  $('add-back').addEventListener('click', backToList);
  $('dash-back').addEventListener('click', backToList);
  $('detail-back').addEventListener('click', backToList);
  $('analysis-back').addEventListener('click', function () { D.ui.analysis.back(); });

  D.ui.add.init();
  D.ui.settings.init();

  var lastMinute = Math.floor(Date.now() / 60000);
  function refreshList(force) {
    var minute = Math.floor(Date.now() / 60000);
    if (!force && minute === lastMinute) return;
    lastMinute = minute;
    if ($('screen-list').classList.contains('hidden')) return;
    D.ui.list.render();
  }

  setInterval(function () {
    var now = Date.now();
    D.ui.time.refreshLive(now);
    D.ui.list.onTick(now);
    D.ui.detail.onTick(now);
    refreshList(false);
  }, 1000);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refreshList(true);
  });
  window.addEventListener('focus', function () { refreshList(true); });
  window.addEventListener('pageshow', function () { refreshList(true); });

  D.ui.list.render();
})(window);
