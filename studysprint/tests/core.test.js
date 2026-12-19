const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');

const TODAY = '2026-12-19';

test('Local calendar date helpers avoid UTC drift and handle month/year rollovers', () => {
  // Construct a Date near local midnight; getLocalTodayString uses local getters, not toISOString()
  const lateLocal = new Date(2026, 11, 19, 23, 55, 0);
  assert.equal(Core.getLocalTodayString(lateLocal), '2026-12-19');

  assert.equal(Core.addDaysToLocalDate('2026-12-19', -6), '2026-12-13');
  assert.equal(Core.addDaysToLocalDate('2026-12-19', -7), '2026-12-12');
  assert.equal(Core.addDaysToLocalDate('2026-03-01', -3), '2026-02-26');
  assert.equal(Core.addDaysToLocalDate('2024-03-01', -1), '2024-02-29'); // leap year
  assert.equal(Core.addDaysToLocalDate('2027-01-02', -6), '2026-12-27'); // year rollover
  assert.equal(Core.diffCalendarDays('2026-12-19', '2026-12-16'), 3);
  assert.equal(Core.diffCalendarDays('2026-12-19', '2026-12-13'), 6);
  assert.equal(Core.diffCalendarDays('2026-12-19', '2026-12-12'), 7);
});

test('F1: Session validation rejects blanks, impossible dates, future dates, and invalid numbers', () => {
  // Blanks
  const blankRes = Core.validateSessionInput(
    { date: '', subject: '   ', minutes: '', confidence: '' },
    TODAY
  );
  assert.equal(blankRes.valid, false);
  assert.ok(blankRes.errors.date);
  assert.ok(blankRes.errors.subject);
  assert.ok(blankRes.errors.minutes);
  assert.ok(blankRes.errors.confidence);

  // Impossible dates
  assert.equal(
    Core.validateSessionInput({ date: '2026-02-29', subject: 'Maths', minutes: '30', confidence: '3' }, TODAY).valid,
    false
  );
  assert.equal(
    Core.validateSessionInput({ date: '2026-04-31', subject: 'Maths', minutes: '30', confidence: '3' }, TODAY).valid,
    false
  );
  assert.equal(
    Core.validateSessionInput({ date: '2026-13-01', subject: 'Maths', minutes: '30', confidence: '3' }, TODAY).valid,
    false
  );
  // Valid leap date
  assert.equal(
    Core.validateSessionInput({ date: '2024-02-29', subject: 'Maths', minutes: '30', confidence: '3' }, TODAY).valid,
    true
  );

  // Future date
  const futureRes = Core.validateSessionInput(
    { date: '2026-12-20', subject: 'Maths', minutes: '30', confidence: '3' },
    TODAY
  );
  assert.equal(futureRes.valid, false);
  assert.match(futureRes.errors.date, /Future dates/);

  // Invalid minutes
  for (const badMin of ['0', '-15', '30.5', '1e2', 'abc', ' 0 ']) {
    const res = Core.validateSessionInput(
      { date: TODAY, subject: 'Maths', minutes: badMin, confidence: '4' },
      TODAY
    );
    assert.equal(res.valid, false, `Expected minutes "${badMin}" to be rejected`);
    assert.ok(res.errors.minutes);
  }

  // Invalid confidence
  for (const badConf of ['0', '6', '3.5', 'high', '']) {
    const res = Core.validateSessionInput(
      { date: TODAY, subject: 'Maths', minutes: '25', confidence: badConf },
      TODAY
    );
    assert.equal(res.valid, false, `Expected confidence "${badConf}" to be rejected`);
    assert.ok(res.errors.confidence);
  }

  // Valid input with whitespace normalization and optional topic
  const ok = Core.validateSessionInput(
    { date: TODAY, subject: '  Computer   Science ', minutes: '45', confidence: '5', topic: '  Recursion ' },
    TODAY
  );
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.value, {
    date: TODAY,
    subject: 'Computer Science',
    minutes: 45,
    confidence: 5,
    topic: 'Recursion',
  });
});

test('Demo fixtures & F3 lifecycle: load, add Science today, edit to 45, delete back to 270', () => {
  let state = Core.buildDemoFixtures(TODAY);
  let dash = Core.computeDashboard(state, TODAY);

  // Initial demo expectations
  assert.equal(dash.totalSessionsCount, 5);
  assert.equal(dash.weeklySessionsCount, 4); // 7-day-old English excluded
  assert.equal(dash.weeklyMinutes, 270);
  assert.equal(dash.rawPercent, 75);
  assert.equal(dash.barPercent, 75);
  assert.equal(dash.remainingMinutes, 90);
  assert.equal(dash.goalAlert.headline, '90 min short');
  assert.equal(dash.weakestSubject.subject, 'Science');
  assert.equal(dash.weakestSubject.confidence, 2);
  assert.equal(dash.inactiveAlert.status, 'alert');
  assert.deepEqual(
    dash.inactiveAlert.subjects.map((s) => s.subject),
    ['Science']
  );

  // Chart bars reflect weekly totals only (English = 60, NOT 180)
  const barMap = Object.fromEntries(dash.chartBars.map((b) => [b.subject, b.minutes]));
  assert.deepEqual(barMap, { Maths: 150, English: 60, Science: 60 });

  // Add Science 30 min today (confidence 4)
  state = Core.addSessionToState(
    state,
    { date: TODAY, subject: 'Science', minutes: 30, confidence: 4, topic: 'Enzymes' },
    'added-science'
  );
  dash = Core.computeDashboard(state, TODAY);
  assert.equal(dash.weeklyMinutes, 300);
  assert.equal(dash.remainingMinutes, 60);
  assert.equal(dash.goalAlert.headline, '60 min short');
  assert.equal(dash.inactiveAlert.status, 'ok');
  assert.equal(dash.inactiveAlert.subjects.length, 0);

  // Edit added Science session to 45 min
  state = Core.updateSessionInState(state, 'added-science', {
    date: TODAY,
    subject: 'Science',
    minutes: 45,
    confidence: 4,
    topic: 'Enzymes',
  });
  dash = Core.computeDashboard(state, TODAY);
  assert.equal(dash.weeklyMinutes, 315);
  assert.equal(dash.remainingMinutes, 45);

  // Delete added Science session -> reverts to 270 min, 90 min short, Science inactive again
  state = Core.deleteSessionFromState(state, 'added-science');
  dash = Core.computeDashboard(state, TODAY);
  assert.equal(dash.weeklyMinutes, 270);
  assert.equal(dash.remainingMinutes, 90);
  assert.equal(dash.inactiveAlert.status, 'alert');
  assert.equal(dash.inactiveAlert.subjects[0].subject, 'Science');
});

test('F2: History order is newest first with stable edit-preserving same-day order', () => {
  let state = Core.createEmptyState();
  state = Core.addSessionToState(state, { date: '2026-12-18', subject: 'Art', minutes: 20, confidence: 4 }, 's1', 100);
  state = Core.addSessionToState(state, { date: '2026-12-19', subject: 'Maths', minutes: 30, confidence: 3 }, 's2', 200);
  state = Core.addSessionToState(state, { date: '2026-12-19', subject: 'History', minutes: 40, confidence: 5 }, 's3', 300);

  let sorted = Core.sortSessionsNewestFirst(state.sessions);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['s3', 's2', 's1']
  );

  // Editing s2 minutes does not alter its createdSeq order relative to s3
  state = Core.updateSessionInState(state, 's2', { date: '2026-12-19', subject: 'Maths', minutes: 50, confidence: 3 }, 999);
  sorted = Core.sortSessionsNewestFirst(state.sessions);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['s3', 's2', 's1']
  );
});

test('F4: Filtering by subject and inclusive date range never alters overall dashboard totals', () => {
  const state = Core.buildDemoFixtures(TODAY);
  const dash = Core.computeDashboard(state, TODAY);

  const bySubject = Core.filterSessions(dash.sortedSessions, { subjectKey: 'english' });
  assert.equal(bySubject.items.length, 2);
  assert.equal(bySubject.isFiltered, true);

  // Inclusive range including exact boundary 6 days ago and today
  const byRange = Core.filterSessions(dash.sortedSessions, {
    fromDate: '2026-12-13',
    toDate: '2026-12-19',
  });
  assert.equal(byRange.items.length, 4); // excludes 2026-12-12

  // Combined subject + inclusive date
  const combined = Core.filterSessions(dash.sortedSessions, {
    subjectKey: 'maths',
    fromDate: '2026-12-19',
    toDate: '2026-12-19',
  });
  assert.equal(combined.items.length, 1);
  assert.equal(combined.items[0].minutes, 120);

  // Inverted range
  const inverted = Core.filterSessions(dash.sortedSessions, {
    fromDate: '2026-12-19',
    toDate: '2026-12-15',
  });
  assert.equal(inverted.invalidRange, true);
  assert.equal(inverted.items.length, 0);

  // Overall dashboard still untouched
  assert.equal(dash.weeklyMinutes, 270);
});

test('F5 & F6: Empty data, goal met/exceeded, invalid goals, date boundaries, and confidence ties', () => {
  // 1. Completely empty state
  const emptyState = Core.createEmptyState();
  const emptyDash = Core.computeDashboard(emptyState, TODAY);
  assert.equal(emptyDash.weeklyMinutes, 0);
  assert.equal(emptyDash.rawPercent, 0);
  assert.equal(emptyDash.barPercent, 0);
  assert.equal(emptyDash.remainingMinutes, null);
  assert.equal(emptyDash.goalAlert.status, 'empty');
  assert.equal(emptyDash.inactiveAlert.status, 'empty');
  assert.equal(emptyDash.weakestSubject, null);
  assert.equal(emptyDash.next25Recommendation, null);

  // 2. Empty sessions with a 6h goal -> 360 min short, never NaN or negative
  const goalOnlyDash = Core.computeDashboard(Core.setGoalInState(emptyState, 6), TODAY);
  assert.equal(goalOnlyDash.remainingMinutes, 360);
  assert.equal(goalOnlyDash.goalAlert.headline, '360 min short');

  // 3. Goal validation rejects 0, negatives, blanks, NaN, tiny rounding to 0
  for (const bad of ['', '   ', '0', '-4', 'abc', '0.001']) {
    assert.equal(Core.validateGoalInput(bad).valid, false, `Expected goal "${bad}" to fail`);
  }
  assert.equal(Core.validateGoalInput('1.5').goalMinutes, 90);

  // 4. Goal met & exceeded keeps real totals visible while bar caps at 100%
  let metState = Core.buildDemoFixtures(TODAY); // 270 min weekly
  metState = Core.setGoalInState(metState, 4.5); // 270 min
  const metDash = Core.computeDashboard(metState, TODAY);
  assert.equal(metDash.goalReached, true);
  assert.equal(metDash.remainingMinutes, 0);
  assert.equal(metDash.rawPercent, 100);
  assert.equal(metDash.barPercent, 100);
  assert.equal(metDash.goalAlert.headline, 'Goal reached.');

  const overState = Core.setGoalInState(metState, 3); // 180 min goal, 270 min studied -> 150%
  const overDash = Core.computeDashboard(overState, TODAY);
  assert.equal(overDash.goalReached, true);
  assert.equal(overDash.remainingMinutes, 0);
  assert.equal(overDash.excessMinutes, 90);
  assert.equal(overDash.weeklyMinutes, 270);
  assert.equal(overDash.rawPercent, 150);
  assert.equal(overDash.barPercent, 100);
  assert.equal(overDash.goalAlert.headline, 'Goal reached.');

  // 5. Inactive date boundaries: 2 days ago NOT flagged, 3 days ago IS flagged
  let boundaryState = Core.createEmptyState();
  boundaryState = Core.addSessionToState(
    boundaryState,
    { date: Core.addDaysToLocalDate(TODAY, -2), subject: 'Biology', minutes: 30, confidence: 4 },
    'b1'
  );
  boundaryState = Core.addSessionToState(
    boundaryState,
    { date: Core.addDaysToLocalDate(TODAY, -3), subject: 'Chemistry', minutes: 30, confidence: 4 },
    'b2'
  );
  const boundaryDash = Core.computeDashboard(boundaryState, TODAY);
  assert.deepEqual(
    boundaryDash.inactiveAlert.subjects.map((s) => s.subject),
    ['Chemistry']
  );

  // 6. Weakest-subject tie-break: lowest confidence -> most recent date -> alphabetical
  let tieState = Core.createEmptyState();
  tieState = Core.addSessionToState(
    tieState,
    { date: Core.addDaysToLocalDate(TODAY, -4), subject: 'Physics', minutes: 30, confidence: 2 },
    't1'
  );
  tieState = Core.addSessionToState(
    tieState,
    { date: Core.addDaysToLocalDate(TODAY, -1), subject: 'History', minutes: 30, confidence: 2 },
    't2'
  );
  let tieDash = Core.computeDashboard(tieState, TODAY);
  assert.equal(tieDash.weakestSubject.subject, 'History'); // more recent than Physics

  // Same date & same lowest confidence -> alphabetical ('Art' before 'History')
  tieState = Core.addSessionToState(
    tieState,
    { date: Core.addDaysToLocalDate(TODAY, -1), subject: 'Art', minutes: 30, confidence: 2 },
    't3'
  );
  tieDash = Core.computeDashboard(tieState, TODAY);
  assert.equal(tieDash.weakestSubject.subject, 'Art');
});

test('Next 25 minutes card prioritizes low confidence and time since last study', () => {
  let state = Core.buildDemoFixtures(TODAY);
  let dash = Core.computeDashboard(state, TODAY);
  assert.equal(dash.next25Recommendation.subject, 'Science');

  // After studying Science today with confidence 4, English (confidence 3, yesterday) becomes next
  state = Core.addSessionToState(
    state,
    { date: TODAY, subject: 'Science', minutes: 30, confidence: 4 },
    'sci-today'
  );
  dash = Core.computeDashboard(state, TODAY);
  assert.equal(dash.next25Recommendation.subject, 'English');
});

test('Storage persistence handles valid JSON and corrupted data safely', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  const demo = Core.buildDemoFixtures(TODAY);
  assert.equal(Core.saveStateToStorage(mockStorage, demo), true);
  const loaded = Core.loadStateFromStorage(mockStorage);
  assert.equal(loaded.storageOk, true);
  assert.equal(loaded.state.goalHours, 6);
  assert.equal(loaded.state.sessions.length, 5);

  // Corrupted JSON falls back cleanly without throwing
  mockStorage.setItem(Core.STORAGE_KEY, '{not-json');
  const corrupted = Core.loadStateFromStorage(mockStorage);
  assert.equal(corrupted.storageOk, false);
  assert.equal(corrupted.state.sessions.length, 0);
});
