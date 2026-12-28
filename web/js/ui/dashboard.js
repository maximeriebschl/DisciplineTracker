(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  function render() {
    var app = D.app, logic = D.logic, esc = D.ui.dom.esc;
    var t = D.today();
    var weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 6);
    var mStart = t.slice(0, 8) + '01';
    var all = logic.rangeStats(app.tasks, app.done, '2000-01-01', t);
    var rate = all.due ? Math.round(all.dn / all.due * 100) : 0;
    $('s-rate').textContent = rate + '%';
    $('s-rate').className = 'v ' + (rate >= 80 ? 'g' : rate >= 50 ? 'o' : 'r');
    $('s-streak').textContent = logic.streak(app.tasks, app.done, t) + 'd';
    var td = logic.dayPct(app.tasks, app.done, t);
    $('s-today').textContent = td.due ? logic.fmtNum(td.dn) + '/' + td.due : '0';
    var wk = logic.rangeStats(app.tasks, app.done, logic.fmt(weekAgo), t);
    $('s-week').textContent = wk.due ? logic.fmtNum(wk.dn) + '/' + wk.due : '0';
    var mo = logic.rangeStats(app.tasks, app.done, mStart, t);
    $('s-month').textContent = mo.due ? logic.fmtNum(mo.dn) + '/' + mo.due : '0';
    $('s-skips').textContent = logic.skippedDays(app.tasks, app.done, t);

    var wh = '';
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var ds = logic.fmt(d), st = logic.dayPct(app.tasks, app.done, ds);
      var lbl = d.toLocaleDateString('en-GB', { weekday: 'short' });
      var pct = st.pct < 0 ? 0 : st.pct;
      var col = st.pct < 0 ? 'var(--line)' : pct >= 80 ? 'var(--green)' : pct >= 50 ? '#ffaa00' : 'var(--accent2)';
      wh += '<div class="bar-row"><div class="lbl">' + lbl + '</div><div class="bar"><div style="width:' + pct + '%;background:' + col + '"></div></div><div class="val">' + (st.pct < 0 ? '—' : pct + '%') + '</div></div>';
    }
    $('week-bars').innerHTML = wh;

    var tb = '';
    var taskStats = app.tasks.map(function (task) {
      var due = 0, sum = 0;
      var from = logic.isValidDate(task.createdAt) ? task.createdAt : task.deadline;
      for (var dd = logic.parse(from); logic.fmt(dd) <= t; dd.setDate(dd.getDate() + 1)) {
        if (!logic.isDue(task, logic.fmt(dd))) continue;
        due++; sum += logic.taskProgress(task, logic.fmt(dd), app.done);
      }
      return { name: task.name, amount: task.amount, unit: task.unit, due: due, sum: sum, pct: due ? Math.round(sum / due * 100) : 0 };
    }).sort(function (a, b) { return a.pct - b.pct; });
    taskStats.forEach(function (s) {
      var col = s.pct >= 80 ? 'var(--green)' : s.pct >= 50 ? '#ffaa00' : 'var(--accent2)';
      tb += '<div class="bar-row"><div class="lbl">' + esc(s.name) + '</div><div class="bar"><div style="width:' + s.pct + '%;background:' + col + '"></div></div><div class="val">' + s.pct + '%</div></div>';
      if (s.amount && s.due) {
        var avg = Math.round(s.sum / s.due * 10) / 10;
        tb += '<div style="font-size:9px;color:var(--dim);margin:-5px 0 9px 96px">avg ' + logic.fmtNum(avg) + ' ' + esc(s.unit || '') + '/day</div>';
      }
    });
    $('task-bars').innerHTML = tb || '<p style="font-size:11px;color:var(--dim)">No tasks yet</p>';

    var dowNames = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    var dowStats = [0, 0, 0, 0, 0, 0, 0].map(function () { return { due: 0, dn: 0 }; });
    for (var dd = logic.parse('2000-01-01'); logic.fmt(dd) <= t; dd.setDate(dd.getDate() + 1)) {
      var st2 = logic.dayPct(app.tasks, app.done, logic.fmt(dd));
      if (st2.due > 0) {
        var idx = (dd.getDay() + 6) % 7;
        dowStats[idx].due += st2.due;
        dowStats[idx].dn += st2.dn;
      }
    }
    var db = '';
    for (var j = 0; j < 7; j++) {
      var pct2 = dowStats[j].due ? Math.round(dowStats[j].dn / dowStats[j].due * 100) : 0;
      var col2 = dowStats[j].due === 0 ? 'var(--line)' : pct2 >= 80 ? 'var(--green)' : pct2 >= 50 ? '#ffaa00' : 'var(--accent2)';
      db += '<div class="bar-row"><div class="lbl">' + dowNames[j] + '</div><div class="bar"><div style="width:' + pct2 + '%;background:' + col2 + '"></div></div><div class="val">' + (dowStats[j].due ? pct2 + '%' : '—') + '</div></div>';
    }
    $('dow-bars').innerHTML = db;

    D.nav.show('dashboard');
  }

  D.ui.dashboard = { render: render };
})(window);
