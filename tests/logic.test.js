'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../web/js/logic.js');

test('date helpers parse and format local dates', () => {
  assert.equal(logic.fmt(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(logic.dayDiff('2026-01-01', '2026-01-10'), 9);
  assert.equal(logic.parse('2026-02-28').getMonth(), 1);
});

test('isDue supports once, daily, weekly, monthly and interval', () => {
  const once = { repeat: 'once', startDate: '2026-03-10', endDate: '', interval: 1 };
  assert.equal(logic.isDue(once, '2026-03-10'), true);
  assert.equal(logic.isDue(once, '2026-03-11'), false);

  const daily = { repeat: 'daily', startDate: '2026-03-10', endDate: '', interval: 1 };
  assert.equal(logic.isDue(daily, '2026-03-11'), true);
  assert.equal(logic.isDue(daily, '2026-03-09'), false);

  const weekly = { repeat: 'weekly', startDate: '2026-03-10', endDate: '', interval: 1 };
  assert.equal(logic.isDue(weekly, '2026-03-17'), true);
  assert.equal(logic.isDue(weekly, '2026-03-18'), false);

  const monthly = { repeat: 'monthly', startDate: '2026-03-10', endDate: '', interval: 1 };
  assert.equal(logic.isDue(monthly, '2026-04-10'), true);
  assert.equal(logic.isDue(monthly, '2026-04-11'), false);

  const interval = { repeat: 'interval', startDate: '2026-03-10', endDate: '', interval: 3 };
  assert.equal(logic.isDue(interval, '2026-03-13'), true);
  assert.equal(logic.isDue(interval, '2026-03-14'), false);
});

test('nextDueDate respects endDate', () => {
  const task = { repeat: 'daily', startDate: '2026-03-10', endDate: '2026-03-12', interval: 1 };
  assert.equal(logic.nextDueDate(task, '2026-03-10'), '2026-03-10');
  assert.equal(logic.nextDueDate(task, '2026-03-13'), null);
});

test('toggleDone keeps defaultDone tasks checked unless explicitly broken', () => {
  const task = { id: 't1', repeat: 'daily', defaultDone: true, amount: 0 };
  const done = {};
  assert.equal(logic.isDone(task, '2026-03-10', done), true);
  logic.toggleDone(task, '2026-03-10', done);
  assert.equal(logic.isDone(task, '2026-03-10', done), false);
  logic.toggleDone(task, '2026-03-10', done);
  assert.equal(logic.isDone(task, '2026-03-10', done), true);
});

test('progressValue and dayPct handle quantified tasks', () => {
  const task = { id: 't2', repeat: 'daily', startDate: '2026-03-10', endDate: '', interval: 1, defaultDone: false, amount: 20, unit: 'pages' };
  const done = { 't2|2026-03-10': 10 };
  assert.equal(logic.progressValue(task, '2026-03-10', done), 10);
  assert.equal(logic.isDone(task, '2026-03-10', done), false);
  assert.equal(logic.taskProgress(task, '2026-03-10', done), 0.5);
  const st = logic.dayPct([task], done, '2026-03-10');
  assert.equal(st.due, 1);
  assert.equal(st.pct, 50);
});
