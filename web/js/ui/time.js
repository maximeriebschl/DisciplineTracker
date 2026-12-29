(function (root) {
  'use strict';

  var D = root.DT;

  function timerButtonHtml(task, app) {
    var logic = D.logic, esc = D.ui.dom.esc;
    var running = logic.runningEntry(app.time);
    if (running && running.taskId === task.id) {
      return '<button class="timer-btn running" data-timer="' + esc(task.id) + '">STOP <span class="timer-clock" data-start="' + running.start + '">' + logic.formatClock(Date.now() - running.start) + '</span></button>';
    }
    return '<button class="timer-btn" data-timer="' + esc(task.id) + '">START</button>';
  }

  function entriesListHtml(taskId, app, now) {
    var logic = D.logic, esc = D.ui.dom.esc;
    var list = app.time.filter(function (e) { return e.taskId === taskId; });
    if (!list.length) return '<div class="empty-state" style="padding:14px">No time entries yet</div>';
    list.sort(function (a, b) {
      var ta = a.manual ? logic.parse(a.date).getTime() : a.start;
      var tb = b.manual ? logic.parse(b.date).getTime() : b.start;
      return tb - ta;
    });
    return list.map(function (e) {
      var dur;
      if (logic.isRunningEntry(e)) {
        dur = '<span class="timer-clock" data-start="' + e.start + '">' + logic.formatClock(now - e.start) + '</span>';
      } else {
        dur = logic.formatDuration(logic.entryDurationMs(e, now));
      }
      return '<div class="entry-row">' +
        '<div class="entry-info">' +
        '<div class="entry-date">' + logic.entryDate(e) + ' · ' + (e.manual ? 'MANUAL' : 'TIMER') + (logic.isRunningEntry(e) ? ' · RUNNING' : '') + '</div>' +
        '<div class="entry-dur">' + dur + '</div>' +
        '</div>' +
        '<button class="del-btn" data-del-entry="' + esc(e.id) + '" aria-label="Delete time entry"><span class="del-circle">&#215;</span></button>' +
        '</div>';
    }).join('');
  }

  function manualFormHtml(taskId, today) {
    var esc = D.ui.dom.esc;
    return '<div class="manual-form" data-manual-form="' + esc(taskId) + '">' +
      '<input type="number" class="manual-min" min="1" step="1" inputmode="numeric" placeholder="Minutes" aria-label="Minutes">' +
      '<input type="date" class="manual-date" value="' + today + '" aria-label="Date">' +
      '<button class="btn-mini" data-manual-add="' + esc(taskId) + '">ADD</button>' +
      '<div class="manual-msg"></div>' +
      '</div>';
  }

  function bindTimerButtons(container, app, rerender) {
    var logic = D.logic;
    Array.prototype.forEach.call(container.querySelectorAll('[data-timer]'), function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = el.getAttribute('data-timer');
        var running = logic.runningEntry(app.time);
        if (running && running.taskId === id) {
          app.time = logic.stopTimer(app.time, id, Date.now());
        } else {
          app.time = logic.startTimer(app.time, id, Date.now(), D.storage.uid());
        }
        D.persist();
        rerender();
      });
    });
  }

  function bindEntryDelete(container, app, rerender) {
    var logic = D.logic;
    Array.prototype.forEach.call(container.querySelectorAll('[data-del-entry]'), function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        app.time = logic.deleteTimeEntry(app.time, el.getAttribute('data-del-entry'));
        D.persist();
        rerender();
      });
    });
  }

  function bindManualForms(container, app, rerender) {
    var logic = D.logic;
    Array.prototype.forEach.call(container.querySelectorAll('[data-manual-add]'), function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var taskId = el.getAttribute('data-manual-add');
        var form = el.closest('.manual-form');
        var minInput = form.querySelector('.manual-min');
        var dateInput = form.querySelector('.manual-date');
        var msg = form.querySelector('.manual-msg');
        var minutes = parseInt(minInput.value, 10);
        var date = dateInput.value;
        if (!(minutes > 0) || Math.floor(minutes) !== minutes) {
          msg.textContent = 'Enter minutes greater than 0';
          return;
        }
        if (!logic.isValidDate(date)) {
          msg.textContent = 'Choose a valid date';
          return;
        }
        app.time = logic.addManualEntry(app.time, taskId, date, minutes, D.storage.uid());
        D.persist();
        rerender();
      });
    });
  }

  function bindAll(container, app, rerender) {
    bindTimerButtons(container, app, rerender);
    bindEntryDelete(container, app, rerender);
    bindManualForms(container, app, rerender);
  }

  function refreshLive(now) {
    var logic = D.logic;
    Array.prototype.forEach.call(document.querySelectorAll('.timer-clock[data-start]'), function (el) {
      el.textContent = logic.formatClock(now - Number(el.getAttribute('data-start')));
    });
  }

  D.ui.time = {
    timerButtonHtml: timerButtonHtml,
    entriesListHtml: entriesListHtml,
    manualFormHtml: manualFormHtml,
    bindAll: bindAll,
    refreshLive: refreshLive
  };
})(window);
