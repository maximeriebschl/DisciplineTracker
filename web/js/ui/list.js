(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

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

  function badgeFor(task, app, today, now) {
    var logic = D.logic, shortDate = D.ui.dom.shortDate;
    if (task.repeat === 'once') {
      var st = logic.onceStatus(task, app.done, now);
      if (st === 'late') return { text: 'LATE DONE', cls: 'missed' };
      if (st === 'done') return { text: 'DONE', cls: 'none' };
      if (st === 'overdue') return { text: 'OVERDUE', cls: 'missed' };
      if (task.deadline === today) return { text: 'TODAY', cls: 'today' };
      return { text: shortDate(task.deadline), cls: 'soon' };
    }
    var p = logic.currentPeriod(task, today);
    if (!p) return { text: 'ENDED', cls: 'none' };
    if (p.deadline === today) return { text: 'TODAY', cls: 'today' };
    return { text: shortDate(p.deadline), cls: 'soon' };
  }

  function taskMeta(task) {
    var logic = D.logic, esc = D.ui.dom.esc;
    var parts = [logic.repeatLabel(task)];
    if (task.defaultDone) parts.push('STAYS ✓');
    if (task.amount > 0) parts.push(task.amount + ' ' + esc(task.unit || ''));
    if (task.repeat !== 'once' && logic.isValidDate(task.repeatUntil)) parts.push('until ' + D.ui.dom.shortDate(task.repeatUntil));
    return parts.filter(Boolean).join(' · ');
  }

  function renderCard(task, app, today, now, doneSection) {
    var logic = D.logic, esc = D.ui.dom.esc;
    var isRecurring = task.repeat !== 'once';
    var period = isRecurring ? logic.currentPeriod(task, today) : { k: 1, start: task.createdAt || task.deadline, deadline: task.deadline };
    var deadline = period ? period.deadline : task.deadline;
    var done = period ? logic.isPeriodDone(task, deadline, app.done) : true;
    var b = badgeFor(task, app, today, now);
    var html = '<div class="task-card' + (done ? ' checked' : '') + '" data-id="' + esc(task.id) + '">' +
      '<div class="task-row">';
    if (period) {
      html += '<button class="task-check' + (done ? ' checked' : '') + '" data-check="' + esc(task.id) + '" aria-label="Toggle done">' + (done ? '&#10003;' : '') + '</button>';
    }
    html += '<div class="task-main" data-open="' + esc(task.id) + '">' +
      '<div class="name">' + esc(task.name) + '</div>' +
      '<div class="task-meta">' + taskMeta(task) + '</div></div>' +
      '<div class="due-badge ' + b.cls + '">' + b.text + '</div>' +
      '<button class="del-btn" data-del="' + esc(task.id) + '" aria-label="Delete task">&#215;</button>' +
      '</div>';
    if (period && task.amount > 0) {
      var val = logic.periodAmount(task, deadline, app.done);
      var pct = task.amount > 0 ? Math.round(val / task.amount * 100) : 0;
      html += '<div class="qty-row">' +
        '<input type="range" class="qty-slider" min="0" max="' + task.amount + '" step="1" value="' + val + '" data-slider="' + esc(task.id) + '" data-deadline="' + deadline + '" style="background:linear-gradient(90deg,#ff7a35 0%,#ff7a35 ' + pct + '%,#1a2a3a ' + pct + '%,#1a2a3a 100%)">' +
        '<div class="qty-val" data-qty="' + esc(task.id) + '">' + val + ' / ' + task.amount + ' ' + esc(task.unit || '') + '</div></div>';
    }
    var ms = period ? logic.periodTimeMs(app.time, task, period, now) : 0;
    html += '<div class="task-foot">' +
      '<div class="task-time"><span class="time-val" data-time-val="' + esc(task.id) + '">' + logic.formatDuration(ms) + '</span> <span class="time-cap">' + (isRecurring ? 'this period' : 'total') + '</span></div>' +
      (period ? D.ui.time.timerButtonHtml(task, app) : '') +
      '</div>';
    html += '</div>';
    return html;
  }

  function render() {
    var app = D.app, logic = D.logic;
    var today = D.today();
    var now = Date.now();

    var onceOpen = [], recurring = [], completed = [];
    app.tasks.forEach(function (task) {
      if (task.repeat === 'once') {
        var st = logic.onceStatus(task, app.done, now);
        if (st === 'done' || st === 'late') completed.push(task);
        else onceOpen.push(task);
      } else {
        if (logic.currentPeriod(task, today)) recurring.push(task);
        else completed.push(task);
      }
    });

    onceOpen.sort(function (a, b) {
      var ao = logic.onceStatus(a, app.done, now) === 'overdue' ? 0 : 1;
      var bo = logic.onceStatus(b, app.done, now) === 'overdue' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0;
    });
    recurring.sort(function (a, b) {
      var pa = logic.currentPeriod(a, today), pb = logic.currentPeriod(b, today);
      var da = pa ? pa.deadline : '9999-12-31', db = pb ? pb.deadline : '9999-12-31';
      return da < db ? -1 : da > db ? 1 : 0;
    });
    completed.sort(function (a, b) {
      var da = a.deadline, db = b.deadline;
      return da > db ? -1 : da < db ? 1 : 0;
    });

    var html = '';
    if (!app.tasks.length) {
      html += '<div class="empty-state">No tasks yet.<br>Tap + to create one.</div>';
    } else {
      html += '<div class="section-title">ONE-TIME</div>';
      html += onceOpen.length ? onceOpen.map(function (t) { return renderCard(t, app, today, now, false); }).join('') : '<div class="empty-state" style="padding:8px">No open one-time tasks</div>';
      html += '<div class="section-title">RECURRING</div>';
      html += recurring.length ? recurring.map(function (t) { return renderCard(t, app, today, now, false); }).join('') : '<div class="empty-state" style="padding:8px">No active recurring tasks</div>';
      if (completed.length) {
        html += '<div class="section-title">COMPLETED</div>';
        html += completed.map(function (t) { return renderCard(t, app, today, now, true); }).join('');
      }
    }
    var box = $('list-body');
    box.innerHTML = html;

    var overdue = onceOpen.filter(function (t) { return logic.onceStatus(t, app.done, now) === 'overdue'; }).length;
    var open = onceOpen.length + recurring.length;
    $('header-sub').textContent = open ? open + ' open' + (overdue ? ' · ' + overdue + ' overdue' : '') : 'Stay on track';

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

    Array.prototype.forEach.call(box.querySelectorAll('[data-slider]'), function (sl) {
      var id = sl.getAttribute('data-slider');
      var deadline = sl.getAttribute('data-deadline');
      var task = app.tasks.filter(function (x) { return x.id === id; })[0];
      if (!task) return;
      function paint() {
        var pct = task.amount > 0 ? Math.round(+sl.value / task.amount * 100) : 0;
        sl.style.background = 'linear-gradient(90deg,#ff7a35 0%,#ff7a35 ' + pct + '%,#1a2a3a ' + pct + '%,#1a2a3a 100%)';
      }
      sl.addEventListener('input', function () {
        var v = +sl.value;
        app.done[logic.doneKey(id, deadline)] = v;
        paint();
        var label = box.querySelector('[data-qty="' + id + '"]');
        if (label) label.textContent = v + ' / ' + task.amount + ' ' + (task.unit || '');
      });
      sl.addEventListener('change', function () {
        var v = +sl.value;
        if (task.repeat === 'once') {
          if (v >= task.amount) task.completedAt = task.completedAt || Date.now();
          else delete task.completedAt;
        }
        D.persist();
        render();
      });
    });

    Array.prototype.forEach.call(box.querySelectorAll('[data-del]'), function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        deleteTask(el.getAttribute('data-del'));
      });
    });

    Array.prototype.forEach.call(box.querySelectorAll('[data-open]'), function (el) {
      el.addEventListener('click', function () {
        D.ui.detail.open(el.getAttribute('data-open'));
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
      var p = task.repeat === 'once' ? null : logic.currentPeriod(task, today);
      el.textContent = logic.formatDuration(logic.periodTimeMs(app.time, task, p, now));
    });
  }

  D.ui.list = { render: render, deleteTask: deleteTask, onTick: onTick };
})(window);
