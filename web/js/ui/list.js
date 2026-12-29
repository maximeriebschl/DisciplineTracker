(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var doneOpen = false;

  function deleteTask(id) {
    var app = D.app;
    app.tasks = app.tasks.filter(function (x) { return x.id !== id; });
    Object.keys(app.done).forEach(function (k) { if (k.indexOf(id + '|') === 0) delete app.done[k]; });
    app.time = app.time.filter(function (e) { return e.taskId !== id; });
    D.persist();
    render();
  }

  function toggleOnce(task, now) {
    var app = D.app, logic = D.logic;
    var wasDone = logic.isPeriodDone(task, task.deadline, app.done);
    logic.toggleDone(task, task.deadline, app.done);
    var nowDone = logic.isPeriodDone(task, task.deadline, app.done);
    if (nowDone && !wasDone) task.completedAt = now;
    if (!nowDone) delete task.completedAt;
    D.persist();
  }

  function renderCard(item, app, today, now) {
    var logic = D.logic, esc = D.ui.dom.esc;
    var task = item.task;
    var isRecurring = task.repeat !== 'once';
    var period = isRecurring
      ? logic.currentPeriod(task, today)
      : { k: 1, start: task.createdAt || task.deadline, deadline: task.deadline };
    var done = item.status !== 'open';
    var deadline = period ? period.deadline : null;
    var timeMs = period
      ? logic.periodTimeMs(app.time, task, period, now)
      : logic.taskTotalMs(app.time, task.id, now);

    var html = '<div class="task-card' + (done ? ' done' : '') + (item.status === 'ended' ? ' ended' : '') + '" data-id="' + esc(task.id) + '">' +
      '<div class="task-row">';
    if (period) {
      html += '<button class="task-check' + (done ? ' checked' : '') + '" data-check="' + esc(task.id) + '" aria-label="Toggle done"><span class="box">' + (done ? '&#10003;' : '') + '</span></button>';
    } else {
      html += '<span class="task-check-spacer" aria-hidden="true"></span>';
    }
    html += '<div class="task-main" data-open="' + esc(task.id) + '">' +
      '<div class="name">' + esc(task.name) + '</div>' +
      '<div class="task-sub">' +
        '<span class="rem rem-' + item.color + '" data-rem="' + esc(task.id) + '">' + esc(item.text) + '</span>' +
        (period && task.amount > 0
          ? '<span class="task-amt">' + logic.periodAmount(task, deadline, app.done) + '/' + task.amount + ' ' + esc(task.unit || '') + '</span>'
          : '') +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="task-foot">' +
        '<span class="task-time"><span class="time-val" data-time-val="' + esc(task.id) + '">' + logic.formatDuration(timeMs) + '</span></span>' +
        (period ? D.ui.time.timerButtonHtml(task, app) : '') +
      '</div>' +
      '</div>';
    return html;
  }

  function render() {
    var app = D.app, logic = D.logic;
    var today = D.today();
    var now = Date.now();
    var lists = logic.sortTasks(app.tasks, app.done, today, now);

    var html = '';
    if (!app.tasks.length) {
      html += '<div class="empty-state">No tasks yet.<br>Tap + to create one.</div>';
    } else {
      if (lists.open.length) {
        html += lists.open.map(function (item) { return renderCard(item, app, today, now); }).join('');
      } else {
        html += '<div class="empty-state">No open tasks.</div>';
      }
      if (lists.done.length) {
        html += '<button class="done-toggle" id="done-toggle" aria-expanded="' + (doneOpen ? 'true' : 'false') + '">' +
          '<span>DONE (' + lists.done.length + ')</span><span class="chev">' + (doneOpen ? '&#9662;' : '&#9656;') + '</span></button>' +
          '<div id="done-list"' + (doneOpen ? '' : ' class="hidden"') + '>' +
          lists.done.map(function (item) { return renderCard(item, app, today, now); }).join('') +
          '</div>';
      }
    }
    var box = $('list-body');
    box.innerHTML = html;

    var overdue = lists.open.filter(function (x) { return x.color === 'overdue'; }).length;
    $('header-sub').textContent = lists.open.length
      ? lists.open.length + ' open' + (overdue ? ' · ' + overdue + ' overdue' : '')
      : 'Stay on track';

    var toggle = $('done-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        doneOpen = !doneOpen;
        render();
      });
    }

    Array.prototype.forEach.call(box.querySelectorAll('[data-check]'), function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = el.getAttribute('data-check');
        var task = app.tasks.filter(function (x) { return x.id === id; })[0];
        if (!task) return;
        if (task.repeat === 'once') toggleOnce(task, Date.now());
        else {
          var p = logic.currentPeriod(task, D.today());
          if (p) logic.toggleDone(task, p.deadline, app.done);
          D.persist();
        }
        render();
      });
    });

    Array.prototype.forEach.call(box.querySelectorAll('[data-open]'), function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-open');
        var task = app.tasks.filter(function (x) { return x.id === id; })[0];
        if (!task) return;
        if (task.repeat === 'once') D.ui.detail.open(id);
        else D.ui.analysis.open(id, 'list');
      });
    });

    D.ui.time.bindAll(box, app, render);

    D.nav.show('list');
  }

  function onTick(now) {
    var app = D.app, logic = D.logic, today = D.today();
    Array.prototype.forEach.call(document.querySelectorAll('[data-time-val]'), function (el) {
      var id = el.getAttribute('data-time-val');
      var task = app.tasks.filter(function (x) { return x.id === id; })[0];
      if (!task) return;
      var ms;
      if (task.repeat === 'once') ms = logic.taskTotalMs(app.time, task.id, now);
      else {
        var p = logic.currentPeriod(task, today);
        ms = p ? logic.periodTimeMs(app.time, task, p, now) : logic.taskTotalMs(app.time, task.id, now);
      }
      el.textContent = logic.formatDuration(ms);
    });
  }

  D.ui.list = { render: render, deleteTask: deleteTask, onTick: onTick };
})(window);
