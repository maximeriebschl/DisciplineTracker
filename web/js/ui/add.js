(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var form = { repeat: 'once', defaultDone: false };

  function syncChips() {
    Array.prototype.forEach.call($('f-repeat').children, function (c) {
      c.classList.toggle('on', c.getAttribute('data-v') === form.repeat);
    });
    Array.prototype.forEach.call($('f-default').children, function (c) {
      c.classList.toggle('on', c.getAttribute('data-v') === (form.defaultDone ? 'yes' : 'no'));
    });
    $('default-hint').textContent = form.defaultDone
      ? 'Stays checked — uncheck it only on days you slip.'
      : 'Check it off each day when you complete it.';
    $('interval-wrap').classList.toggle('hidden', form.repeat !== 'interval');
  }

  function resetForm(prefillDate) {
    var logic = D.logic;
    form.repeat = 'once';
    form.defaultDone = false;
    $('f-name').value = '';
    $('f-amount').value = '';
    $('f-unit').value = '';
    $('f-start').value = prefillDate || D.today();
    $('f-end').value = '';
    $('f-interval').value = 3;
    $('add-title').textContent = prefillDate ? 'TASK FOR ' + logic.parse(prefillDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase() : 'NEW TASK';
    $('add-hint').textContent = '';
    syncChips();
    D.nav.show('add');
  }

  function saveTask() {
    var app = D.app, logic = D.logic, storage = D.storage;
    var name = $('f-name').value.trim();
    if (!name) { $('add-hint').textContent = 'Enter a task name'; return; }
    var start = $('f-start').value || D.today();
    var end = $('f-end').value || '';
    if (end && end < start) { $('add-hint').textContent = 'End date is before start date'; return; }
    var interval = parseInt($('f-interval').value, 10) || 1;
    var amount = parseInt($('f-amount').value, 10) || 0;
    var unit = $('f-unit').value.trim();
    if (amount < 0) amount = 0;
    app.tasks.push({
      id: storage.uid(), name: name, repeat: form.repeat, startDate: start, endDate: end,
      interval: interval, defaultDone: form.defaultDone, amount: amount, unit: amount ? unit : ''
    });
    D.persist();
    if (app.selectedDate && form.repeat === 'once' && start === app.selectedDate) {
      D.nav.openDay(app.selectedDate);
    } else {
      D.nav.backToCalendar();
    }
  }

  function init() {
    Array.prototype.forEach.call($('f-repeat').children, function (c) {
      c.addEventListener('click', function () { form.repeat = c.getAttribute('data-v'); syncChips(); });
    });
    Array.prototype.forEach.call($('f-default').children, function (c) {
      c.addEventListener('click', function () { form.defaultDone = c.getAttribute('data-v') === 'yes'; syncChips(); });
    });
    $('save-task').addEventListener('click', saveTask);
    $('f-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveTask(); });
  }

  D.ui.add = { resetForm: resetForm, syncChips: syncChips, saveTask: saveTask, init: init };
})(window);
