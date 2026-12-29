(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  function colorClass(pct, hasData) {
    if (!hasData) return '';
    return pct >= 80 ? 'g' : pct >= 50 ? 'o' : 'r';
  }

  function render() {
    var app = D.app, logic = D.logic, esc = D.ui.dom.esc;
    var now = Date.now();
    var today = D.today();
    var ov = logic.recurringOverview(app.tasks, app.done, app.time, today, now);

    $('ov-rate').textContent = ov.rate + '%';
    $('ov-rate').className = 'v ' + colorClass(ov.rate, ov.countedCount > 0);
    $('ov-streak').textContent = ov.streak;
    $('ov-streak').className = 'v ' + (ov.streak > 0 ? 'o' : '');
    $('ov-time').textContent = logic.formatDuration(ov.totalMs);
    $('ov-time').className = 'v';

    var box = $('overview-list');
    if (!ov.rows.length) {
      box.innerHTML = '<div class="empty-state">No recurring tasks yet.<br>Tap + to create one.</div>';
    } else {
      box.innerHTML = ov.rows.map(function (row) {
        var t = row.task, a = row.analysis;
        var meta = logic.repeatLabel(t);
        if (t.amount > 0) meta += ' · ' + t.amount + ' ' + esc(t.unit || '');
        if (!a.currentPeriod) meta += ' · ENDED';
        return '<div class="overview-card" data-analysis="' + esc(t.id) + '">' +
          '<div class="overview-head">' +
            '<div style="flex:1;min-width:0"><div class="name">' + esc(t.name) + '</div>' +
            '<div class="task-meta">' + meta + '</div></div>' +
            '<div class="chev">&#8250;</div>' +
          '</div>' +
          '<div class="overview-stats">' +
            '<div><div class="k">RATE</div><div class="v ' + colorClass(a.rate, a.countedCount > 0) + '">' + a.rate + '%</div></div>' +
            '<div><div class="k">STREAK</div><div class="v ' + (a.currentStreak > 0 ? 'o' : '') + '">' + a.currentStreak + '</div></div>' +
            '<div><div class="k">TOTAL TIME</div><div class="v small">' + logic.formatDuration(a.totalMs) + '</div></div>' +
          '</div>' +
        '</div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-analysis]'), function (el) {
        el.addEventListener('click', function () {
          D.ui.analysis.open(el.getAttribute('data-analysis'), 'dashboard');
        });
      });
    }

    D.nav.show('dashboard');
  }

  D.ui.dashboard = { render: render };
})(window);
