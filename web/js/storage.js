(function (root) {
  'use strict';

  var LS_TASKS = 'dt_tasks_v1', LS_DONE = 'dt_done_v1', LS_MONTH = 'dt_month_v1', LS_SEEDED = 'dt_seeded_v1';

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function seedDemo(todayStr) {
    return [
      { id: uid(), name: 'Morning workout', repeat: 'daily', startDate: todayStr, endDate: '', interval: 1, defaultDone: false, amount: 0, unit: '' },
      { id: uid(), name: 'Read pages', repeat: 'daily', startDate: todayStr, endDate: '', interval: 1, defaultDone: false, amount: 20, unit: 'pages' },
      { id: uid(), name: 'No sugar', repeat: 'daily', startDate: todayStr, endDate: '', interval: 1, defaultDone: true, amount: 0, unit: '' }
    ];
  }

  function load(todayStr) {
    var tasks = [], done = {}, viewMonth = null;
    try {
      tasks = JSON.parse(localStorage.getItem(LS_TASKS)) || [];
      done = JSON.parse(localStorage.getItem(LS_DONE)) || {};
      viewMonth = localStorage.getItem(LS_MONTH) || todayStr.slice(0, 7);
    } catch (e) {
      tasks = [];
      done = {};
      viewMonth = todayStr.slice(0, 7);
    }
    if (!tasks.length && !localStorage.getItem(LS_SEEDED)) {
      localStorage.setItem(LS_SEEDED, '1');
      tasks = seedDemo(todayStr);
      save({ tasks: tasks, done: done, viewMonth: viewMonth });
    }
    return { tasks: tasks, done: done, viewMonth: viewMonth };
  }

  function save(data) {
    localStorage.setItem(LS_TASKS, JSON.stringify(data.tasks));
    localStorage.setItem(LS_DONE, JSON.stringify(data.done));
    localStorage.setItem(LS_MONTH, data.viewMonth);
  }

  root.DT = root.DT || {};
  root.DT.storage = {
    uid: uid,
    load: load,
    save: save,
    keys: { tasks: LS_TASKS, done: LS_DONE, month: LS_MONTH, seeded: LS_SEEDED }
  };
})(window);
