(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StudySprintCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'studysprint.v1.state';
  const MS_PER_DAY = 86400000;

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  /**
   * Returns the user's current local calendar date as YYYY-MM-DD (never UTC).
   */
  function getLocalTodayString(now = new Date()) {
    const year = now.getFullYear();
    const month = pad2(now.getMonth() + 1);
    const day = pad2(now.getDate());
    return `${year}-${month}-${day}`;
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, month) {
    const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return lengths[month - 1] || 0;
  }

  /**
   * Parses and validates a strict YYYY-MM-DD calendar date.
   * Rejects impossible dates like 2026-02-29, 2026-04-31, or 2026-13-01.
   */
  function parseDateParts(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (year < 1900 || year > 9999) return null;
    if (month < 1 || month > 12) return null;
    const maxDay = daysInMonth(year, month);
    if (day < 1 || day > maxDay) return null;

    return { year, month, day };
  }

  /**
   * Converts a valid YYYY-MM-DD date to an integer day index (immune to DST shifts).
   */
  function dateToDayNumber(dateStr) {
    const parts = parseDateParts(dateStr);
    if (!parts) return null;
    return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY);
  }

  /**
   * Shifts a local calendar date string by deltaDays and returns YYYY-MM-DD.
   */
  function addDaysToLocalDate(dateStr, deltaDays) {
    const dayNum = dateToDayNumber(dateStr);
    if (dayNum === null || !Number.isInteger(deltaDays)) return null;
    const shifted = new Date((dayNum + deltaDays) * MS_PER_DAY);
    return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
  }

  /**
   * Returns exact local calendar day difference: laterDate - earlierDate.
   */
  function diffCalendarDays(laterDateStr, earlierDateStr) {
    const a = dateToDayNumber(laterDateStr);
    const b = dateToDayNumber(earlierDateStr);
    if (a === null || b === null) return null;
    return a - b;
  }

  function formatRelativeDateLabel(dateStr, todayStr) {
    const diff = diffCalendarDays(todayStr, dateStr);
    if (diff === null) return '';
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1) return `${diff} days ago`;
    return 'Upcoming';
  }

  function normalizeText(raw) {
    return String(raw ?? '').trim().replace(/\s+/g, ' ');
  }

  function subjectKey(raw) {
    return normalizeText(raw).toLowerCase();
  }

  function formatDurationShort(totalMinutes) {
    const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    if (hours === 0) return `${rem}m`;
    if (rem === 0) return `${hours}h`;
    return `${hours}h ${rem}m`;
  }

  function formatHoursLabel(hours) {
    if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0) return '';
    return Number.isInteger(hours) ? `${hours}h` : `${Number(hours.toFixed(2))}h`;
  }

  function validateSessionInput(input, todayStr, flags = {}) {
    const errors = {};
    const { badDateInput = false, badMinutesInput = false } = flags;

    // Date validation
    const rawDate = typeof input?.date === 'string' ? input.date.trim() : '';
    if (badDateInput) {
      errors.date = 'Enter a valid calendar date that actually exists.';
    } else if (!rawDate) {
      errors.date = 'Choose a study date.';
    } else if (!parseDateParts(rawDate)) {
      errors.date = 'That calendar date does not exist. Check the month and day.';
    } else if (rawDate > todayStr) {
      errors.date = 'Future dates are not allowed. Pick today or an earlier date.';
    }

    // Subject validation
    const subject = normalizeText(input?.subject);
    if (!subject) {
      errors.subject = 'Enter a subject name (e.g. Maths or Science).';
    } else if (subject.length > 60) {
      errors.subject = 'Keep the subject name within 60 characters.';
    }

    // Minutes validation (positive whole integer)
    const rawMinutes = String(input?.minutes ?? '').trim();
    let minutes = null;
    if (badMinutesInput) {
      errors.minutes = 'Enter a positive whole number of minutes (1 or more).';
    } else if (!rawMinutes) {
      errors.minutes = 'Enter study duration in whole minutes.';
    } else if (!/^\d+$/.test(rawMinutes)) {
      errors.minutes = 'Minutes must be a positive whole number (no decimals or negatives).';
    } else {
      const parsed = Number(rawMinutes);
      if (!Number.isSafeInteger(parsed) || parsed < 1) {
        errors.minutes = 'Minutes must be a whole number of 1 or more.';
      } else if (parsed > 999999) {
        errors.minutes = 'Minutes value is unrealistically large.';
      } else {
        minutes = parsed;
      }
    }

    // Confidence validation (integer 1-5)
    const rawConf = String(input?.confidence ?? '').trim();
    let confidence = null;
    if (!rawConf) {
      errors.confidence = 'Select a confidence rating from 1 to 5.';
    } else if (!/^[1-5]$/.test(rawConf)) {
      errors.confidence = 'Confidence must be a whole number from 1 to 5.';
    } else {
      confidence = Number(rawConf);
    }

    // Topic validation (optional)
    const topic = normalizeText(input?.topic);
    if (topic.length > 100) {
      errors.topic = 'Keep the topic within 100 characters.';
    }

    const valid = Object.keys(errors).length === 0;
    if (!valid) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: {},
      value: {
        date: rawDate,
        subject,
        minutes,
        confidence,
        topic,
      },
    };
  }

  function validateGoalInput(rawHours, flags = {}) {
    if (flags.badInput) {
      return { valid: false, error: 'Enter a positive weekly goal in hours (e.g. 6).' };
    }
    const raw = String(rawHours ?? '').trim();
    if (!raw) {
      return { valid: false, error: 'Enter a weekly goal in hours (must be greater than 0).' };
    }
    if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) {
      return { valid: false, error: 'Weekly goal must be a positive number of hours.' };
    }
    const hours = Number(raw);
    if (!Number.isFinite(hours) || hours <= 0) {
      return { valid: false, error: 'Weekly goal must be greater than 0 hours.' };
    }
    const goalMinutes = Math.round(hours * 60);
    if (goalMinutes < 1) {
      return { valid: false, error: 'Weekly goal must equal at least 1 minute.' };
    }
    if (hours > 1000) {
      return { valid: false, error: 'Enter a realistic weekly goal (1000 hours or less).' };
    }
    return { valid: true, hours, goalMinutes, error: '' };
  }

  /**
   * Sorts sessions newest date first, with a deterministic, edit-stable order
   * for same-day entries (most recently created sequence first, then id).
   */
  function sortSessionsNewestFirst(sessions) {
    return [...sessions].sort((a, b) => {
      const dateCmp = String(b.date).localeCompare(String(a.date));
      if (dateCmp !== 0) return dateCmp;

      const seqA = Number.isFinite(a.createdSeq) ? a.createdSeq : 0;
      const seqB = Number.isFinite(b.createdSeq) ? b.createdSeq : 0;
      if (seqB !== seqA) return seqB - seqA;

      const timeA = Number.isFinite(a.createdAt) ? a.createdAt : 0;
      const timeB = Number.isFinite(b.createdAt) ? b.createdAt : 0;
      if (timeB !== timeA) return timeB - timeA;

      return String(a.id).localeCompare(String(b.id));
    });
  }

  function createEmptyState() {
    return {
      version: 1,
      goalHours: null,
      sessions: [],
      nextSeq: 1,
    };
  }

  function buildDemoFixtures(todayStr) {
    const today = todayStr || getLocalTodayString();
    const specs = [
      {
        id: 'demo-1',
        date: addDaysToLocalDate(today, 0),
        subject: 'Maths',
        minutes: 120,
        confidence: 4,
        topic: 'Quadratic equations',
        createdSeq: 5,
      },
      {
        id: 'demo-2',
        date: addDaysToLocalDate(today, -1),
        subject: 'English',
        minutes: 60,
        confidence: 3,
        topic: 'Essay structure',
        createdSeq: 4,
      },
      {
        id: 'demo-3',
        date: addDaysToLocalDate(today, -3),
        subject: 'Science',
        minutes: 60,
        confidence: 2,
        topic: 'Cell respiration',
        createdSeq: 3,
      },
      {
        id: 'demo-4',
        date: addDaysToLocalDate(today, -6),
        subject: 'Maths',
        minutes: 30,
        confidence: 4,
        topic: 'Linear graphs',
        createdSeq: 2,
      },
      {
        id: 'demo-5',
        date: addDaysToLocalDate(today, -7),
        subject: 'English',
        minutes: 120,
        confidence: 4,
        topic: 'Reading comprehension',
        createdSeq: 1,
      },
    ];

    return {
      version: 1,
      goalHours: 6,
      sessions: specs,
      nextSeq: 6,
    };
  }

  function addSessionToState(state, validInput, id, nowMs = Date.now()) {
    const nextSeq = Number.isInteger(state.nextSeq) && state.nextSeq > 0 ? state.nextSeq : 1;
    const session = {
      id,
      date: validInput.date,
      subject: validInput.subject,
      minutes: validInput.minutes,
      confidence: validInput.confidence,
      topic: validInput.topic || '',
      createdSeq: nextSeq,
      createdAt: nowMs,
      updatedAt: nowMs,
    };
    return {
      ...state,
      sessions: [...state.sessions, session],
      nextSeq: nextSeq + 1,
    };
  }

  function updateSessionInState(state, sessionId, validInput, nowMs = Date.now()) {
    let found = false;
    const sessions = state.sessions.map((item) => {
      if (item.id !== sessionId) return item;
      found = true;
      return {
        ...item,
        date: validInput.date,
        subject: validInput.subject,
        minutes: validInput.minutes,
        confidence: validInput.confidence,
        topic: validInput.topic || '',
        updatedAt: nowMs,
      };
    });
    return found ? { ...state, sessions } : state;
  }

  function deleteSessionFromState(state, sessionId) {
    return {
      ...state,
      sessions: state.sessions.filter((item) => item.id !== sessionId),
    };
  }

  function setGoalInState(state, goalHours) {
    return {
      ...state,
      goalHours,
    };
  }

  /**
   * Computes all dashboard metrics, chart bars, weakest subject, both live alerts,
   * and the optional explainable "Next 25 minutes" recommendation.
   * Deliberately ignores history filters so filtering never alters totals.
   */
  function computeDashboard(state, todayStr = getLocalTodayString()) {
    const sortedSessions = sortSessionsNewestFirst(state.sessions || []);
    const weekStartStr = addDaysToLocalDate(todayStr, -6);

    // 7-day rolling local window: today + preceding 6 local calendar dates
    const weeklySessions = sortedSessions.filter((s) => {
      const diff = diffCalendarDays(todayStr, s.date);
      return diff !== null && diff >= 0 && diff <= 6;
    });

    const weeklyMinutes = weeklySessions.reduce((acc, s) => acc + s.minutes, 0);

    // Collect canonical subject labels (from newest session of each subjectKey)
    const subjectRegistry = new Map();
    for (const s of sortedSessions) {
      const key = subjectKey(s.subject);
      if (!subjectRegistry.has(key)) {
        subjectRegistry.set(key, {
          key,
          label: s.subject,
          mostRecentSession: s,
          minConfidence: s.confidence,
          totalAllTimeMinutes: s.minutes,
          sessionCount: 1,
        });
      } else {
        const entry = subjectRegistry.get(key);
        entry.minConfidence = Math.min(entry.minConfidence, s.confidence);
        entry.totalAllTimeMinutes += s.minutes;
        entry.sessionCount += 1;
      }
    }

    // Weekly bar chart breakdown by subject
    const weeklyBySubjectMap = new Map();
    for (const s of weeklySessions) {
      const key = subjectKey(s.subject);
      const canonicalLabel = subjectRegistry.get(key)?.label || s.subject;
      if (!weeklyBySubjectMap.has(key)) {
        weeklyBySubjectMap.set(key, {
          key,
          subject: canonicalLabel,
          minutes: s.minutes,
          sessionCount: 1,
        });
      } else {
        const bar = weeklyBySubjectMap.get(key);
        bar.minutes += s.minutes;
        bar.sessionCount += 1;
      }
    }

    const chartBars = [...weeklyBySubjectMap.values()].sort((a, b) => {
      if (b.minutes !== a.minutes) return b.minutes - a.minutes;
      return a.subject.localeCompare(b.subject, undefined, { sensitivity: 'base' });
    });
    const maxBarMinutes = chartBars.reduce((max, b) => Math.max(max, b.minutes), 0);
    for (const bar of chartBars) {
      bar.widthPct = maxBarMinutes > 0 ? Math.round((bar.minutes / maxBarMinutes) * 100) : 0;
      bar.sharePct = weeklyMinutes > 0 ? Math.round((bar.minutes / weeklyMinutes) * 100) : 0;
    }

    // Goal progress & Goal alert (F5 & F6)
    const hasGoal =
      typeof state.goalHours === 'number' &&
      Number.isFinite(state.goalHours) &&
      state.goalHours > 0 &&
      Math.round(state.goalHours * 60) >= 1;

    const goalMinutes = hasGoal ? Math.round(state.goalHours * 60) : null;
    const rawPercent = hasGoal ? Math.round((weeklyMinutes / goalMinutes) * 100) : 0;
    const barPercent = hasGoal ? Math.min(100, Math.max(0, rawPercent)) : 0;
    const remainingMinutes = hasGoal ? Math.max(0, goalMinutes - weeklyMinutes) : null;
    const excessMinutes = hasGoal ? Math.max(0, weeklyMinutes - goalMinutes) : 0;
    const goalReached = hasGoal && weeklyMinutes >= goalMinutes;

    let goalAlert;
    if (!hasGoal) {
      goalAlert = {
        status: 'empty',
        headline: 'No weekly goal set',
        detail: 'Set a positive weekly goal in hours to track how much study time is left.',
      };
    } else if (goalReached) {
      goalAlert = {
        status: 'reached',
        headline: 'Goal reached.',
        detail:
          excessMinutes > 0
            ? `${weeklyMinutes} min logged (${excessMinutes} min ahead of your ${formatHoursLabel(state.goalHours)} goal).`
            : `${weeklyMinutes} min logged — right on your ${formatHoursLabel(state.goalHours)} weekly goal.`,
      };
    } else {
      goalAlert = {
        status: 'short',
        headline: `${remainingMinutes} min short`,
        detail: `${formatDurationShort(remainingMinutes)} left to hit your ${formatHoursLabel(state.goalHours)} weekly goal (${weeklyMinutes} / ${goalMinutes} min).`,
      };
    }

    // Weakest subject: lowest recorded confidence across saved sessions.
    // Tie-break: most recent lowest-confidence entry (date DESC), then alphabetical subject (A-Z).
    let weakestSubject = null;
    if (sortedSessions.length > 0) {
      let best = null;
      for (const s of sortedSessions) {
        const canonicalSubject = subjectRegistry.get(subjectKey(s.subject))?.label || s.subject;
        if (!best) {
          best = { session: s, subject: canonicalSubject };
          continue;
        }
        if (s.confidence < best.session.confidence) {
          best = { session: s, subject: canonicalSubject };
        } else if (s.confidence === best.session.confidence) {
          const dateCmp = String(s.date).localeCompare(String(best.session.date));
          if (dateCmp > 0) {
            best = { session: s, subject: canonicalSubject };
          } else if (dateCmp === 0) {
            const alphaCmp = canonicalSubject.localeCompare(best.subject, undefined, {
              sensitivity: 'base',
            });
            if (alphaCmp < 0) {
              best = { session: s, subject: canonicalSubject };
            }
          }
        }
      }
      const daysAgo = diffCalendarDays(todayStr, best.session.date);
      weakestSubject = {
        subject: best.subject,
        confidence: best.session.confidence,
        date: best.session.date,
        daysAgo,
        relativeLabel: formatRelativeDateLabel(best.session.date, todayStr),
        inWeeklyWindow: daysAgo !== null && daysAgo >= 0 && daysAgo <= 6,
      };
    }

    // Inactive subject alert: most recent session >= 3 local calendar days ago (F6)
    const inactiveSubjects = [];
    for (const entry of subjectRegistry.values()) {
      const mostRecentDate = entry.mostRecentSession.date;
      const daysAgo = diffCalendarDays(todayStr, mostRecentDate);
      if (daysAgo !== null && daysAgo >= 3) {
        inactiveSubjects.push({
          subject: entry.label,
          date: mostRecentDate,
          daysAgo,
          latestConfidence: entry.mostRecentSession.confidence,
        });
      }
    }
    inactiveSubjects.sort((a, b) => {
      if (b.daysAgo !== a.daysAgo) return b.daysAgo - a.daysAgo;
      return a.subject.localeCompare(b.subject, undefined, { sensitivity: 'base' });
    });

    let inactiveAlert;
    if (sortedSessions.length === 0) {
      inactiveAlert = {
        status: 'empty',
        headline: 'No sessions logged yet',
        detail: 'Add a study session to monitor subjects that go 3 or more days without review.',
        subjects: [],
      };
    } else if (inactiveSubjects.length === 0) {
      inactiveAlert = {
        status: 'ok',
        headline: 'All subjects active',
        detail: 'Every logged subject has been studied within the last 2 days.',
        subjects: [],
      };
    } else {
      const names = inactiveSubjects.map((item) => `${item.subject} (${item.daysAgo}d ago)`);
      inactiveAlert = {
        status: 'alert',
        headline:
          inactiveSubjects.length === 1
            ? `${inactiveSubjects[0].subject} is inactive`
            : `${inactiveSubjects.length} subjects inactive`,
        detail:
          inactiveSubjects.length === 1
            ? `Last studied ${inactiveSubjects[0].daysAgo} local calendar days ago (${inactiveSubjects[0].date}).`
            : `Not studied for 3+ days: ${names.join(', ')}.`,
        subjects: inactiveSubjects,
      };
    }

    // Optional "Next 25 minutes" explainable rule (low latest confidence + time since last study)
    let next25Recommendation = null;
    if (sortedSessions.length > 0) {
      const candidates = [];
      for (const entry of subjectRegistry.values()) {
        const latest = entry.mostRecentSession;
        const daysSinceLast = Math.max(0, diffCalendarDays(todayStr, latest.date) ?? 0);
        const priorityScore = (6 - latest.confidence) * 3 + Math.min(daysSinceLast, 14);
        candidates.push({
          subject: entry.label,
          latestConfidence: latest.confidence,
          minConfidence: entry.minConfidence,
          daysSinceLast,
          lastDate: latest.date,
          priorityScore,
        });
      }
      candidates.sort((a, b) => {
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        if (a.latestConfidence !== b.latestConfidence) return a.latestConfidence - b.latestConfidence;
        if (b.daysSinceLast !== a.daysSinceLast) return b.daysSinceLast - a.daysSinceLast;
        if (a.minConfidence !== b.minConfidence) return a.minConfidence - b.minConfidence;
        return a.subject.localeCompare(b.subject, undefined, { sensitivity: 'base' });
      });
      const top = candidates[0];
      let reason;
      if (top.daysSinceLast >= 3) {
        reason = `Confidence is ${top.latestConfidence}/5 and it has been ${top.daysSinceLast} days since your last session.`;
      } else if (top.daysSinceLast === 1) {
        reason = `Confidence is ${top.latestConfidence}/5 and your last session was yesterday.`;
      } else if (top.daysSinceLast === 0) {
        reason = `Confidence is ${top.latestConfidence}/5 (studied today, still needs the most reinforcement).`;
      } else {
        reason = `Confidence is ${top.latestConfidence}/5 and last studied ${top.daysSinceLast} days ago.`;
      }
      next25Recommendation = {
        ...top,
        reason,
      };
    }

    const subjectsList = [...subjectRegistry.values()]
      .map((entry) => ({ key: entry.key, label: entry.label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));

    return {
      todayStr,
      weekStartStr,
      totalSessionsCount: sortedSessions.length,
      weeklySessionsCount: weeklySessions.length,
      weeklyMinutes,
      weeklyFormatted: formatDurationShort(weeklyMinutes),
      chartBars,
      maxBarMinutes,
      hasGoal,
      goalHours: hasGoal ? state.goalHours : null,
      goalMinutes,
      rawPercent,
      barPercent,
      remainingMinutes,
      excessMinutes,
      goalReached,
      goalAlert,
      inactiveAlert,
      weakestSubject,
      next25Recommendation,
      subjectsList,
      sortedSessions,
    };
  }

  function filterSessions(sortedSessions, filters = {}) {
    const selectedSubjectKey = normalizeText(filters.subjectKey).toLowerCase();
    const fromDate = typeof filters.fromDate === 'string' ? filters.fromDate.trim() : '';
    const toDate = typeof filters.toDate === 'string' ? filters.toDate.trim() : '';

    const invalidRange = Boolean(fromDate && toDate && fromDate > toDate);
    const isFiltered = Boolean(selectedSubjectKey || fromDate || toDate);

    const items = sortedSessions.filter((session) => {
      if (selectedSubjectKey && subjectKey(session.subject) !== selectedSubjectKey) {
        return false;
      }
      if (fromDate && session.date < fromDate) {
        return false;
      }
      if (toDate && session.date > toDate) {
        return false;
      }
      return true;
    });

    return {
      items,
      totalCount: sortedSessions.length,
      isFiltered,
      invalidRange,
    };
  }

  function sanitizeStoredState(rawObj) {
    if (!rawObj || typeof rawObj !== 'object') {
      return createEmptyState();
    }

    let goalHours = null;
    if (
      typeof rawObj.goalHours === 'number' &&
      Number.isFinite(rawObj.goalHours) &&
      rawObj.goalHours > 0 &&
      Math.round(rawObj.goalHours * 60) >= 1
    ) {
      goalHours = rawObj.goalHours;
    }

    const validSessions = [];
    let maxSeq = 0;
    if (Array.isArray(rawObj.sessions)) {
      rawObj.sessions.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        const date = typeof item.date === 'string' ? item.date.trim() : '';
        const subject = normalizeText(item.subject);
        const minutes = Number(item.minutes);
        const confidence = Number(item.confidence);
        const topic = normalizeText(item.topic);

        if (
          !parseDateParts(date) ||
          !subject ||
          !Number.isSafeInteger(minutes) ||
          minutes < 1 ||
          !Number.isInteger(confidence) ||
          confidence < 1 ||
          confidence > 5
        ) {
          return;
        }

        const seq = Number.isInteger(item.createdSeq) && item.createdSeq > 0 ? item.createdSeq : index + 1;
        maxSeq = Math.max(maxSeq, seq);
        validSessions.push({
          id: typeof item.id === 'string' && item.id ? item.id : `restored-${seq}`,
          date,
          subject,
          minutes,
          confidence,
          topic,
          createdSeq: seq,
          createdAt: Number.isFinite(item.createdAt) ? item.createdAt : seq,
          updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : seq,
        });
      });
    }

    const nextSeq =
      Number.isInteger(rawObj.nextSeq) && rawObj.nextSeq > maxSeq ? rawObj.nextSeq : maxSeq + 1;

    return {
      version: 1,
      goalHours,
      sessions: validSessions,
      nextSeq,
    };
  }

  function loadStateFromStorage(storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return { state: createEmptyState(), storageOk: true, hadSavedData: false };
      const parsed = JSON.parse(raw);
      return { state: sanitizeStoredState(parsed), storageOk: true, hadSavedData: true };
    } catch (_err) {
      return { state: createEmptyState(), storageOk: false, hadSavedData: false };
    }
  }

  function saveStateToStorage(storage, state) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      return false;
    }
  }

  return {
    STORAGE_KEY,
    getLocalTodayString,
    parseDateParts,
    dateToDayNumber,
    addDaysToLocalDate,
    diffCalendarDays,
    formatRelativeDateLabel,
    normalizeText,
    subjectKey,
    formatDurationShort,
    formatHoursLabel,
    validateSessionInput,
    validateGoalInput,
    sortSessionsNewestFirst,
    createEmptyState,
    buildDemoFixtures,
    addSessionToState,
    updateSessionInState,
    deleteSessionFromState,
    setGoalInState,
    computeDashboard,
    filterSessions,
    sanitizeStoredState,
    loadStateFromStorage,
    saveStateToStorage,
  };
});
