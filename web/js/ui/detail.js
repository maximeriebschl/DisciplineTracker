(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var currentId = null;

  function totalFor(task, now) {
    var logic = D.logic, app = D.app;
    if (task.repeat === 'once') return logic.taskTotalMs(app.time, task.id, now);
    var p = logic.currentPeriod(task, D.today());
    return logic.periodTimeMs(app.time, task, p, now);
  }

  function render(id) {
    var app = D.app, logic = D.logic, esc = D.ui.dom.esc;
    var task = app.tasks.filter(function (x) { return x.id === id; })[0];
    if (!task) { D.ui.list.render(); return; }
    currentId = id;
    var now = Date.now(), today = D.today();
    var isRecurring = task.repeat !== 'once';
    var p = isRecurring ? logic.currentPeriod(task, today) : null;
    var totalMs = logic.taskTotalMs(app.time, task.id, now);
    var periodMs = isRecurring ? logic.periodTimeMs(app.time, task, p, now) : totalMs;

    $('detail-title').textContent = task.name;

    var html = '<div class="card2">' +
      '<h3>' + esc(logic.repeatLabel(task)) + (isRecurring && p ? ' · DUE ' + D.ui.dom.shortDate(p.deadline) : '') + '</h3>' +
      '<div class="detail-total" data-detail-period-time="' + esc(task.id) + '">' + logic.formatDuration(periodMs) + '</div>' +
      '<div class="detail-sub">' + (isRecurring ? 'this period' : 'total time') + '</div>' +
      (isRecurring ? '<div class="detail-sub" style="margin-top:8px">Total: <span data-detail-time="' + esc(task.id) + '">' + logic.formatDuration(totalMs) + '</span></div>' : '') +
      '<div class="detail-actions">' + D.ui.time.timerButtonHtml(task, app) +
        (isRecurring ? '<button class="timer-btn" data-detail-analysis="' + esc(task.id) + '">ANALYSIS</button>' : '') + '</div>' +
      '</div>' +
      '<div class="card2"><h3>Add time manually</h3>' + D.ui.time.manualFormHtml(task.id, today) + '</div>' +
      '<div class="card2"><h3>Time entries</h3><div class="entries-list">' + D.ui.time.entriesListHtml(task.id, app, now) + '</div></div>';

    var body = $('detail-body');
    body.innerHTML = html;

    function rerender() { render(currentId); }
    D.ui.time.bindAll(body, app, rerender);
    var analysisBtn = body.querySelector('[data-detail-analysis]');
    if (analysisBtn) {
      analysisBtn.addEventListener('click', function () { D.ui.analysis.open(task.id, 'detail'); });
    }
    D.nav.show('detail');
  }

  function onTick(now) {
    var app = D.app, logic = D.logic;
    var task = app.tasks.filter(function (x) { return x.id === currentId; })[0];
    if (!task) return;
    var totalMs = logic.taskTotalMs(app.time, task.id, now);
    Array.prototype.forEach.call(document.querySelectorAll('[data-detail-time]'), function (el) {
      if (el.getAttribute('data-detail-time') === task.id) el.textContent = logic.formatDuration(totalMs);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-detail-period-time]'), function (el) {
      if (el.getAttribute('data-detail-period-time') === task.id) {
        el.textContent = logic.formatDuration(totalFor(task, now));
      }
    });
  }

  D.ui.detail = {
    open: function (id) { render(id); },
    render: render,
    onTick: onTick
  };
})(window);
