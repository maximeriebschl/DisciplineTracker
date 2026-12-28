'use strict';

process.env.TZ = 'Europe/Berlin';

const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../web/js/logic.js');

test('date helpers parse and format local dates', () => {
  assert.equal(logic.fmt(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(logic.dayDiff('2026-01-01', '2026-01-10'), 9);
  assert.equal(logic.isValidDate('2026-02-28'), true);
  assert.equal(logic.isValidDate('2026-02-30'), false);
  assert.equal(logic.isValidDate('nope'), false);
});

test('calendar math survives daylight saving time changes', () => {
  // Europe/Berlin switches to summer time on 2026-03-29 and back on 2026-10-25.
  assert.equal(logic.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(logic.addDays('2026-10-24', 3), '2026-10-27');
  assert.equal(logic.dayDiff('2026-03-28', '2026-03-30'), 2);
  assert.equal(logic.dayDiff('2026-10-24', '2026-10-27'), 3);
  assert.equal(logic.deadlineFor({ repeat: 'daily', deadline: '2026-03-28' }, 3), '2026-03-30');
  assert.equal(logic.todayStr(new Date(2026, 2, 29, 12).getTime()), '2026-03-29');
});

test('monthly deadlines clamp to the end of shorter months without drift', () => {
  const task = { repeat: 'monthly', deadline: '2026-01-31', createdAt: '2026-01-01' };
  assert.deepEqual([1, 2, 3, 4, 5].map((k) => logic.deadlineFor(task, k)), [
    '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'
  ]);
  const leap = { repeat: 'monthly', deadline: '2024-01-31', createdAt: '2024-01-01' };
  assert.equal(logic.deadlineFor(leap, 2), '2024-02-29');
  assert.equal(logic.deadlineFor(leap, 3), '2024-03-31');
});

test('yearly deadlines handle leap day', () => {
  const task = { repeat: 'yearly', deadline: '2024-02-29', createdAt: '2024-02-29' };
  assert.deepEqual([1, 2, 3, 4, 5].map((k) => logic.deadlineFor(task, k)), [
    '2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'
  ]);
  const normal = { repeat: 'yearly', deadline: '2026-02-28', createdAt: '2026-02-28' };
  assert.equal(logic.deadlineFor(normal, 2), '2027-02-28');
});

test('interval deadlines are computed directly from the first deadline', () => {
  const task = { repeat: 'interval', deadline: '2026-01-01', interval: 3, createdAt: '2026-01-01' };
  assert.equal(logic.deadlineFor(task, 2), '2026-01-04');
  assert.equal(logic.deadlineFor(task, 3), '2026-01-07');
  assert.equal(logic.deadlineFor({ repeat: 'interval', deadline: '2026-01-01', interval: 1 }, 2), null);
  const bounded = { repeat: 'interval', deadline: '2026-01-01', interval: 3, repeatUntil: '2026-01-06' };
  assert.equal(logic.deadlineFor(bounded, 2), '2026-01-04');
  assert.equal(logic.deadlineFor(bounded, 3), null);
});

test('period boundaries and current period', () => {
  const daily = { repeat: 'daily', deadline: '2026-03-03', createdAt: '2026-03-01', repeatUntil: '2026-03-05' };
  assert.deepEqual(logic.periodInfo(daily, 1), { k: 1, start: '2026-03-01', deadline: '2026-03-03' });
  assert.deepEqual(logic.periodInfo(daily, 2), { k: 2, start: '2026-03-04', deadline: '2026-03-04' });
  assert.deepEqual(logic.periodInfo(daily, 3), { k: 3, start: '2026-03-05', deadline: '2026-03-05' });
  assert.equal(logic.periodInfo(daily, 4), null);
  assert.equal(logic.currentPeriod(daily, '2026-03-03').k, 1);
  assert.equal(logic.currentPeriod(daily, '2026-03-04').k, 2);
  assert.equal(logic.currentPeriod(daily, '2026-03-06'), null);

  const weekly = { repeat: 'weekly', deadline: '2026-03-10', createdAt: '2026-03-01' };
  assert.deepEqual(logic.periodInfo(weekly, 1), { k: 1, start: '2026-03-01', deadline: '2026-03-10' });
  assert.deepEqual(logic.periodInfo(weekly, 2), { k: 2, start: '2026-03-11', deadline: '2026-03-17' });
  assert.equal(logic.currentPeriod(weekly, '2026-03-12').k, 2);
  assert.equal(logic.periodsForTask(daily, '2026-03-04').length, 2);
});

test('done, defaultDone and amount progress work per period', () => {
  const habit = { id: 'h', repeat: 'daily', deadline: '2026-03-10', defaultDone: true, amount: 0 };
  const done = {};
  assert.equal(logic.isPeriodDone(habit, '2026-03-10', done), true);
  logic.toggleDone(habit, '2026-03-10', done);
  assert.equal(logic.isPeriodDone(habit, '2026-03-10', done), false);
  logic.toggleDone(habit, '2026-03-10', done);
  assert.equal(logic.isPeriodDone(habit, '2026-03-10', done), true);

  const amount = { id: 'a', repeat: 'daily', deadline: '2026-03-10', defaultDone: false, amount: 20 };
  done['a|2026-03-10'] = 10;
  assert.equal(logic.periodAmount(amount, '2026-03-10', done), 10);
  assert.equal(logic.isPeriodDone(amount, '2026-03-10', done), false);
  assert.equal(logic.periodProgress(amount, '2026-03-10', done), 0.5);
  logic.toggleDone(amount, '2026-03-10', done);
  assert.equal(logic.isPeriodDone(amount, '2026-03-10', done), true);
  logic.toggleDone(amount, '2026-03-10', done);
  assert.equal(logic.isPeriodDone(amount, '2026-03-10', done), false);
});

test('once task statuses: open, done, overdue and late', () => {
  const task = { id: 'o', repeat: 'once', deadline: '2026-03-10', defaultDone: false, amount: 0 };
  const nowOpen = new Date(2026, 2, 10, 12).getTime();
  const nowAfter = new Date(2026, 2, 11, 8).getTime();
  assert.equal(logic.onceStatus(task, {}, nowOpen), 'open');
  assert.equal(logic.onceStatus(task, {}, nowAfter), 'overdue');
  assert.equal(logic.onceStatus(task, { 'o|2026-03-10': true }, nowAfter), 'done');
  assert.equal(logic.onceStatus({ ...task, completedAt: new Date(2026, 2, 10, 23).getTime() }, { 'o|2026-03-10': true }, nowAfter), 'done');
  assert.equal(logic.onceStatus({ ...task, completedAt: new Date(2026, 2, 11, 0, 1).getTime() }, { 'o|2026-03-10': true }, nowAfter), 'late');
});

test('timer uses start timestamp, survives midnight and only one timer runs', () => {
  const start = new Date(2026, 2, 10, 23, 50, 0).getTime();
  let entries = logic.startTimer([], 't1', start, 'e1');
  const atMidnight = new Date(2026, 2, 11, 0, 0, 0).getTime();
  assert.equal(entries.length, 1);
  assert.equal(logic.entryDurationMs(entries[0], atMidnight), atMidnight - start);
  assert.equal(logic.entryDate(entries[0]), '2026-03-10');
  assert.equal(logic.runningEntry(entries).id, 'e1');

  const task = { id: 't1', repeat: 'daily', deadline: '2026-03-10', createdAt: '2026-03-10' };
  const p1 = logic.periodInfo(task, 1);
  const p2 = logic.periodInfo(task, 2);
  assert.equal(logic.periodTimeMs(entries, task, p1, atMidnight), atMidnight - start);
  assert.equal(logic.periodTimeMs(entries, task, p2, atMidnight), 0);

  const later = start + 25 * 60000;
  entries = logic.stopTimer(entries, 't1', later);
  assert.equal(logic.runningEntry(entries), null);
  assert.equal(logic.entryDurationMs(entries[0], later + 999999), 25 * 60000);
  assert.equal(logic.entryDate(entries[0]), '2026-03-10');

  entries = logic.startTimer(entries, 't2', later, 'e2');
  entries = logic.startTimer(entries, 't3', later + 60000, 'e3');
  assert.equal(logic.runningEntry(entries).id, 'e3');
  assert.equal(entries.find((e) => e.id === 'e2').end, later + 60000);

  let withManual = logic.addManualEntry(entries, 't1', '2026-03-10', 30, 'm1');
  assert.equal(logic.entryDurationMs(withManual.find((e) => e.id === 'm1'), 0), 30 * 60000);
  assert.equal(logic.entryDate(withManual.find((e) => e.id === 'm1')), '2026-03-10');
  withManual = logic.deleteTimeEntry(withManual, 'm1');
  assert.equal(withManual.some((e) => e.id === 'm1'), false);
});

test('v1 migration maps startDate, endDate and done entries', () => {
  const v1Tasks = [
    { id: 'a', name: 'Daily', repeat: 'daily', startDate: '2026-03-01', endDate: '2026-03-10', interval: 1, defaultDone: true, amount: 0, unit: '' },
    { id: 'b', name: 'Once', repeat: 'once', startDate: '2026-03-05', endDate: '', interval: 1, defaultDone: false, amount: 0, unit: '' },
    { id: 'c', name: 'Custom', repeat: 'interval', startDate: '2026-03-01', endDate: '', interval: 3, defaultDone: false, amount: 5, unit: 'x' }
  ];
  const v1Done = { 'a|2026-03-02': true, 'b|2026-03-05': true, 'c|2026-03-01': 5 };
  const mig = logic.migrateV1(v1Tasks, v1Done);
  assert.equal(mig.ok, true);
  assert.equal(mig.time.length, 0);
  assert.equal(mig.tasks[0].deadline, '2026-03-01');
  assert.equal(mig.tasks[0].repeatUntil, '2026-03-10');
  assert.equal(mig.tasks[0].createdAt, '2026-03-01');
  assert.equal(mig.tasks[1].repeatUntil, '');
  assert.equal(mig.tasks[1].defaultDone, false);
  assert.equal(mig.tasks[2].interval, 3);
  assert.equal(mig.tasks[2].amount, 5);
  assert.equal(mig.done['a|2026-03-02'], true);
  assert.equal(mig.done['b|2026-03-05'], true);
  assert.equal(logic.isPeriodDone(mig.tasks[0], '2026-03-02', mig.done), true);
  assert.equal(logic.findPeriodByDeadline(mig.tasks[0], '2026-03-02').k, 2);

  assert.equal(logic.migrateV1('broken', {}).ok, false);
  assert.equal(logic.migrateV1([{ id: 'x', name: 'X', repeat: 'daily', startDate: 'bad' }], {}).ok, false);
  assert.equal(logic.migrateV1([{ id: 'x', name: 'X', repeat: 'daily', startDate: '2026-01-01' }, { id: 'x', name: 'Y', repeat: 'daily', startDate: '2026-01-01' }], {}).ok, false);
  assert.equal(logic.migrateV1(v1Tasks, { 'a|2026-03-02': 'nope' }).ok, false);
});
