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

test('analysis counts the running period only when done or expired', () => {
  const task = { id: 'a', repeat: 'daily', deadline: '2026-03-01', createdAt: '2026-03-01', interval: 1, amount: 0, defaultDone: false };
  const done = { 'a|2026-03-01': true, 'a|2026-03-03': true };
  const now = new Date(2026, 2, 4, 12).getTime();
  const a = logic.analyzeTask(task, done, [], '2026-03-04', now);
  assert.equal(a.history.length, 4);
  assert.deepEqual(a.history.map((x) => x.status), ['done', 'missed', 'done', 'running']);
  assert.equal(a.countedCount, 3);
  assert.equal(a.completedCount, 2);
  assert.equal(a.rate, 67);
  assert.equal(a.currentStreak, 1);
  assert.equal(a.longestStreak, 1);
  assert.equal(a.history[3].counted, false);
  assert.equal(a.currentPeriod.deadline, '2026-03-04');

  logic.toggleDone(task, '2026-03-04', done);
  const b = logic.analyzeTask(task, done, [], '2026-03-04', now);
  assert.equal(b.countedCount, 4);
  assert.equal(b.rate, 75);
  assert.equal(b.currentStreak, 2);
  assert.equal(b.longestStreak, 2);
  assert.equal(b.history[3].status, 'done');

  // Next day the unchecked period expires and breaks the streak.
  const c = logic.analyzeTask(task, { 'a|2026-03-01': true, 'a|2026-03-03': true }, [], '2026-03-05', now);
  assert.deepEqual(c.history.map((x) => x.status), ['done', 'missed', 'done', 'missed', 'running']);
  assert.equal(c.countedCount, 4);
  assert.equal(c.completedCount, 2);
  assert.equal(c.rate, 50);
  assert.equal(c.currentStreak, 0);
  assert.equal(c.longestStreak, 1);
});

test('analysis respects defaultDone and keeps chart to the last 12 periods', () => {
  const habit = { id: 'd', repeat: 'daily', deadline: '2026-03-01', createdAt: '2026-03-01', defaultDone: true, amount: 0 };
  const a = logic.analyzeTask(habit, { 'd|2026-03-02': false }, [], '2026-03-04', new Date(2026, 2, 4, 12).getTime());
  assert.deepEqual(a.history.map((x) => x.status), ['done', 'missed', 'done', 'done']);
  assert.equal(a.rate, 75);
  assert.equal(a.currentStreak, 2);
  assert.equal(a.longestStreak, 2);

  const longTask = { id: 'l', repeat: 'daily', deadline: '2026-03-01', createdAt: '2026-03-01', defaultDone: false, amount: 0 };
  const b = logic.analyzeTask(longTask, {}, [], '2026-03-14', new Date(2026, 2, 14, 12).getTime());
  assert.equal(b.history.length, 14);
  assert.equal(b.chart.length, 12);
  assert.equal(b.chart[0].k, 3);
  assert.equal(b.chart[11].k, 14);
});

test('analysis averages time per completed period and amount per counted period', () => {
  const task = { id: 'r', repeat: 'daily', deadline: '2026-03-01', createdAt: '2026-03-01', amount: 20, unit: 'pages', defaultDone: false };
  const done = { 'r|2026-03-01': 20, 'r|2026-03-03': 20, 'r|2026-03-04': 10 };
  const entries = [
    { id: 'm1', taskId: 'r', date: '2026-03-01', minutes: 20, manual: true },
    { id: 'm2', taskId: 'r', date: '2026-03-02', minutes: 30, manual: true },
    { id: 'e3', taskId: 'r', start: new Date(2026, 2, 3, 10, 0).getTime(), end: new Date(2026, 2, 3, 10, 10).getTime() },
    { id: 'm4', taskId: 'r', date: '2026-03-04', minutes: 5, manual: true },
    { id: 'x', taskId: 'other', date: '2026-03-01', minutes: 99, manual: true }
  ];
  const now = new Date(2026, 2, 4, 15).getTime();
  const a = logic.analyzeTask(task, done, entries, '2026-03-04', now);
  assert.equal(a.totalMs, 65 * 60000);
  assert.equal(a.currentTimeMs, 5 * 60000);
  // Completed periods are k1 and k3: (20 + 10) / 2 minutes.
  assert.equal(a.avgPerCompletedPeriodMs, 15 * 60000);
  assert.deepEqual(a.history.map((x) => x.timeMs / 60000), [20, 30, 10, 5]);
  // Counted periods are k1..k3 (current k4 has 10/20 and is still running).
  assert.ok(Math.abs(a.avgAmountPerPeriod - 40 / 3) < 1e-9);

  logic.toggleDone(task, '2026-03-04', done);
  const b = logic.analyzeTask(task, done, entries, '2026-03-04', now);
  assert.equal(b.countedCount, 4);
  assert.equal(b.avgAmountPerPeriod, 15);
  assert.equal(b.avgPerCompletedPeriodMs, (20 + 10 + 5) / 3 * 60000);
});

test('recurring overview pools rate and reports best streak and total time', () => {
  const a = { id: 'a', repeat: 'daily', deadline: '2026-03-01', createdAt: '2026-03-01', defaultDone: false, amount: 0 };
  const b = { id: 'b', repeat: 'weekly', deadline: '2026-03-03', createdAt: '2026-03-01', defaultDone: false, amount: 0 };
  const once = { id: 'o', repeat: 'once', deadline: '2026-03-03', createdAt: '2026-03-01', defaultDone: false, amount: 0 };
  const done = { 'a|2026-03-01': true, 'a|2026-03-02': true, 'a|2026-03-03': true };
  const entries = [
    { id: '1', taskId: 'a', date: '2026-03-01', minutes: 10, manual: true },
    { id: '2', taskId: 'b', date: '2026-03-02', minutes: 5, manual: true },
    { id: '3', taskId: 'o', date: '2026-03-02', minutes: 7, manual: true }
  ];
  const ov = logic.recurringOverview([a, b, once], done, entries, '2026-03-04', new Date(2026, 2, 4, 12).getTime());
  assert.equal(ov.rows.length, 2);
  assert.equal(ov.countedCount, 4);
  assert.equal(ov.completedCount, 3);
  assert.equal(ov.rate, 75);
  assert.equal(ov.streak, 3);
  assert.equal(ov.totalMs, 15 * 60000);
  assert.equal(logic.analyzeTask(once, done, entries, '2026-03-04', Date.now()), null);
});

test('export and validated import round-trip all data', () => {
  const tasks = [
    { id: 'a', name: 'Daily', repeat: 'daily', deadline: '2026-03-01', repeatUntil: '', interval: 1, defaultDone: false, amount: 0, unit: '', createdAt: '2026-03-01' },
    { id: 'b', name: 'Once', repeat: 'once', deadline: '2026-03-05', repeatUntil: '', interval: 1, defaultDone: false, amount: 20, unit: 'pages', createdAt: '2026-03-01', completedAt: 1772670000000 }
  ];
  const done = { 'a|2026-03-01': true, 'b|2026-03-05': 20 };
  const time = [
    { id: 't1', taskId: 'a', date: '2026-03-01', minutes: 25, manual: true },
    { id: 't2', taskId: 'b', start: 1772670000000, end: 1772673600000 },
    { id: 't3', taskId: 'a', start: 1772673600000, end: null }
  ];
  const exported = logic.buildExportData(tasks, done, time, Date.UTC(2026, 2, 10));
  assert.equal(exported.app, 'DisciplineTracker');
  assert.equal(exported.version, 2);
  assert.equal(exported.exportedAt, '2026-03-10T00:00:00.000Z');
  const parsed = logic.parseImportText(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.data.tasks, tasks);
  assert.deepEqual(parsed.data.done, done);
  assert.deepEqual(parsed.data.time, time);

  // Migrated v1 data also round-trips through export/import.
  const mig = logic.migrateV1(
    [{ id: 'm', name: 'Legacy', repeat: 'interval', startDate: '2026-01-01', endDate: '2026-03-01', interval: 3, defaultDone: true, amount: 5, unit: 'x' }],
    { 'm|2026-01-04': 5 }
  );
  assert.equal(mig.ok, true);
  const migRound = logic.parseImportText(JSON.stringify(logic.buildExportData(mig.tasks, mig.done, mig.time, 0)));
  assert.equal(migRound.ok, true);
  assert.equal(migRound.data.tasks[0].deadline, '2026-01-01');
  assert.equal(migRound.data.done['m|2026-01-04'], 5);
});

test('defective import data is rejected with a reason', () => {
  const base = () => JSON.parse(JSON.stringify(logic.buildExportData(
    [{ id: 'a', name: 'Daily', repeat: 'daily', deadline: '2026-03-01', repeatUntil: '', interval: 1, defaultDone: false, amount: 0, unit: '', createdAt: '2026-03-01' }],
    { 'a|2026-03-01': true },
    [{ id: 'm1', taskId: 'a', date: '2026-03-01', minutes: 10, manual: true }],
    0
  )));
  const rejected = (mutate, label) => {
    const obj = base();
    mutate(obj);
    const res = logic.parseImportText(JSON.stringify(obj));
    assert.equal(res.ok, false, label);
    assert.ok(res.error && res.error.length > 0, label);
    assert.equal(res.data, undefined, label);
  };

  assert.equal(logic.parseImportText('').ok, false);
  assert.equal(logic.parseImportText('{not json').ok, false);
  assert.equal(logic.parseImportText('null').ok, false);
  rejected((o) => { o.app = 'Other'; }, 'wrong app');
  rejected((o) => { o.version = 1; }, 'wrong version');
  rejected((o) => { o.tasks = {}; }, 'tasks not array');
  rejected((o) => { o.done = []; }, 'done not object');
  rejected((o) => { o.time = {}; }, 'time not array');
  rejected((o) => { o.tasks[0].deadline = '2026-02-30'; }, 'invalid deadline');
  rejected((o) => { o.tasks[0].createdAt = 'nope'; }, 'invalid createdAt');
  rejected((o) => { o.tasks[0].repeat = 'hourly'; }, 'unknown repeat');
  rejected((o) => { o.tasks[0].name = '   '; }, 'blank name');
  rejected((o) => { o.tasks[0].amount = -1; }, 'negative amount');
  rejected((o) => { o.tasks[0].amount = 1.5; }, 'fractional amount');
  rejected((o) => { o.tasks.push({ ...o.tasks[0] }); }, 'duplicate task id');
  rejected((o) => { o.tasks[0].repeat = 'interval'; o.tasks[0].interval = 1; }, 'interval below 2');
  rejected((o) => { o.tasks[0].interval = 3; }, 'interval on daily task');
  rejected((o) => { o.tasks[0].repeatUntil = '2026-02-01'; o.tasks[0].repeat = 'daily'; }, 'repeatUntil before deadline');
  rejected((o) => { o.tasks[0].amount = 5; o.done['a|2026-03-01'] = 2.5; }, 'fractional done value');
  rejected((o) => { o.done['missing|2026-03-01'] = true; }, 'done for unknown task');
  rejected((o) => { o.done['a|bad-date'] = true; }, 'done with bad date');
  rejected((o) => { o.done['a|2026-03-02'] = 'yes'; }, 'done with bad value');
  rejected((o) => { o.time[0].minutes = 0; }, 'manual minutes zero');
  rejected((o) => { o.time[0].minutes = 2.5; }, 'manual minutes fractional');
  rejected((o) => { o.time[0].date = 'bad'; }, 'manual bad date');
  rejected((o) => { o.time[0].taskId = 'missing'; }, 'time for unknown task');
  rejected((o) => { o.time.push({ ...o.time[0] }); }, 'duplicate time id');
  rejected((o) => { o.time.push({ id: 't1', taskId: 'a', start: 2000, end: 1000 }); }, 'timer ends before start');
  rejected((o) => {
    o.time.push({ id: 't1', taskId: 'a', start: 1000, end: null });
    o.time.push({ id: 't2', taskId: 'a', start: 2000, end: null });
  }, 'two running timers');

  const tooBig = 'x'.repeat(logic.MAX_IMPORT_CHARS + 1);
  assert.equal(logic.parseImportText(tooBig).ok, false);
});

test('remaining time counts to the end of the local deadline day', () => {
  // 2026-03-29 is the DST switch day in Europe/Berlin (23 hours long).
  assert.equal(logic.deadlineEndMs('2026-03-29') - logic.deadlineEndMs('2026-03-28'), 23 * 3600000);
  assert.equal(logic.deadlineEndMs('2026-10-25') - logic.deadlineEndMs('2026-10-24'), 25 * 3600000);
  assert.equal(logic.deadlineEndMs('2026-03-10'), new Date(2026, 2, 10, 23, 59, 59, 999).getTime());
  assert.ok(Number.isNaN(logic.deadlineEndMs('2026-02-30')));
});

test('remaining time colours hit the 24 h, 3 day and overdue boundaries', () => {
  const end = new Date(2026, 2, 10, 23, 59, 59, 999).getTime();
  const H = 3600000, D = 24 * H;

  // Overdue: at, before and after the end of the deadline day.
  assert.equal(logic.remainingColor('2026-03-10', end), 'overdue');
  assert.equal(logic.formatRemaining('2026-03-10', end), 'overdue');
  assert.equal(logic.remainingColor('2026-03-10', end + 1), 'overdue');
  assert.equal(logic.remainingColor('2026-03-10', end + 5 * D), 'overdue');
  assert.equal(logic.remainingMs('2026-03-10', end + 1000), -1000);

  // Red: anything under 24 h left.
  assert.equal(logic.remainingColor('2026-03-10', end - 1), 'red');
  assert.equal(logic.formatRemaining('2026-03-10', end - 1), '1 min left');
  assert.equal(logic.remainingColor('2026-03-10', end - D + 1), 'red');
  assert.equal(logic.formatRemaining('2026-03-10', end - D + 1), '23 h left');
  assert.equal(logic.formatRemaining('2026-03-10', end - 5 * H - 30 * 60000), '5 h left');
  assert.equal(logic.remainingColor('2026-03-10', end - 5 * H - 30 * 60000), 'red');
  assert.equal(logic.formatRemaining('2026-03-10', end - 59 * 60000), '59 min left');

  // Orange: exactly 24 h up to just under 3 days left.
  assert.equal(logic.remainingColor('2026-03-10', end - D), 'orange');
  assert.equal(logic.formatRemaining('2026-03-10', end - D), '1 d left');
  assert.equal(logic.remainingColor('2026-03-10', end - 2 * D - H), 'orange');
  assert.equal(logic.formatRemaining('2026-03-10', end - 2 * D - H), '2 d left');
  assert.equal(logic.remainingColor('2026-03-10', end - 3 * D + 1), 'orange');
  assert.equal(logic.formatRemaining('2026-03-10', end - 3 * D + 1), '2 d left');

  // Green: 3 days or more left.
  assert.equal(logic.remainingColor('2026-03-10', end - 3 * D), 'green');
  assert.equal(logic.formatRemaining('2026-03-10', end - 3 * D), '3 d left');
  assert.equal(logic.remainingColor('2026-03-10', end - 10 * D), 'green');
  assert.equal(logic.formatRemaining('2026-03-10', end - 10 * D), '10 d left');

  const info = logic.remainingInfo('2026-03-10', end - D);
  assert.equal(info.color, 'orange');
  assert.equal(info.text, '1 d left');
  assert.equal(info.ms, D);
});

test('sortTasks orders one list by remaining time and splits off done tasks', () => {
  const now = new Date(2026, 2, 10, 12, 0, 0).getTime();
  const today = '2026-03-10';
  const tasks = [
    { id: 'green', name: 'Green', repeat: 'once', deadline: '2026-03-14', amount: 0, defaultDone: false, createdAt: today },
    { id: 'orange', name: 'Orange', repeat: 'once', deadline: '2026-03-12', amount: 0, defaultDone: false, createdAt: today },
    { id: 'today', name: 'Today', repeat: 'once', deadline: '2026-03-10', amount: 0, defaultDone: false, createdAt: today },
    { id: 'overdue', name: 'Overdue', repeat: 'once', deadline: '2026-03-09', amount: 0, defaultDone: false, createdAt: today },
    { id: 'daily', name: 'Daily', repeat: 'daily', deadline: '2026-03-08', createdAt: '2026-03-08', amount: 0, defaultDone: false },
    { id: 'dailyDone', name: 'Daily done', repeat: 'daily', deadline: '2026-03-10', createdAt: '2026-03-10', amount: 0, defaultDone: true },
    { id: 'onceDone', name: 'Once done', repeat: 'once', deadline: '2026-03-10', amount: 0, defaultDone: false, createdAt: today },
    { id: 'ended', name: 'Ended', repeat: 'daily', deadline: '2026-03-01', repeatUntil: '2026-03-05', createdAt: '2026-03-01', amount: 0, defaultDone: false }
  ];
  const done = { 'onceDone|2026-03-10': true };
  const list = logic.sortTasks(tasks, done, today, now);
  assert.deepEqual(list.open.map((x) => x.task.id), ['overdue', 'daily', 'today', 'orange', 'green']);
  assert.deepEqual(list.open.map((x) => x.text), [
    'overdue', '11 h left', '11 h left', '2 d left', '4 d left'
  ]);
  assert.deepEqual(list.open.map((x) => x.color), ['overdue', 'red', 'red', 'orange', 'green']);
  // Overdue once task and today's recurring period both count down to the local end of day.
  assert.equal(list.open[0].deadline, '2026-03-09');
  assert.equal(list.open[1].deadline, '2026-03-10');
  assert.equal(list.open[2].deadline, '2026-03-10');

  assert.deepEqual(list.done.map((x) => x.task.id), ['dailyDone', 'onceDone', 'ended']);
  assert.deepEqual(list.done.map((x) => x.status), ['done', 'done', 'ended']);
  assert.deepEqual(list.done.map((x) => x.text), ['done', 'done', 'ended']);
  assert.deepEqual(list.done.map((x) => x.color), ['done', 'done', 'done']);
  assert.equal(list.done[2].deadline, null);

  // An unchecked recurring period moves back into the open list.
  const reopened = logic.sortTasks(tasks, { 'onceDone|2026-03-10': true, 'dailyDone|2026-03-10': false }, today, now);
  assert.equal(reopened.open.some((x) => x.task.id === 'dailyDone'), true);
  assert.equal(reopened.done.some((x) => x.task.id === 'dailyDone'), false);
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
