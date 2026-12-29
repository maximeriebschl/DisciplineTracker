(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var form = { repeat: 'once', defaultDone: false, moreOpen: false };

  function syncMore() {
    $('more-fields').classList.toggle('hidden', !form.moreOpen);
    $('more-toggle').setAttribute('aria-expanded', form.moreOpen ? 'true' : 'false');
    $('more-toggle').textContent = form.moreOpen ? 'LESS' : 'MORE';
  }

  function syncChips() {
    var recurring = form.repeat !== 'once';
    Array.prototype.forEach.call($('f-repeat').children, function (c) {
      c.classList.toggle('on', c.getAttribute('data-v') === form.repeat);
    });
    Array.prototype.forEach.call($('f-default').children, function (c) {
      c.classList.toggle('on', c.getAttribute('data-v') === (form.defaultDone ? 'yes' : 'no'));
    });
    $('default-hint').textContent = form.defaultDone
      ? 'Stays checked — uncheck it only for periods you miss.'
      : 'Check it off each period when you complete it.';
    $('interval-wrap').classList.toggle('hidden', form.repeat !== 'interval');
    $('default-wrap').classList.toggle('hidden', !recurring);
    $('repeat-until-wrap').classList.toggle('hidden', !recurring);
  }

  function resetForm() {
    form.repeat = 'once';
    form.defaultDone = false;
    form.moreOpen = false;
    $('f-name').value = '';
    $('f-amount').value = '';
    $('f-unit').value = '';
    $('f-deadline').value = D.today();
    $('f-repeat-until').value = '';
    $('f-interval').value = 3;
    $('add-title').textContent = 'NEW TASK';
    $('add-hint').textContent = '';
    syncChips();
    syncMore();
    D.nav.show('add');
  }

  function saveTask() {
    var app = D.app, logic = D.logic, storage = D.storage;
    if (app.readOnly) { $('add-hint').textContent = 'Data is read-only because stored data could not be loaded.'; return; }
    var name = $('f-name').value.trim();
    if (!name) { $('add-hint').textContent = 'Enter a task name'; return; }
    var deadline = $('f-deadline').value;
    if (!logic.isValidDate(deadline)) { $('add-hint').textContent = 'Choose a deadline'; return; }
    var recurring = form.repeat !== 'once';
    var repeatUntil = recurring ? ($('f-repeat-until').value || '') : '';
    if (repeatUntil) {
      if (!logic.isValidDate(repeatUntil)) { $('add-hint').textContent = 'Repeat until is not a valid date'; return; }
      if (repeatUntil < deadline) { $('add-hint').textContent = 'Repeat until is before the deadline'; return; }
    }
    var interval = 1;
    if (form.repeat === 'interval') {
      interval = parseInt($('f-interval').value, 10);
      if (!(interval >= 2)) { $('add-hint').textContent = 'Interval must be at least 2 days'; return; }
    }
    var amount = parseInt($('f-amount').value, 10) || 0;
    var unit = $('f-unit').value.trim();
    if (amount < 0) amount = 0;
    app.tasks.push({
      id: storage.uid(), name: name, repeat: form.repeat, deadline: deadline,
      repeatUntil: repeatUntil, interval: interval, defaultDone: recurring ? form.defaultDone : false,
      amount: amount, unit: amount ? unit : '', createdAt: D.today()
    });
    D.persist();
    D.nav.backToList();
  }

  function init() {
    Array.prototype.forEach.call($('f-repeat').children, function (c) {
      c.addEventListener('click', function () { form.repeat = c.getAttribute('data-v'); syncChips(); });
    });
    Array.prototype.forEach.call($('f-default').children, function (c) {
      c.addEventListener('click', function () { form.defaultDone = c.getAttribute('data-v') === 'yes'; syncChips(); });
    });
    $('save-task').addEventListener('click', saveTask);
    $('more-toggle').addEventListener('click', function () {
      form.moreOpen = !form.moreOpen;
      syncMore();
    });
    $('f-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveTask(); });
  }

  D.ui.add = { resetForm: resetForm, syncChips: syncChips, saveTask: saveTask, init: init };
})(window);
