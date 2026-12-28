(function (root) {
  'use strict';

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayDiff(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function doneKey(id, date) { return id + '|' + date; }

  function isDue(task, dateStr) {
    if (!task.startDate || dateStr < task.startDate) return false;
    if (task.endDate && dateStr > task.endDate) return false;
    var diff = dayDiff(task.startDate, dateStr);
    if (diff < 0) return false;
    var d = parse(dateStr), s = parse(task.startDate);
    switch (task.repeat) {
      case 'once': return diff === 0;
      case 'daily': return true;
      case 'weekly': return d.getDay() === s.getDay();
      case 'monthly': return d.getDate() === s.getDate();
      case 'interval':
        var n = parseInt(task.interval, 10) || 1;
        return n <= 1 ? true : diff % n === 0;
    }
    return false;
  }
  function dueOn(tasks, dateStr) {
    return tasks.filter(function (t) { return isDue(t, dateStr); });
  }
  function progressValue(task, dateStr, done) {
    var v = done[doneKey(task.id, dateStr)];
    if (typeof v === 'number') return v;
    if (task.amount) return task.defaultDone ? task.amount : 0;
    return 0;
  }
  function isDone(task, dateStr, done) {
    var v = done[doneKey(task.id, dateStr)];
    if (task.amount) return progressValue(task, dateStr, done) >= task.amount;
    return task.defaultDone ? v !== false : v === true;
  }
  function taskProgress(task, dateStr, done) {
    if (task.amount) {
      return Math.max(0, Math.min(1, progressValue(task, dateStr, done) / task.amount));
    }
    return isDone(task, dateStr, done) ? 1 : 0;
  }
  function toggleDone(task, dateStr, done) {
    var k = doneKey(task.id, dateStr);
    if (task.amount) {
      done[k] = isDone(task, dateStr, done) ? 0 : task.amount;
    } else if (isDone(task, dateStr, done)) {
      done[k] = false;
    } else if (task.defaultDone) {
      delete done[k];
    } else {
      done[k] = true;
    }
  }
  function dayPct(tasks, done, dateStr) {
    var d = dueOn(tasks, dateStr);
    if (!d.length) return { due: 0, dn: 0, pct: -1 };
    var sum = 0;
    d.forEach(function (t) { sum += taskProgress(t, dateStr, done); });
    return { due: d.length, dn: sum, pct: Math.round(sum / d.length * 100) };
  }
  function fmtNum(n) {
    return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  }
  function monthDays(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1;
    var first = new Date(y, m, 1);
    var offset = (first.getDay() + 6) % 7;
    var dim = new Date(y, m + 1, 0).getDate();
    return { y: y, m: m, offset: offset, dim: dim };
  }
  function rangeStats(tasks, done, fromStr, toStr) {
    var due = 0, dn = 0;
    for (var d = parse(fromStr); fmt(d) <= toStr; d.setDate(d.getDate() + 1)) {
      var s = dayPct(tasks, done, fmt(d));
      due += s.due;
      dn += s.dn;
    }
    return { due: due, dn: dn };
  }
  function streak(tasks, done, todayStr) {
    var s = 0;
    for (var d = parse(todayStr); s < 365; d.setDate(d.getDate() - 1)) {
      var st = dayPct(tasks, done, fmt(d));
      if (st.due > 0 && st.dn === st.due) s++;
      else if (st.due === 0) continue;
      else break;
    }
    return s;
  }
  function skippedDays(tasks, done, todayStr) {
    if (!tasks.length) return 0;
    var n = 0;
    var earliest = tasks.reduce(function (a, t) { return t.startDate < a ? t.startDate : a; }, tasks[0].startDate);
    for (var d = parse(earliest); fmt(d) < todayStr; d.setDate(d.getDate() + 1)) {
      var st = dayPct(tasks, done, fmt(d));
      if (st.due > 0 && st.dn < st.due) n++;
    }
    return n;
  }
  function nextDueDate(task, todayStr) {
    if (!task.startDate) return null;
    var start = task.startDate > todayStr ? task.startDate : todayStr;
    for (var d = parse(start); ; d.setDate(d.getDate() + 1)) {
      var ds = fmt(d);
      if (task.endDate && ds > task.endDate) return null;
      if (dayDiff(todayStr, ds) > 400) return null;
      if (isDue(task, ds)) return ds;
    }
  }

  var api = {
    pad: pad,
    fmt: fmt,
    parse: parse,
    dayDiff: dayDiff,
    doneKey: doneKey,
    isDue: isDue,
    dueOn: dueOn,
    progressValue: progressValue,
    isDone: isDone,
    taskProgress: taskProgress,
    toggleDone: toggleDone,
    dayPct: dayPct,
    fmtNum: fmtNum,
    monthDays: monthDays,
    rangeStats: rangeStats,
    streak: streak,
    skippedDays: skippedDays,
    nextDueDate: nextDueDate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.DT = root.DT || {};
    root.DT.logic = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
