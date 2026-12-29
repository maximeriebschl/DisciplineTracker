(function (root) {
  'use strict';

  var D = root.DT;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pctClass(p) { return p >= 80 ? 'g' : p >= 50 ? 'o' : 'r'; }
  function shortDate(ds) {
    return D.logic.parse(ds).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
  }

  function amountSliderHtml(task, deadline, val) {
    if (!(task.amount > 0)) return '';
    var pct = Math.round(val / task.amount * 100);
    return '<div class="qty-head"><span class="qty-val" data-qty="' + esc(task.id) + '">' +
      val + ' / ' + task.amount + ' ' + esc(task.unit || '') + '</span></div>' +
      '<input type="range" class="qty-slider" min="0" max="' + task.amount + '" step="1" value="' + val +
      '" data-slider="' + esc(task.id) + '" data-deadline="' + esc(deadline) + '" style="--pct:' + pct + '%" aria-label="Progress">';
  }

  function bindSlider(container, task, deadline, onChange) {
    var sl = container.querySelector('[data-slider]');
    if (!sl) return;
    sl.addEventListener('input', function () {
      var v = +sl.value;
      D.app.done[D.logic.doneKey(task.id, deadline)] = v;
      var pct = task.amount > 0 ? Math.round(v / task.amount * 100) : 0;
      sl.style.setProperty('--pct', pct + '%');
      var label = container.querySelector('[data-qty="' + task.id + '"]');
      if (label) label.textContent = v + ' / ' + task.amount + ' ' + (task.unit || '');
    });
    sl.addEventListener('change', function () {
      onChange(+sl.value);
    });
  }

  function deleteControlHtml() {
    return '<button class="btn btn-ghost" data-delete-task>DELETE TASK</button>' +
      '<div class="confirm-box hidden" data-delete-confirm>' +
      '<div class="confirm-text">Delete this task with all its progress and time entries? This cannot be undone.</div>' +
      '<div class="row2">' +
      '<button class="btn btn-ghost" data-delete-cancel>CANCEL</button>' +
      '<button class="btn btn-primary" data-delete-confirm-btn>DELETE</button>' +
      '</div></div>';
  }

  function bindDelete(container, onConfirm) {
    var openBtn = container.querySelector('[data-delete-task]');
    var box = container.querySelector('[data-delete-confirm]');
    if (!openBtn || !box) return;
    openBtn.addEventListener('click', function () { box.classList.remove('hidden'); });
    box.querySelector('[data-delete-cancel]').addEventListener('click', function () { box.classList.add('hidden'); });
    box.querySelector('[data-delete-confirm-btn]').addEventListener('click', function () { onConfirm(); });
  }

  D.ui = D.ui || {};
  D.ui.dom = {
    $: $, esc: esc, pctClass: pctClass, shortDate: shortDate,
    amountSliderHtml: amountSliderHtml, bindSlider: bindSlider,
    deleteControlHtml: deleteControlHtml, bindDelete: bindDelete
  };
})(window);
