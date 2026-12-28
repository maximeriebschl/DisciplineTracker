(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  function deleteTask(id) {
    var app = D.app;
    app.tasks = app.tasks.filter(function (x) { return x.id !== id; });
    Object.keys(app.done).forEach(function (k) { if (k.indexOf(id + '|') === 0) delete app.done[k]; });
    D.persist();
    render();
    D.ui.calendar.render();
  }

  function render() {
    var app = D.app, logic = D.logic;
    var esc = D.ui.dom.esc, shortDate = D.ui.dom.shortDate;
    var t = D.today();
    var list = app.tasks.slice().sort(function (a, b) {
      var na = logic.nextDueDate(a, t), nb = logic.nextDueDate(b, t);
      if (na === null && nb === null) return 0;
      if (na === null) return 1;
      if (nb === null) return -1;
      return na < nb ? -1 : na > nb ? 1 : 0;
    });
    var box = $('tasks-list');
    if (!list.length) {
      box.innerHTML = '<div class="empty-state">No tasks yet.<br>Tap below to create one.</div>';
    } else {
      box.innerHTML = list.map(function (task) {
        var badge, bcls;
        if (task.repeat === 'once') {
          var st = logic.onceStatus(task, app.done, Date.now());
          if (st === 'done' || st === 'late') { badge = st === 'late' ? 'LATE' : 'DONE'; bcls = 'none'; }
          else if (st === 'overdue') { badge = 'OVERDUE'; bcls = 'missed'; }
          else if (task.deadline === t) { badge = 'TODAY'; bcls = 'today'; }
          else { badge = shortDate(task.deadline); bcls = 'soon'; }
        } else {
          var nd = logic.nextDueDate(task, t);
          if (nd === null) { badge = 'ENDED'; bcls = 'none'; }
          else if (nd === t) { badge = 'TODAY'; bcls = 'today'; }
          else { badge = shortDate(nd); bcls = 'soon'; }
        }
        var rep = { once: 'ONCE', daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY', interval: 'EVERY ' + task.interval + 'D' }[task.repeat] || task.repeat;
        var range = shortDate(task.deadline) + (task.repeatUntil ? ' → ' + shortDate(task.repeatUntil) : '');
        var stays = task.defaultDone ? ' · STAYS ✓' : '';
        var qty = task.amount ? ' · ' + task.amount + ' ' + esc(task.unit || '') : '';
        return '<div class="task-row" style="cursor:default">' +
          '<div style="flex:1;min-width:0"><div class="name">' + esc(task.name) + '</div>' +
          '<div class="task-meta">' + rep + ' · ' + range + stays + qty + '</div></div>' +
          '<div class="due-badge ' + bcls + '">' + badge + '</div>' +
          '<div class="del-btn" data-id="' + task.id + '">&#215;</div></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.del-btn'), function (el) {
        el.addEventListener('click', function () { deleteTask(el.getAttribute('data-id')); });
      });
    }
    D.nav.show('tasks');
  }

  D.ui.tasks = { render: render, deleteTask: deleteTask };
})(window);
