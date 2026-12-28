(function (root) {
  'use strict';

  var LS_TASKS_V2 = 'dt_tasks_v2', LS_DONE_V2 = 'dt_done_v2', LS_TIME_V2 = 'dt_time_v2';
  var LS_TASKS_V1 = 'dt_tasks_v1', LS_DONE_V1 = 'dt_done_v1';

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function seedDemo(today) {
    return [
      { id: uid(), name: 'Morning workout', repeat: 'daily', deadline: today, repeatUntil: '', interval: 1, defaultDone: false, amount: 0, unit: '', createdAt: today },
      { id: uid(), name: 'Read pages', repeat: 'daily', deadline: today, repeatUntil: '', interval: 1, defaultDone: false, amount: 20, unit: 'pages', createdAt: today },
      { id: uid(), name: 'No sugar', repeat: 'daily', deadline: today, repeatUntil: '', interval: 1, defaultDone: true, amount: 0, unit: '', createdAt: today }
    ];
  }

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function persistRaw(tasks, done, time) {
    localStorage.setItem(LS_TASKS_V2, JSON.stringify(tasks));
    localStorage.setItem(LS_DONE_V2, JSON.stringify(done));
    localStorage.setItem(LS_TIME_V2, JSON.stringify(time));
  }

  function load(now) {
    var logic = root.DT.logic;
    var today = logic.todayStr(now);
    try { localStorage.removeItem('dt_month_v1'); } catch (e) {}
    var rawV2 = localStorage.getItem(LS_TASKS_V2);

    if (rawV2 !== null) {
      try {
        var tasks = JSON.parse(rawV2);
        var doneRaw = localStorage.getItem(LS_DONE_V2);
        var done = doneRaw === null ? {} : JSON.parse(doneRaw);
        var timeRaw = localStorage.getItem(LS_TIME_V2);
        var time = timeRaw === null ? [] : JSON.parse(timeRaw);
        if (!Array.isArray(tasks) || !isPlainObject(done) || !Array.isArray(time)) {
          throw new Error('invalid data shape');
        }
        return { tasks: tasks, done: done, time: time, error: null, readOnly: false, migrated: false };
      } catch (e) {
        return {
          tasks: [], done: {}, time: [],
          error: 'Stored data could not be read. It was left untouched.',
          readOnly: true, migrated: false
        };
      }
    }

    var v1TasksRaw = localStorage.getItem(LS_TASKS_V1);
    var v1DoneRaw = localStorage.getItem(LS_DONE_V1);
    if (v1TasksRaw !== null || v1DoneRaw !== null) {
      var v1Tasks, v1Done;
      try {
        v1Tasks = v1TasksRaw === null ? [] : JSON.parse(v1TasksRaw);
        v1Done = v1DoneRaw === null ? {} : JSON.parse(v1DoneRaw);
      } catch (e) {
        return {
          tasks: [], done: {}, time: [],
          error: 'Legacy data could not be read. It was left untouched.',
          readOnly: true, migrated: false
        };
      }
      var mig = logic.migrateV1(v1Tasks, v1Done);
      if (!mig.ok) {
        return {
          tasks: [], done: {}, time: [],
          error: 'Legacy data could not be migrated (' + mig.error + '). It was left untouched.',
          readOnly: true, migrated: false
        };
      }
      persistRaw(mig.tasks, mig.done, mig.time);
      return { tasks: mig.tasks, done: mig.done, time: mig.time, error: null, readOnly: false, migrated: true };
    }

    var demo = seedDemo(today);
    persistRaw(demo, {}, []);
    return { tasks: demo, done: {}, time: [], error: null, readOnly: false, migrated: false };
  }

  function save(state) {
    if (!state || state.readOnly) return false;
    try {
      persistRaw(state.tasks, state.done, state.time);
      return true;
    } catch (e) {
      return false;
    }
  }

  root.DT = root.DT || {};
  root.DT.storage = {
    uid: uid,
    load: load,
    save: save,
    keys: {
      tasksV2: LS_TASKS_V2, doneV2: LS_DONE_V2, timeV2: LS_TIME_V2,
      tasksV1: LS_TASKS_V1, doneV1: LS_DONE_V1
    }
  };
})(window);
