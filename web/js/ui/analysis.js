(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var currentId = null;
  var returnTo = 'dashboard';
  var openManualK = null;

  function rateClass(pct, hasData) {
    if (!hasData) return '';
    return pct >= 80 ? 'g' : pct >= 50 ? 'o' : 'r';
  }

  function render() {
    var app = D.app, logic = D.logic, esc = D.ui.dom.esc, shortDate = D.ui.dom.shortDate;
    var task = app.tasks.filter(function (x) { return x.id === currentId; })[0];
    if (!task || task.repeat === 'once') {
      D.ui.dashboard.render();
      return;
    }
    var now = Date.now();
    var today = D.today();
    var a = logic.analyzeTask(task, app.done, app.time, today, now);

    $('analysis-title').textContent = task.name;

    var html = '<div class="stat-grid">' +
      '<div class="stat"><div class="k">Completion rate</div><div class="v ' + rateClass(a.rate, a.countedCount > 0) + '">' + a.rate + '%</div>' +
        '<div class="stat-sub">' + a.completedCount + ' of ' + a.countedCount + ' counted periods</div></div>' +
      '<div class="stat"><div class="k">Current streak</div><div class="v ' + (a.currentStreak > 0 ? 'o' : '') + '">' + a.currentStreak + '</div>' +
        '<div class="stat-sub">longest ' + a.longestStreak + '</div></div>' +
      '<div class="stat"><div class="k">Total time</div><div class="v small">' + logic.formatDuration(a.totalMs) + '</div></div>' +
      '<div class="stat"><div class="k">Current period</div><div class="v small">' + logic.formatDuration(a.currentTimeMs) + '</div>' +
        '<div class="stat-sub">' + (a.currentPeriod ? 'due ' + shortDate(a.currentPeriod.deadline) : 'schedule ended') + '</div></div>' +
      '<div class="stat"><div class="k">Avg / done period</div><div class="v small">' + logic.formatDuration(a.avgPerCompletedPeriodMs) + '</div></div>' +
      (task.amount > 0
        ? '<div class="stat"><div class="k">Avg amount / period</div><div class="v small">' + logic.fmtNum(a.avgAmountPerPeriod) + ' / ' + task.amount + ' ' + esc(task.unit || '') + '</div></div>'
        : '<div class="stat"><div class="k">Schedule</div><div class="v small">' + esc(logic.repeatLabel(task)) + '</div></div>') +
      '</div>';

    if (a.currentPeriod && task.amount > 0) {
      var curVal = logic.periodAmount(task, a.currentPeriod.deadline, app.done);
      html += '<div class="card2"><h3>Current period · ' + shortDate(a.currentPeriod.deadline) + '</h3>' +
        D.ui.dom.amountSliderHtml(task, a.currentPeriod.deadline, curVal) + '</div>';
    }

    html += '<div class="card2"><h3>Time entries</h3>' +
      D.ui.time.manualFormHtml(task.id, today) +
      '<div class="entries-list" style="margin-top:8px">' + D.ui.time.entriesListHtml(task.id, app, now) + '</div></div>';

    // Last 12 periods chart
    var maxMs = 0;
    a.chart.forEach(function (p) { if (p.timeMs > maxMs) maxMs = p.timeMs; });
    var bars = a.chart.map(function (p) {
      var h = maxMs > 0 ? Math.round(p.timeMs / maxMs * 100) : 0;
      var title = p.deadline + ' · ' + p.status.toUpperCase() + ' · ' + logic.formatDuration(p.timeMs);
      var label = p.deadline.slice(8, 10) + '/' + p.deadline.slice(5, 7);
      return '<div class="chart-col" title="' + title + '">' +
        '<div class="chart-bar-wrap"><div class="chart-bar ' + p.status + '" style="height:' + (p.timeMs > 0 ? Math.max(h, 4) : 0) + '%"></div></div>' +
        '<div class="chart-lbl">' + label + '</div></div>';
    }).join('');
    html += '<div class="card2"><h3>Last 12 periods</h3>' +
      (bars
        ? '<div class="chart">' + bars + '</div>' +
          '<div class="chart-legend"><span><i class="lg done"></i>DONE</span><span><i class="lg missed"></i>MISSED</span><span><i class="lg running"></i>RUNNING</span></div>'
        : '<div class="empty-state" style="padding:12px">No periods yet</div>') +
      '</div>';

    // Period history (newest first)
    var rows = a.history.slice().reverse().map(function (p) {
      var amountTxt = task.amount > 0 ? ' · ' + p.amount + ' / ' + task.amount + ' ' + esc(task.unit || '') : '';
      var formHtml = '';
      if (openManualK === p.k) {
        var defDate = (today >= p.start && today <= p.deadline) ? today : p.deadline;
        formHtml = '<div class="manual-form period-form" data-period-form="' + p.k + '">' +
          '<input type="number" class="manual-min" min="1" step="1" inputmode="numeric" placeholder="Minutes" aria-label="Minutes">' +
          '<input type="date" class="manual-date" value="' + defDate + '" min="' + p.start + '" max="' + p.deadline + '" aria-label="Date">' +
          '<button class="btn-mini" data-save-period-time="' + p.k + '">ADD</button>' +
          '<div class="manual-msg"></div></div>';
      }
      return '<div class="hist-item">' +
        '<div class="hist-row">' +
          '<button class="hist-check' + (p.done ? ' checked' : '') + '" data-check-period="' + p.deadline + '" aria-label="Toggle period done">' + (p.done ? '&#10003;' : '') + '</button>' +
          '<div class="hist-main">' +
            '<div class="hist-date">' + shortDate(p.deadline) + ' <span class="hist-k">#' + p.k + '</span></div>' +
            '<div class="hist-meta"><span class="hist-status ' + p.status + '">' + p.status.toUpperCase() + '</span>' + amountTxt + '</div>' +
          '</div>' +
          '<div class="hist-time">' + logic.formatDuration(p.timeMs) + '</div>' +
          '<button class="btn-mini btn-outline" data-manual-period="' + p.k + '">+ TIME</button>' +
        '</div>' + formHtml +
      '</div>';
    }).join('');
    html += '<div class="card2"><h3>Period history</h3>' +
      (rows || '<div class="empty-state" style="padding:12px">No periods yet</div>') + '</div>';

    html += '<div class="card2"><h3>Danger zone</h3>' + D.ui.dom.deleteControlHtml() + '</div>';

    var box = $('analysis-body');
    box.innerHTML = html;

    D.ui.time.bindAll(box, app, render);
    if (task.amount > 0 && a.currentPeriod) {
      D.ui.dom.bindSlider(box, task, a.currentPeriod.deadline, function () {
        D.persist();
        render();
      });
    }
    D.ui.dom.bindDelete(box, function () { D.ui.list.deleteTask(task.id); });

    Array.prototype.forEach.call(box.querySelectorAll('[data-check-period]'), function (el) {
      el.addEventListener('click', function () {
        var deadline = el.getAttribute('data-check-period');
        logic.toggleDone(task, deadline, app.done);
        openManualK = null;
        D.persist();
        render();
      });
    });

    Array.prototype.forEach.call(box.querySelectorAll('[data-manual-period]'), function (el) {
      el.addEventListener('click', function () {
        var k = parseInt(el.getAttribute('data-manual-period'), 10);
        openManualK = openManualK === k ? null : k;
        render();
        var inp = box.querySelector('.period-form .manual-min');
        if (inp) inp.focus();
      });
    });

    Array.prototype.forEach.call(box.querySelectorAll('[data-save-period-time]'), function (el) {
      el.addEventListener('click', function () {
        var k = parseInt(el.getAttribute('data-save-period-time'), 10);
        var period = a.history.filter(function (x) { return x.k === k; })[0];
        var form = el.closest('.manual-form');
        var msg = form.querySelector('.manual-msg');
        if (!period) return;
        var minutes = parseInt(form.querySelector('.manual-min').value, 10);
        var date = form.querySelector('.manual-date').value;
        if (!(minutes > 0) || Math.floor(minutes) !== minutes) {
          msg.textContent = 'Enter minutes greater than 0';
          return;
        }
        if (!logic.isValidDate(date) || date < period.start || date > period.deadline) {
          msg.textContent = 'Pick a date inside this period';
          return;
        }
        app.time = logic.addManualEntry(app.time, task.id, date, minutes, D.storage.uid());
        openManualK = null;
        D.persist();
        render();
      });
    });

    D.nav.show('analysis');
  }

  function open(id, from) {
    currentId = id;
    returnTo = (from === 'detail' || from === 'dashboard') ? from : 'list';
    openManualK = null;
    render();
  }

  function back() {
    openManualK = null;
    if (returnTo === 'detail') D.ui.detail.open(currentId);
    else if (returnTo === 'dashboard') D.ui.dashboard.render();
    else D.ui.list.render();
  }

  D.ui.analysis = { open: open, render: render, back: back };
})(window);
