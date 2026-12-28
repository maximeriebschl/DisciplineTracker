(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  function paintSlider(sl, max) {
    var pct = max > 0 ? Math.round(+sl.value / max * 100) : 0;
    sl.style.background = 'linear-gradient(90deg,#ff7a35 0%,#ff7a35 ' + pct + '%,#1a2a3a ' + pct + '%,#1a2a3a 100%)';
  }

  function updateDayPct(dateStr) {
    var app = D.app, logic = D.logic;
    var st = logic.dayPct(app.tasks, app.done, dateStr);
    var pctEl = $('day-pct');
    pctEl.textContent = st.pct < 0 ? '—' : st.pct + '%';
    pctEl.className = 'day-pct' + (st.pct < 0 ? '' : ' ' + D.ui.dom.pctClass(st.pct));
    $('day-bar').style.width = (st.pct < 0 ? 0 : st.pct) + '%';
    $('header-sub').textContent = st.due ? logic.fmtNum(st.dn) + ' of ' + st.due + ' completed' : '';
  }

  function render(dateStr) {
    var app = D.app, logic = D.logic, esc = D.ui.dom.esc;
    app.selectedDate = dateStr;
    var d = logic.parse(dateStr);
    $('day-title').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase();
    var st = logic.dayPct(app.tasks, app.done, dateStr);
    var list = logic.dueOn(app.tasks, dateStr);
    var box = $('day-tasks');
    if (!list.length) {
      box.innerHTML = '<div class="empty-state">No tasks scheduled for this day.<br>Tap below to add one.</div>';
    } else {
      box.innerHTML = list.map(function (t) {
        var dn = logic.isDone(t, dateStr, app.done);
        if (t.amount) {
          var n = logic.progressValue(t, dateStr, app.done);
          return '<div class="task-row" style="cursor:default;flex-direction:column;align-items:stretch;gap:0">' +
            '<div class="qty-head"><div class="name">' + esc(t.name) + '</div>' +
            '<div class="qty-val" id="qv-' + t.id + '">' + n + ' / ' + t.amount + ' ' + esc(t.unit || '') + '</div></div>' +
            '<input type="range" class="qty-slider" min="0" max="' + t.amount + '" step="1" value="' + n + '" data-id="' + t.id + '"></div>';
        }
        return '<div class="task-row' + (dn ? ' checked' : '') + '" data-id="' + t.id + '">' +
          '<div class="box">' + (dn ? '&#10003;' : '') + '</div>' +
          '<div class="name">' + esc(t.name) + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.task-row[data-id]'), function (el) {
        el.addEventListener('click', function () {
          var id = el.getAttribute('data-id');
          var task = app.tasks.filter(function (x) { return x.id === id; })[0];
          logic.toggleDone(task, dateStr, app.done);
          D.persist();
          render(dateStr);
          D.ui.calendar.render();
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll('.qty-slider'), function (sl) {
        var id = sl.getAttribute('data-id');
        var task = app.tasks.filter(function (x) { return x.id === id; })[0];
        paintSlider(sl, task.amount);
        sl.addEventListener('input', function () {
          var v = +sl.value;
          app.done[logic.doneKey(id, dateStr)] = v;
          paintSlider(sl, task.amount);
          $('qv-' + id).textContent = v + ' / ' + task.amount + ' ' + (task.unit || '');
          updateDayPct(dateStr);
        });
        sl.addEventListener('change', function () {
          D.persist();
          D.ui.calendar.render();
        });
      });
    }
    var pctEl = $('day-pct');
    pctEl.textContent = st.pct < 0 ? '—' : st.pct + '%';
    pctEl.className = 'day-pct' + (st.pct < 0 ? '' : ' ' + D.ui.dom.pctClass(st.pct));
    $('day-bar').style.width = (st.pct < 0 ? 0 : st.pct) + '%';
    $('add-for-day').style.display = list.length ? 'none' : '';
    $('header-sub').textContent = st.due ? logic.fmtNum(st.dn) + ' of ' + st.due + ' completed' : '';
    D.nav.show('day');
  }

  D.ui.day = { render: render };
})(window);
