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
    viewMonth: today().slice(0, 7),
    selectedDate: null,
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

  var SCREENS = ['calendar', 'day', 'add', 'dashboard', 'tasks', 'settings'];
  function show(name) {
    SCREENS.forEach(function (s) {
      var el = $('screen-' + s);
      if (el) el.classList.toggle('hidden', s !== name);
    });
  }
  function backToCalendar() {
    show('calendar');
    D.ui.calendar.render();
  }
  D.nav = {
    show: show,
    backToCalendar: backToCalendar,
    openDay: function (dateStr) { D.ui.day.render(dateStr); }
  };

  $('nav-new').addEventListener('click', function () { D.ui.tasks.render(); });
  $('hdr-dash').addEventListener('click', function () { D.ui.dashboard.render(); });
  $('hdr-settings').addEventListener('click', function () { D.ui.settings.render(); });
  $('settings-back').addEventListener('click', backToCalendar);
  $('tasks-back').addEventListener('click', backToCalendar);
  $('tasks-add').addEventListener('click', function () { D.ui.add.resetForm(); });
  $('day-back').addEventListener('click', backToCalendar);
  $('add-back').addEventListener('click', backToCalendar);
  $('dash-back').addEventListener('click', backToCalendar);
  $('add-for-day').addEventListener('click', function () { D.ui.add.resetForm(app.selectedDate); });
  $('prev-month').addEventListener('click', function () { D.ui.calendar.shiftMonth(-1); });
  $('next-month').addEventListener('click', function () { D.ui.calendar.shiftMonth(1); });

  D.ui.add.init();
  D.ui.settings.init();

  D.ui.calendar.render();
})(window);
