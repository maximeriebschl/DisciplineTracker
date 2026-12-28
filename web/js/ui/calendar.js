(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$, pctClass = D.ui.dom.pctClass;

  function render() {
    var app = D.app, logic = D.logic;
    var md = logic.monthDays(app.viewMonth), t = D.today(), grid = $('cal-grid');
    var names = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    $('cal-title').textContent = names[md.m] + ' ' + md.y;
    var html = '';
    for (var i = 0; i < md.offset; i++) html += '<div class="day empty"></div>';
    for (var d = 1; d <= md.dim; d++) {
      var dateStr = md.y + '-' + logic.pad(md.m + 1) + '-' + logic.pad(d);
      var st = logic.dayPct(app.tasks, app.done, dateStr);
      var cls = 'day';
      if (dateStr === t) cls += ' today';
      if (st.pct < 0) cls += ' no-tasks';
      else if (st.dn === st.due) cls += ' done';
      var pctTxt = st.pct < 0 ? '—' : st.pct + '%';
      html += '<div class="' + cls + '" data-date="' + dateStr + '"><div class="num">' + d + '</div><div class="pct ' + (st.pct < 0 ? '' : pctClass(st.pct)) + '">' + pctTxt + '</div></div>';
    }
    grid.innerHTML = html;
    Array.prototype.forEach.call(grid.children, function (el) {
      if (el.classList.contains('empty')) return;
      el.addEventListener('click', function () { D.nav.openDay(el.getAttribute('data-date')); });
    });
  }

  function shiftMonth(n) {
    var app = D.app, logic = D.logic;
    var md = logic.monthDays(app.viewMonth);
    var d = new Date(md.y, md.m + n, 1);
    app.viewMonth = logic.fmt(d).slice(0, 7);
    D.persist();
    render();
  }

  D.ui.calendar = { render: render, shiftMonth: shiftMonth };
})(window);
