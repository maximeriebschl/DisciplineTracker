(function (root) {
  'use strict';

  var REPEATS = ['once', 'daily', 'weekly', 'monthly', 'yearly', 'interval'];
  var DAY_MS = 86400000;

  /* ================= date helpers (calendar dates, no time zone drift) ================= */

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmt(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseParts(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1) return null;
    var dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (d > dim) return null;
    return { y: y, m: mo, d: d };
  }

  function isValidDate(s) { return parseParts(s) !== null; }

  function parse(s) {
    var p = parseParts(s);
    if (!p) return new Date(NaN);
    return new Date(p.y, p.m - 1, p.d);
  }

  function fromParts(y, m, d) {
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function utcMs(s) {
    var p = parseParts(s);
    if (!p) return NaN;
    return Date.UTC(p.y, p.m - 1, p.d);
  }

  function fromUtcMs(ms) {
    var d = new Date(ms);
    return fromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }

  function addDays(dateStr, n) {
    var ms = utcMs(dateStr);
    if (isNaN(ms)) return null;
    return fromUtcMs(ms + n * DAY_MS);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function addMonthsClamped(dateStr, months) {
    var p = parseParts(dateStr);
    if (!p) return null;
    var total = p.y * 12 + (p.m - 1) + months;
    var y2 = Math.floor(total / 12);
    var m2 = total % 12 + 1;
    var d2 = Math.min(p.d, daysInMonth(y2, m2));
    return fromParts(y2, m2, d2);
  }

  function addYearsClamped(dateStr, years) {
    return addMonthsClamped(dateStr, years * 12);
  }

  function dayDiff(a, b) {
    var ma = utcMs(a), mb = utcMs(b);
    if (isNaN(ma) || isNaN(mb)) return NaN;
    return Math.round((mb - ma) / DAY_MS);
  }

  function todayStr(now) { return fmt(new Date(now)); }

  /* ================= deadlines & periods ================= */

  function deadlineFor(task, k) {
    if (!task || !isValidDate(task.deadline) || !(k >= 1) || Math.floor(k) !== k) return null;
    var first = task.deadline;
    var d;
    switch (task.repeat) {
      case 'once':
        if (k !== 1) return null;
        d = first;
        break;
      case 'daily':
        d = addDays(first, k - 1);
        break;
      case 'weekly':
        d = addDays(first, 7 * (k - 1));
        break;
      case 'monthly':
        d = addMonthsClamped(first, k - 1);
        break;
      case 'yearly':
        d = addYearsClamped(first, k - 1);
        break;
      case 'interval':
        var n = parseInt(task.interval, 10);
        if (!(n >= 2)) return null;
        d = addDays(first, n * (k - 1));
        break;
      default:
        return null;
    }
    if (task.repeat !== 'once' && isValidDate(task.repeatUntil) && d > task.repeatUntil) return null;
    return d;
  }

  function periodInfo(task, k) {
    var deadline = deadlineFor(task, k);
    if (!deadline) return null;
    var start;
    if (k === 1) {
      start = isValidDate(task.createdAt) ? task.createdAt : task.deadline;
    } else {
      start = addDays(deadlineFor(task, k - 1), 1);
    }
    return { k: k, start: start, deadline: deadline };
  }

  /** Smallest period index k whose deadline is >= dateStr, or null if the schedule has ended. */
  function periodIndexAt(task, dateStr) {
    if (!task || !isValidDate(task.deadline) || !isValidDate(dateStr)) return null;
    if (task.repeat === 'once') return dateStr <= task.deadline ? 1 : null;
    var first = task.deadline;
    var diff = dayDiff(first, dateStr);
    if (diff <= 0) return 1;
    var k;
    var pd = parseParts(first), td = parseParts(dateStr);
    switch (task.repeat) {
      case 'daily':
        k = diff + 1;
        break;
      case 'weekly':
        k = Math.ceil(diff / 7) + 1;
        break;
      case 'monthly':
        k = Math.max(1, (td.y - pd.y) * 12 + (td.m - pd.m) + 1);
        break;
      case 'yearly':
        k = Math.max(1, td.y - pd.y + 1);
        break;
      case 'interval':
        var n = parseInt(task.interval, 10);
        if (!(n >= 2)) return null;
        k = Math.ceil(diff / n) + 1;
        break;
      default:
        return null;
    }
    if (k < 1) k = 1;
    var guard = 0;
    while (k > 1 && guard++ < 1000) {
      var prev = deadlineFor(task, k - 1);
      if (prev === null) return null;
      if (prev < dateStr) break;
      k--;
    }
    guard = 0;
    while (guard++ < 1000) {
      var d = deadlineFor(task, k);
      if (d === null) return null;
      if (d >= dateStr) return k;
      k++;
    }
    return null;
  }

  /** Period containing today (or the next one when today is before its first deadline). null = schedule ended. */
  function currentPeriod(task, today) {
    var k = periodIndexAt(task, today);
    if (k === null) return null;
    return periodInfo(task, k);
  }

  function lastPeriodIndex(task) {
    if (task.repeat === 'once') return deadlineFor(task, 1) ? 1 : 0;
    var k = 1;
    while (deadlineFor(task, k) !== null) k++;
    return k - 1;
  }

  /** All periods that have happened, plus the current one. */
  function periodsForTask(task, today) {
    if (!task || REPEATS.indexOf(task.repeat) === -1) return [];
    var cur = currentPeriod(task, today);
    var count = cur ? cur.k : lastPeriodIndex(task);
    var out = [];
    for (var k = 1; k <= count; k++) {
      var p = periodInfo(task, k);
      if (p) out.push(p);
    }
    return out;
  }

  function findPeriodByDeadline(task, dateStr) {
    var k = periodIndexAt(task, dateStr);
    if (k === null) return null;
    var p = periodInfo(task, k);
    if (!p || p.deadline !== dateStr) return null;
    return p;
  }

  /* ================= period done / progress ================= */

  function doneKey(id, deadline) { return id + '|' + deadline; }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function periodAmount(task, deadline, done) {
    var v = done[doneKey(task.id, deadline)];
    if (task.amount > 0) {
      if (typeof v === 'number' && isFinite(v)) return clamp(v, 0, task.amount);
      if (v === true) return task.amount;
      if (v === false) return 0;
      return task.defaultDone ? task.amount : 0;
    }
    if (v === true) return 1;
    if (v === false) return 0;
    return task.defaultDone ? 1 : 0;
  }

  function isPeriodDone(task, deadline, done) {
    if (task.amount > 0) return periodAmount(task, deadline, done) >= task.amount;
    return periodAmount(task, deadline, done) >= 1;
  }

  function periodProgress(task, deadline, done) {
    if (task.amount > 0) {
      return clamp(periodAmount(task, deadline, done) / task.amount, 0, 1);
    }
    return isPeriodDone(task, deadline, done) ? 1 : 0;
  }

  function toggleDone(task, deadline, done) {
    var k = doneKey(task.id, deadline);
    if (task.amount > 0) {
      done[k] = isPeriodDone(task, deadline, done) ? 0 : task.amount;
    } else if (isPeriodDone(task, deadline, done)) {
      done[k] = false;
    } else if (task.defaultDone) {
      delete done[k];
    } else {
      done[k] = true;
    }
    return done;
  }

  function onceStatus(task, done, now) {
    if (isPeriodDone(task, task.deadline, done)) {
      if (typeof task.completedAt === 'number' && task.completedAt > 0) {
        if (fmt(new Date(task.completedAt)) > task.deadline) return 'late';
      }
      return 'done';
    }
    return todayStr(now) > task.deadline ? 'overdue' : 'open';
  }

  /* ================= remaining time & list order ================= */

  var HOUR_MS = 3600000;

  /** Local end (23:59:59.999) of a YYYY-MM-DD deadline day. */
  function deadlineEndMs(deadlineDate) {
    var p = parseParts(deadlineDate);
    if (!p) return NaN;
    return new Date(p.y, p.m - 1, p.d, 23, 59, 59, 999).getTime();
  }

  function remainingMs(deadlineDate, now) {
    return deadlineEndMs(deadlineDate) - now;
  }

  /** 'overdue' | 'red' (<24 h) | 'orange' (24 h to <3 d) | 'green' (>=3 d) */
  function remainingColor(deadlineDate, now) {
    var ms = remainingMs(deadlineDate, now);
    if (!(ms > 0)) return 'overdue';
    if (ms < DAY_MS) return 'red';
    if (ms < 3 * DAY_MS) return 'orange';
    return 'green';
  }

  function formatRemaining(deadlineDate, now) {
    var ms = remainingMs(deadlineDate, now);
    if (!(ms > 0)) return 'overdue';
    if (ms < HOUR_MS) return Math.max(1, Math.floor(ms / 60000)) + ' min left';
    if (ms < DAY_MS) return Math.floor(ms / HOUR_MS) + ' h left';
    return Math.floor(ms / DAY_MS) + ' d left';
  }

  function remainingInfo(deadlineDate, now) {
    return {
      ms: remainingMs(deadlineDate, now),
      color: remainingColor(deadlineDate, now),
      text: formatRemaining(deadlineDate, now)
    };
  }

  /**
   * Splits tasks into the open list and the done list and sorts both.
   * Open tasks are ordered by remaining time (most overdue first); done tasks
   * (one-time done, current period done, or ended schedule) are most recent first.
   */
  function sortTasks(tasks, done, today, now) {
    var open = [], finished = [];
    (tasks || []).forEach(function (task) {
      if (!task || REPEATS.indexOf(task.repeat) === -1) return;
      var deadline = null, status = 'open';
      if (task.repeat === 'once') {
        deadline = isValidDate(task.deadline) ? task.deadline : null;
        var st = onceStatus(task, done, now);
        if (st === 'done' || st === 'late') status = 'done';
      } else {
        var p = currentPeriod(task, today);
        if (!p) {
          status = 'ended';
        } else {
          deadline = p.deadline;
          if (isPeriodDone(task, p.deadline, done)) status = 'done';
        }
      }
      var item = { task: task, deadline: deadline, status: status, ms: NaN, color: 'done', text: status };
      if (deadline) {
        var rem = remainingInfo(deadline, now);
        item.ms = rem.ms;
        if (status === 'open') {
          item.color = rem.color;
          item.text = rem.text;
        }
      }
      if (status === 'open') open.push(item); else finished.push(item);
    });

    open.sort(function (a, b) {
      if (a.ms !== b.ms) return a.ms - b.ms;
      var an = a.task.name || '', bn = b.task.name || '';
      return an < bn ? -1 : an > bn ? 1 : 0;
    });
    finished.sort(function (a, b) {
      var ad = a.deadline || '', bd = b.deadline || '';
      if (ad !== bd) return ad < bd ? 1 : -1;
      var an = a.task.name || '', bn = b.task.name || '';
      return an < bn ? -1 : an > bn ? 1 : 0;
    });
    return { open: open, done: finished };
  }

  /* ================= migration v1 -> v2 ================= */

  function migrateV1(v1Tasks, v1Done) {
    if (!Array.isArray(v1Tasks)) return { ok: false, error: 'Legacy tasks are not a list' };
    if (v1Done === undefined || v1Done === null) v1Done = {};
    if (typeof v1Done !== 'object' || Array.isArray(v1Done)) return { ok: false, error: 'Legacy done data is not an object' };

    var tasks = [];
    var ids = {};
    for (var i = 0; i < v1Tasks.length; i++) {
      var raw = v1Tasks[i];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'Invalid legacy task' };
      if (typeof raw.id !== 'string' || !raw.id) return { ok: false, error: 'Legacy task without id' };
      if (ids[raw.id]) return { ok: false, error: 'Duplicate legacy task id' };
      if (typeof raw.name !== 'string' || !raw.name.trim()) return { ok: false, error: 'Legacy task without name' };
      if (!isValidDate(raw.startDate)) return { ok: false, error: 'Legacy task with invalid start date' };
      if (REPEATS.indexOf(raw.repeat) === -1 || raw.repeat === 'yearly') {
        if (REPEATS.indexOf(raw.repeat) === -1) return { ok: false, error: 'Legacy task with unknown repeat' };
      }
      var repeat = raw.repeat;
      var endDate = raw.endDate === undefined || raw.endDate === null ? '' : raw.endDate;
      if (endDate !== '' && !isValidDate(endDate)) return { ok: false, error: 'Legacy task with invalid end date' };
      if (endDate !== '' && endDate < raw.startDate) return { ok: false, error: 'Legacy task ends before it starts' };

      var interval = 1;
      if (repeat === 'interval') {
        interval = Number(raw.interval);
        if (!(Math.floor(interval) === interval) || interval < 2) return { ok: false, error: 'Legacy task with invalid interval' };
      }

      var amount = 0;
      if (raw.amount !== undefined && raw.amount !== null && raw.amount !== '') {
        amount = Number(raw.amount);
        if (!isFinite(amount) || amount < 0 || Math.floor(amount) !== amount) return { ok: false, error: 'Legacy task with invalid amount' };
      }
      var unit = '';
      if (raw.unit !== undefined && raw.unit !== null) {
        if (typeof raw.unit !== 'string') return { ok: false, error: 'Legacy task with invalid unit' };
        unit = raw.unit;
      }

      ids[raw.id] = true;
      tasks.push({
        id: raw.id,
        name: raw.name,
        repeat: repeat,
        deadline: raw.startDate,
        repeatUntil: repeat === 'once' ? '' : endDate,
        interval: interval,
        defaultDone: repeat === 'once' ? false : raw.defaultDone === true,
        amount: amount,
        unit: amount > 0 ? unit : '',
        createdAt: raw.startDate
      });
    }

    var done = {};
    var keys = Object.keys(v1Done);
    for (var j = 0; j < keys.length; j++) {
      var key = keys[j];
      var sep = key.lastIndexOf('|');
      if (sep <= 0) return { ok: false, error: 'Legacy done entry with invalid key' };
      var id = key.slice(0, sep), date = key.slice(sep + 1);
      if (!isValidDate(date)) return { ok: false, error: 'Legacy done entry with invalid date' };
      var val = v1Done[key];
      if (typeof val !== 'boolean' && !(typeof val === 'number' && isFinite(val) && Math.floor(val) === val && val >= 0)) {
        return { ok: false, error: 'Legacy done entry with invalid value' };
      }
      if (ids[id]) done[doneKey(id, date)] = val;
    }

    return { ok: true, tasks: tasks, done: done, time: [] };
  }

  /* ================= time tracking ================= */

  function isRunningEntry(entry) {
    return !!entry && !entry.manual && (entry.end === null || entry.end === undefined);
  }

  function entryDurationMs(entry, now) {
    if (entry.manual) return Math.max(0, Math.round((Number(entry.minutes) || 0) * 60000));
    var end = isRunningEntry(entry) ? now : entry.end;
    return Math.max(0, end - entry.start);
  }

  function entryDate(entry) {
    if (entry.manual) return entry.date;
    return fmt(new Date(entry.start));
  }

  function runningEntry(entries) {
    for (var i = 0; i < entries.length; i++) {
      if (isRunningEntry(entries[i])) return entries[i];
    }
    return null;
  }

  function startTimer(entries, taskId, now, id) {
    var out = entries.map(function (e) {
      if (isRunningEntry(e)) {
        return { id: e.id, taskId: e.taskId, start: e.start, end: Math.max(e.start, now) };
      }
      return e;
    });
    out.push({ id: id, taskId: taskId, start: now, end: null });
    return out;
  }

  function stopTimer(entries, taskId, now) {
    return entries.map(function (e) {
      if (isRunningEntry(e) && (!taskId || e.taskId === taskId)) {
        return { id: e.id, taskId: e.taskId, start: e.start, end: Math.max(e.start, now) };
      }
      return e;
    });
  }

  function addManualEntry(entries, taskId, date, minutes, id) {
    return entries.concat([{ id: id, taskId: taskId, date: date, minutes: minutes, manual: true }]);
  }

  function deleteTimeEntry(entries, id) {
    return entries.filter(function (e) { return e.id !== id; });
  }

  function taskTotalMs(entries, taskId, now) {
    var total = 0;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].taskId === taskId) total += entryDurationMs(entries[i], now);
    }
    return total;
  }

  function periodTimeMs(entries, task, period, now) {
    if (task.repeat === 'once') return taskTotalMs(entries, task.id, now);
    if (!period) return 0;
    var total = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.taskId !== task.id) continue;
      var d = entryDate(e);
      if (d >= period.start && d <= period.deadline) total += entryDurationMs(e, now);
    }
    return total;
  }

  function formatDuration(ms) {
    var totalMin = Math.floor(Math.max(0, ms) / 60000);
    if (totalMin < 1) return '0m';
    var h = Math.floor(totalMin / 60), m = totalMin % 60;
    return h > 0 ? h + 'h ' + pad(m) + 'm' : m + 'm';
  }

  function formatClock(ms) {
    var s = Math.floor(Math.max(0, ms) / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h > 0 ? pad(h) + ':' : '') + pad(m) + ':' + pad(sec);
  }

  /* ================= export / import ================= */

  var MAX_IMPORT_CHARS = 5 * 1024 * 1024;

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function buildExportData(tasks, done, time, now) {
    return {
      app: 'DisciplineTracker',
      version: 2,
      exportedAt: new Date(typeof now === 'number' ? now : Date.now()).toISOString(),
      tasks: tasks || [],
      done: done || {},
      time: time || []
    };
  }

  /**
   * Fully validates and normalises a backup before anything is overwritten.
   * Returns { ok: true, data: { tasks, done, time } } or { ok: false, error }.
   */
  function validateImportData(raw) {
    function fail(msg) { return { ok: false, error: msg }; }

    if (!isPlainObject(raw)) return fail('File is not a Discipline Tracker backup');
    if (raw.app !== 'DisciplineTracker') return fail('File is not a Discipline Tracker backup');
    if (raw.version !== 2) return fail('Unsupported backup version');
    if (!Array.isArray(raw.tasks)) return fail('Backup has no task list');
    if (!isPlainObject(raw.done)) return fail('Backup has an invalid done list');
    if (!Array.isArray(raw.time)) return fail('Backup has an invalid time list');
    if (raw.tasks.length > 5000) return fail('Backup contains too many tasks');
    if (raw.time.length > 200000) return fail('Backup contains too many time entries');

    var tasks = [], byId = {};
    for (var i = 0; i < raw.tasks.length; i++) {
      var t = raw.tasks[i];
      var label = 'Task ' + (i + 1);
      if (!isPlainObject(t)) return fail(label + ' is not an object');
      if (typeof t.id !== 'string' || !t.id || t.id.length > 200) return fail(label + ' has an invalid id');
      if (byId[t.id]) return fail('Backup contains duplicate task ids');
      if (typeof t.name !== 'string' || !t.name.trim() || t.name.length > 500) return fail(label + ' has an invalid name');
      if (REPEATS.indexOf(t.repeat) === -1) return fail(label + ' has an unknown repeat type');
      if (!isValidDate(t.deadline)) return fail(label + ' has an invalid deadline');
      if (!isValidDate(t.createdAt)) return fail(label + ' has an invalid creation date');

      var repeatUntil = (t.repeatUntil === undefined || t.repeatUntil === null) ? '' : t.repeatUntil;
      if (typeof repeatUntil !== 'string') return fail(label + ' has an invalid repeat-until date');
      if (t.repeat === 'once') {
        repeatUntil = '';
      } else if (repeatUntil !== '') {
        if (!isValidDate(repeatUntil)) return fail(label + ' has an invalid repeat-until date');
        if (repeatUntil < t.deadline) return fail(label + ' repeats until before its first deadline');
      }

      var interval = t.interval === undefined ? 1 : t.interval;
      if (typeof interval !== 'number' || !isFinite(interval) || Math.floor(interval) !== interval || interval < 1 || interval > 100000) {
        return fail(label + ' has an invalid interval');
      }
      if (t.repeat === 'interval' && interval < 2) return fail(label + ' needs an interval of at least 2 days');
      if (t.repeat !== 'interval' && interval !== 1) return fail(label + ' has an interval but does not repeat by interval');

      if (t.defaultDone !== undefined && typeof t.defaultDone !== 'boolean') return fail(label + ' has an invalid default state');
      if (typeof t.amount !== 'number' || !isFinite(t.amount) || Math.floor(t.amount) !== t.amount || t.amount < 0 || t.amount > 1e9) {
        return fail(label + ' has an invalid amount');
      }
      var unit = (t.unit === undefined || t.unit === null) ? '' : t.unit;
      if (typeof unit !== 'string' || unit.length > 100) return fail(label + ' has an invalid unit');

      var task = {
        id: t.id,
        name: t.name,
        repeat: t.repeat,
        deadline: t.deadline,
        repeatUntil: repeatUntil,
        interval: interval,
        defaultDone: t.repeat === 'once' ? false : t.defaultDone === true,
        amount: t.amount,
        unit: t.amount > 0 ? unit : '',
        createdAt: t.createdAt
      };
      if (t.completedAt !== undefined && t.completedAt !== null) {
        if (typeof t.completedAt !== 'number' || !isFinite(t.completedAt) || t.completedAt <= 0) {
          return fail(label + ' has an invalid completion time');
        }
        task.completedAt = t.completedAt;
      }
      tasks.push(task);
      byId[task.id] = task;
    }

    var doneKeys = Object.keys(raw.done);
    if (doneKeys.length > 500000) return fail('Backup contains too many done entries');
    var done = {};
    for (var j = 0; j < doneKeys.length; j++) {
      var key = doneKeys[j];
      var sep = key.lastIndexOf('|');
      if (sep <= 0) return fail('Backup contains a done entry with an invalid key');
      var taskId = key.slice(0, sep), date = key.slice(sep + 1);
      if (!byId[taskId]) return fail('Backup contains a done entry for an unknown task');
      if (!isValidDate(date)) return fail('Backup contains a done entry with an invalid date');
      var val = raw.done[key];
      if (typeof val === 'boolean') {
        done[key] = val;
      } else if (typeof val === 'number' && isFinite(val) && Math.floor(val) === val && val >= 0) {
        done[key] = val;
      } else {
        return fail('Backup contains a done entry with an invalid value');
      }
    }

    var time = [], entryIds = {}, running = 0;
    for (var k = 0; k < raw.time.length; k++) {
      var e = raw.time[k];
      var tlabel = 'Time entry ' + (k + 1);
      if (!isPlainObject(e)) return fail(tlabel + ' is not an object');
      if (typeof e.id !== 'string' || !e.id || e.id.length > 200) return fail(tlabel + ' has an invalid id');
      if (entryIds[e.id]) return fail('Backup contains duplicate time entry ids');
      if (typeof e.taskId !== 'string' || !byId[e.taskId]) return fail(tlabel + ' refers to an unknown task');
      if (e.manual === true) {
        if (!isValidDate(e.date)) return fail(tlabel + ' has an invalid date');
        if (typeof e.minutes !== 'number' || !isFinite(e.minutes) || Math.floor(e.minutes) !== e.minutes || e.minutes < 1 || e.minutes > 9007199254740991) {
          return fail(tlabel + ' has invalid minutes');
        }
        time.push({ id: e.id, taskId: e.taskId, date: e.date, minutes: e.minutes, manual: true });
      } else {
        if (e.manual !== undefined && e.manual !== false) return fail(tlabel + ' has an invalid type');
        if (typeof e.start !== 'number' || !isFinite(e.start) || e.start <= 0) return fail(tlabel + ' has an invalid start time');
        var end = e.end;
        if (end === null || end === undefined) {
          running++;
          end = null;
        } else if (typeof end !== 'number' || !isFinite(end) || end < e.start) {
          return fail(tlabel + ' has an invalid end time');
        }
        time.push({ id: e.id, taskId: e.taskId, start: e.start, end: end });
      }
      entryIds[e.id] = true;
    }
    if (running > 1) return fail('Backup contains more than one running timer');

    return { ok: true, data: { tasks: tasks, done: done, time: time } };
  }

  function parseImportText(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'File is empty' };
    if (text.length > MAX_IMPORT_CHARS) return { ok: false, error: 'File is too large' };
    var raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: 'File is not valid JSON' };
    }
    return validateImportData(raw);
  }

  /* ================= recurring analysis ================= */

  /**
   * A period only counts towards rate and streak when it is expired (past its deadline day)
   * or already done. The running period is therefore ignored until it is checked off.
   */
  function analyzeTask(task, done, entries, today, now) {
    if (!task || task.repeat === 'once' || REPEATS.indexOf(task.repeat) === -1) return null;
    var cur = currentPeriod(task, today);
    var periods = periodsForTask(task, today);
    var history = [];
    var counted = [];
    for (var i = 0; i < periods.length; i++) {
      var p = periods[i];
      var isDoneP = isPeriodDone(task, p.deadline, done);
      var expired = p.deadline < today;
      var countedP = expired || isDoneP;
      var item = {
        k: p.k, start: p.start, deadline: p.deadline,
        done: isDoneP, expired: expired, counted: countedP,
        current: !!cur && cur.k === p.k,
        status: isDoneP ? 'done' : expired ? 'missed' : 'running',
        timeMs: periodTimeMs(entries, task, p, now)
      };
      if (task.amount > 0) item.amount = periodAmount(task, p.deadline, done);
      history.push(item);
      if (countedP) counted.push(item);
    }

    var completed = counted.filter(function (x) { return x.done; });
    var currentStreak = 0;
    for (var s = counted.length - 1; s >= 0; s--) {
      if (counted[s].done) currentStreak++;
      else break;
    }
    var longestStreak = 0, run = 0;
    for (var j = 0; j < counted.length; j++) {
      if (counted[j].done) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else {
        run = 0;
      }
    }

    var completedTime = 0, amountSum = 0;
    completed.forEach(function (x) { completedTime += x.timeMs; });
    counted.forEach(function (x) { if (task.amount > 0) amountSum += x.amount || 0; });

    return {
      taskId: task.id,
      history: history,
      chart: history.slice(-12),
      countedCount: counted.length,
      completedCount: completed.length,
      missedCount: counted.length - completed.length,
      rate: counted.length ? Math.round(completed.length / counted.length * 100) : 0,
      currentStreak: currentStreak,
      longestStreak: longestStreak,
      totalMs: taskTotalMs(entries, task.id, now),
      currentTimeMs: cur ? periodTimeMs(entries, task, cur, now) : 0,
      avgPerCompletedPeriodMs: completed.length ? completedTime / completed.length : 0,
      avgAmountPerPeriod: task.amount > 0 ? (counted.length ? amountSum / counted.length : 0) : null,
      currentPeriod: cur
    };
  }

  function recurringOverview(tasks, done, entries, today, now) {
    var rows = [];
    var totalCounted = 0, totalCompleted = 0, totalMs = 0, bestStreak = 0;
    (tasks || []).forEach(function (task) {
      if (!task || task.repeat === 'once') return;
      var a = analyzeTask(task, done, entries, today, now);
      if (!a) return;
      rows.push({ task: task, analysis: a });
      totalCounted += a.countedCount;
      totalCompleted += a.completedCount;
      totalMs += a.totalMs;
      if (a.currentStreak > bestStreak) bestStreak = a.currentStreak;
    });
    return {
      rows: rows,
      countedCount: totalCounted,
      completedCount: totalCompleted,
      rate: totalCounted ? Math.round(totalCompleted / totalCounted * 100) : 0,
      streak: bestStreak,
      totalMs: totalMs
    };
  }

  function fmtNum(n) {
    return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  }

  function repeatLabel(task) {
    switch (task.repeat) {
      case 'once': return 'ONE-TIME';
      case 'daily': return 'DAILY';
      case 'weekly': return 'WEEKLY';
      case 'monthly': return 'MONTHLY';
      case 'yearly': return 'YEARLY';
      case 'interval': return 'EVERY ' + task.interval + ' DAYS';
    }
    return String(task.repeat || '').toUpperCase();
  }

  var api = {
    REPEATS: REPEATS,
    pad: pad,
    fmt: fmt,
    parse: parse,
    isValidDate: isValidDate,
    addDays: addDays,
    addMonthsClamped: addMonthsClamped,
    addYearsClamped: addYearsClamped,
    dayDiff: dayDiff,
    todayStr: todayStr,
    deadlineFor: deadlineFor,
    periodInfo: periodInfo,
    periodIndexAt: periodIndexAt,
    currentPeriod: currentPeriod,
    lastPeriodIndex: lastPeriodIndex,
    periodsForTask: periodsForTask,
    findPeriodByDeadline: findPeriodByDeadline,
    doneKey: doneKey,
    periodAmount: periodAmount,
    isPeriodDone: isPeriodDone,
    periodProgress: periodProgress,
    toggleDone: toggleDone,
    onceStatus: onceStatus,
    deadlineEndMs: deadlineEndMs,
    remainingMs: remainingMs,
    remainingColor: remainingColor,
    formatRemaining: formatRemaining,
    remainingInfo: remainingInfo,
    sortTasks: sortTasks,
    migrateV1: migrateV1,
    isRunningEntry: isRunningEntry,
    entryDurationMs: entryDurationMs,
    entryDate: entryDate,
    runningEntry: runningEntry,
    startTimer: startTimer,
    stopTimer: stopTimer,
    addManualEntry: addManualEntry,
    deleteTimeEntry: deleteTimeEntry,
    taskTotalMs: taskTotalMs,
    periodTimeMs: periodTimeMs,
    formatDuration: formatDuration,
    formatClock: formatClock,
    buildExportData: buildExportData,
    validateImportData: validateImportData,
    parseImportText: parseImportText,
    MAX_IMPORT_CHARS: MAX_IMPORT_CHARS,
    analyzeTask: analyzeTask,
    recurringOverview: recurringOverview,
    fmtNum: fmtNum,
    repeatLabel: repeatLabel
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.DT = root.DT || {};
    root.DT.logic = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
