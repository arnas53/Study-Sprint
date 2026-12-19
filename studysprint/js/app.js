(function () {
  'use strict';

  const Core = window.StudySprintCore;
  if (!Core) {
    throw new Error('StudySprintCore failed to load.');
  }

  // Enabled after F1-F6 verification passed
  const SHOW_NEXT_25_CARD = true;

  const DEFAULT_SUBJECT_SUGGESTIONS = [
    'Maths',
    'Science',
    'English',
    'History',
    'Geography',
    'Computer Science',
  ];

  const state = {
    app: Core.createEmptyState(),
    filters: {
      subjectKey: '',
      fromDate: '',
      toDate: '',
    },
    confirmHandler: null,
  };

  // DOM References
  const els = {
    storageWarning: document.getElementById('storage-warning'),
    quickLogBtn: document.getElementById('quick-log-btn'),
    loadDemoBtn: document.getElementById('load-demo-btn'),
    emptyLoadDemoBtn: document.getElementById('empty-load-demo-btn'),
    clearAllBtn: document.getElementById('clear-all-btn'),

    // Goal & progress
    weekWindowLabel: document.getElementById('week-window-label'),
    goalPercentBadge: document.getElementById('goal-percent-badge'),
    goalForm: document.getElementById('goal-form'),
    goalHoursInput: document.getElementById('goal-hours'),
    goalError: document.getElementById('goal-error'),
    goalProgressbar: document.getElementById('goal-progressbar'),
    goalProgressFill: document.getElementById('goal-progress-fill'),
    goalProgressText: document.getElementById('goal-progress-text'),

    // Alerts
    inactiveAlertCard: document.getElementById('inactive-alert-card'),
    inactiveAlertHeadline: document.getElementById('inactive-alert-headline'),
    inactiveAlertDetail: document.getElementById('inactive-alert-detail'),
    inactiveSubjectList: document.getElementById('inactive-subject-list'),
    goalAlertCard: document.getElementById('goal-alert-card'),
    goalAlertHeadline: document.getElementById('goal-alert-headline'),
    goalAlertDetail: document.getElementById('goal-alert-detail'),

    // KPIs & Next 25
    kpiWeeklyMinutes: document.getElementById('kpi-weekly-minutes'),
    kpiWeeklySub: document.getElementById('kpi-weekly-sub'),
    kpiWeakestSubject: document.getElementById('kpi-weakest-subject'),
    kpiWeakestSub: document.getElementById('kpi-weakest-sub'),
    next25Section: document.getElementById('next25-section'),
    next25Subject: document.getElementById('next25-subject'),
    next25Reason: document.getElementById('next25-reason'),

    // Chart
    chartEmpty: document.getElementById('chart-empty'),
    subjectChartList: document.getElementById('subject-chart-list'),

    // Add Session Form
    sessionFormCard: document.getElementById('session-form-card'),
    sessionForm: document.getElementById('session-form'),
    sessionDate: document.getElementById('session-date'),
    setTodayBtn: document.getElementById('set-today-btn'),
    sessionSubject: document.getElementById('session-subject'),
    subjectSuggestions: document.getElementById('subject-suggestions'),
    sessionMinutes: document.getElementById('session-minutes'),
    sessionConfidenceGroup: document.getElementById('session-confidence-group'),
    sessionTopic: document.getElementById('session-topic'),

    // History & Filters
    historyCount: document.getElementById('history-count'),
    filterSubject: document.getElementById('filter-subject'),
    filterFrom: document.getElementById('filter-from'),
    filterTo: document.getElementById('filter-to'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),
    filterRangeWarning: document.getElementById('filter-range-warning'),
    historyEmpty: document.getElementById('history-empty'),
    historyEmptyTitle: document.getElementById('history-empty-title'),
    historyEmptySub: document.getElementById('history-empty-sub'),
    historyList: document.getElementById('history-list'),

    // Edit Dialog
    editDialog: document.getElementById('edit-dialog'),
    editForm: document.getElementById('edit-form'),
    editId: document.getElementById('edit-id'),
    editDate: document.getElementById('edit-date'),
    editSubject: document.getElementById('edit-subject'),
    editMinutes: document.getElementById('edit-minutes'),
    editConfidenceGroup: document.getElementById('edit-confidence-group'),
    editTopic: document.getElementById('edit-topic'),
    editCancelBtn: document.getElementById('edit-cancel-btn'),
    editCloseX: document.getElementById('edit-close-x'),

    // Confirm Dialog
    confirmDialog: document.getElementById('confirm-dialog'),
    confirmDialogTitle: document.getElementById('confirm-dialog-title'),
    confirmDialogBody: document.getElementById('confirm-dialog-body'),
    confirmAcceptBtn: document.getElementById('confirm-accept-btn'),

    // Announcer
    liveAnnouncer: document.getElementById('live-announcer'),
  };

  function generateSessionId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  let announceTimer = null;
  function announce(message) {
    if (!message) return;
    window.clearTimeout(announceTimer);
    els.liveAnnouncer.textContent = '';
    announceTimer = window.setTimeout(() => {
      els.liveAnnouncer.textContent = message;
    }, 40);
  }

  function linkErrorToDescribedBy(controlEl, errorId, show) {
    if (!errorId) return;
    const current = (controlEl.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((token) => token && token !== errorId);
    if (show) {
      current.push(errorId);
    }
    if (current.length > 0) {
      controlEl.setAttribute('aria-describedby', current.join(' '));
    } else {
      controlEl.removeAttribute('aria-describedby');
    }
  }

  function setControlError(controlEl, message) {
    if (!controlEl) return;
    const errorId = controlEl.dataset.error;
    const errorEl = errorId ? document.getElementById(errorId) : null;
    const hasError = Boolean(message);

    controlEl.setAttribute('aria-invalid', hasError ? 'true' : 'false');
    linkErrorToDescribedBy(controlEl, errorId, hasError);

    if (errorEl) {
      errorEl.hidden = !hasError;
      errorEl.textContent = hasError ? `Error: ${message}` : '';
    }
  }

  function setFieldsetError(fieldsetEl, message) {
    if (!fieldsetEl) return;
    const errorId = fieldsetEl.dataset.error;
    const errorEl = errorId ? document.getElementById(errorId) : null;
    const hasError = Boolean(message);

    fieldsetEl.setAttribute('aria-invalid', hasError ? 'true' : 'false');
    if (errorEl) {
      errorEl.hidden = !hasError;
      errorEl.textContent = hasError ? `Error: ${message}` : '';
    }
  }

  function clearSessionFormErrors(prefix) {
    const isEdit = prefix === 'edit';
    setControlError(isEdit ? els.editDate : els.sessionDate, '');
    setControlError(isEdit ? els.editSubject : els.sessionSubject, '');
    setControlError(isEdit ? els.editMinutes : els.sessionMinutes, '');
    setFieldsetError(isEdit ? els.editConfidenceGroup : els.sessionConfidenceGroup, '');
    setControlError(isEdit ? els.editTopic : els.sessionTopic, '');
  }

  function getCheckedConfidence(formEl, radioName) {
    const checked = formEl.querySelector(`input[name="${radioName}"]:checked`);
    return checked ? checked.value : '';
  }

  function setCheckedConfidence(formEl, radioName, value) {
    const radios = formEl.querySelectorAll(`input[name="${radioName}"]`);
    radios.forEach((radio) => {
      radio.checked = value !== null && value !== undefined && radio.value === String(value);
    });
  }

  function persistState() {
    const saved = Core.saveStateToStorage(window.localStorage, state.app);
    els.storageWarning.hidden = saved;
  }

  function openConfirmDialog({ title, body, confirmLabel, confirmVariant = 'danger', onConfirm }) {
    els.confirmDialogTitle.textContent = title;
    els.confirmDialogBody.textContent = body;
    els.confirmAcceptBtn.textContent = confirmLabel;
    els.confirmAcceptBtn.className =
      confirmVariant === 'primary' ? 'btn btn-primary' : 'btn btn-danger';
    state.confirmHandler = onConfirm;
    els.confirmDialog.showModal();
  }

  function renderSubjectSuggestions(subjectsList) {
    const seen = new Set();
    const merged = [];

    for (const item of subjectsList) {
      if (!seen.has(item.key)) {
        seen.add(item.key);
        merged.push(item.label);
      }
    }
    for (const preset of DEFAULT_SUBJECT_SUGGESTIONS) {
      const key = Core.subjectKey(preset);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(preset);
      }
    }

    els.subjectSuggestions.replaceChildren();
    for (const name of merged) {
      const opt = document.createElement('option');
      opt.value = name;
      els.subjectSuggestions.appendChild(opt);
    }
  }

  function renderFilterSubjectOptions(subjectsList) {
    const previous = state.filters.subjectKey;
    const stillExists = subjectsList.some((item) => item.key === previous);
    if (previous && !stillExists) {
      state.filters.subjectKey = '';
    }

    els.filterSubject.replaceChildren();
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'All subjects';
    els.filterSubject.appendChild(allOpt);

    for (const item of subjectsList) {
      const opt = document.createElement('option');
      opt.value = item.key;
      opt.textContent = item.label;
      els.filterSubject.appendChild(opt);
    }

    els.filterSubject.value = state.filters.subjectKey;
  }

  function renderGoalAndAlerts(dash) {
    els.weekWindowLabel.textContent = `Rolling 7 local days (${dash.weekStartStr} to ${dash.todayStr})`;

    if (dash.hasGoal) {
      els.goalPercentBadge.textContent = `${dash.rawPercent}%`;
      els.goalProgressbar.setAttribute('aria-valuenow', String(dash.barPercent));
      els.goalProgressFill.style.inlineSize = `${dash.barPercent}%`;
      els.goalProgressFill.dataset.complete = dash.goalReached ? 'true' : 'false';

      const excessNote =
        dash.excessMinutes > 0 ? ` · +${dash.excessMinutes} min over goal` : '';
      els.goalProgressText.textContent = `${dash.weeklyMinutes} / ${dash.goalMinutes} min (${dash.rawPercent}% of ${Core.formatHoursLabel(dash.goalHours)} goal${excessNote})`;
    } else {
      els.goalPercentBadge.textContent = '—';
      els.goalProgressbar.setAttribute('aria-valuenow', '0');
      els.goalProgressFill.style.inlineSize = '0%';
      els.goalProgressFill.dataset.complete = 'false';
      els.goalProgressText.textContent = `${dash.weeklyMinutes} min logged this week · Set a positive weekly goal above`;
    }

    // Alert 1: Inactive Subject Alert
    els.inactiveAlertCard.dataset.status = dash.inactiveAlert.status;
    els.inactiveAlertHeadline.textContent = dash.inactiveAlert.headline;
    els.inactiveAlertDetail.textContent = dash.inactiveAlert.detail;
    els.inactiveSubjectList.replaceChildren();
    if (dash.inactiveAlert.subjects.length > 0) {
      els.inactiveSubjectList.hidden = false;
      for (const item of dash.inactiveAlert.subjects) {
        const li = document.createElement('li');
        li.className = 'alert-tag';
        li.textContent = `${item.subject} · ${item.daysAgo}d ago`;
        els.inactiveSubjectList.appendChild(li);
      }
    } else {
      els.inactiveSubjectList.hidden = true;
    }

    // Alert 2: Weekly Pace / Goal Alert
    els.goalAlertCard.dataset.status = dash.goalAlert.status;
    els.goalAlertHeadline.textContent = dash.goalAlert.headline;
    els.goalAlertDetail.textContent = dash.goalAlert.detail;
  }

  function renderOverviewAndChart(dash) {
    // Weekly Study Time KPI
    els.kpiWeeklyMinutes.textContent = `${dash.weeklyMinutes} min`;
    const sessionWord = dash.weeklySessionsCount === 1 ? 'session' : 'sessions';
    els.kpiWeeklySub.textContent = `${dash.weeklyFormatted} across ${dash.weeklySessionsCount} ${sessionWord} (last 7 days)`;

    // Weakest Subject KPI
    if (dash.weakestSubject) {
      const w = dash.weakestSubject;
      els.kpiWeakestSubject.textContent = w.subject;
      const scopeText = w.inWeeklyWindow ? '' : ' · outside 7-day total';
      els.kpiWeakestSub.textContent = `Lowest confidence: ${w.confidence}/5 (${w.relativeLabel}, ${w.date}${scopeText})`;
    } else {
      els.kpiWeakestSubject.textContent = '—';
      els.kpiWeakestSub.textContent =
        'Log a session to identify your lowest-confidence subject.';
    }

    // Optional Next 25 Minutes card
    if (SHOW_NEXT_25_CARD && dash.next25Recommendation) {
      els.next25Section.hidden = false;
      els.next25Subject.textContent = `${dash.next25Recommendation.subject} — 25 min focused review`;
      els.next25Reason.textContent = dash.next25Recommendation.reason;
    } else if (SHOW_NEXT_25_CARD) {
      els.next25Section.hidden = false;
      els.next25Subject.textContent = 'No recommendation yet';
      els.next25Reason.textContent =
        'Log at least one session to get a priority suggestion based on confidence and recency.';
    } else {
      els.next25Section.hidden = true;
    }

    // Bar Chart (Weekly Minutes by Subject)
    els.subjectChartList.replaceChildren();
    if (dash.chartBars.length === 0) {
      els.chartEmpty.hidden = false;
      els.subjectChartList.hidden = true;
    } else {
      els.chartEmpty.hidden = true;
      els.subjectChartList.hidden = false;

      for (const bar of dash.chartBars) {
        const li = document.createElement('li');
        li.className = 'chart-row';

        const head = document.createElement('div');
        head.className = 'chart-row-head';

        const subjectSpan = document.createElement('span');
        subjectSpan.className = 'chart-subject';
        subjectSpan.textContent = bar.subject;

        const valSpan = document.createElement('span');
        valSpan.className = 'chart-value';
        valSpan.textContent = `${bar.minutes} min (${bar.sharePct}%)`;

        head.append(subjectSpan, valSpan);

        const track = document.createElement('div');
        track.className = 'chart-bar-track';
        track.setAttribute('aria-hidden', 'true');

        const fill = document.createElement('div');
        fill.className = 'chart-bar-fill';
        fill.style.setProperty('--bar-width', `${bar.widthPct}%`);
        track.appendChild(fill);

        li.append(head, track);
        els.subjectChartList.appendChild(li);
      }
    }
  }

  function renderHistory(dash) {
    const filtered = Core.filterSessions(dash.sortedSessions, state.filters);
    els.filterRangeWarning.hidden = !filtered.invalidRange;

    const totalWord = filtered.totalCount === 1 ? 'session' : 'sessions';
    if (filtered.isFiltered) {
      els.historyCount.textContent = `Showing ${filtered.items.length} of ${filtered.totalCount} ${totalWord} (filtered)`;
    } else {
      els.historyCount.textContent = `${filtered.totalCount} ${totalWord} (newest first)`;
    }

    els.historyList.replaceChildren();

    if (filtered.items.length === 0) {
      els.historyList.hidden = true;
      els.historyEmpty.hidden = false;

      if (filtered.totalCount === 0) {
        els.historyEmptyTitle.textContent = 'No study sessions saved yet.';
        els.historyEmptySub.textContent =
          'Log a session using the form or load the sample demo data to explore StudySprint.';
        els.emptyLoadDemoBtn.hidden = false;
      } else {
        els.historyEmptyTitle.textContent = 'No sessions match the active filters.';
        els.historyEmptySub.textContent =
          'Try widening the date range, choosing another subject, or clearing filters.';
        els.emptyLoadDemoBtn.hidden = true;
      }
      return;
    }

    els.historyEmpty.hidden = true;
    els.historyList.hidden = false;

    for (const session of filtered.items) {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.dataset.sessionId = session.id;

      const main = document.createElement('div');
      main.className = 'history-main';

      const primary = document.createElement('div');
      primary.className = 'history-primary';

      const subj = document.createElement('span');
      subj.className = 'history-subject';
      subj.textContent = session.subject;
      primary.appendChild(subj);

      if (session.topic) {
        const topicSpan = document.createElement('span');
        topicSpan.className = 'history-topic';
        topicSpan.textContent = `· ${session.topic}`;
        primary.appendChild(topicSpan);
      }

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const dateSpan = document.createElement('span');
      const relLabel = Core.formatRelativeDateLabel(session.date, dash.todayStr);
      dateSpan.textContent = relLabel ? `${session.date} (${relLabel})` : session.date;
      meta.appendChild(dateSpan);

      const minsBadge = document.createElement('span');
      minsBadge.className = 'meta-badge';
      minsBadge.textContent = `${session.minutes} min`;
      meta.appendChild(minsBadge);

      const confBadge = document.createElement('span');
      confBadge.className =
        session.confidence <= 2 ? 'meta-badge meta-badge-conf-low' : 'meta-badge';
      confBadge.textContent = `Confidence ${session.confidence}/5`;
      meta.appendChild(confBadge);

      const daysAgo = Core.diffCalendarDays(dash.todayStr, session.date);
      if (daysAgo !== null && daysAgo > 6) {
        const oldBadge = document.createElement('span');
        oldBadge.className = 'meta-badge meta-badge-outside';
        oldBadge.textContent = 'Outside 7-day total';
        meta.appendChild(oldBadge);
      }

      main.append(primary, meta);

      const actions = document.createElement('div');
      actions.className = 'history-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute(
        'aria-label',
        `Edit ${session.subject} session on ${session.date}`
      );
      editBtn.addEventListener('click', () => openEditModal(session.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger-outline btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute(
        'aria-label',
        `Delete ${session.subject} session on ${session.date}`
      );
      deleteBtn.addEventListener('click', () => requestDeleteSession(session));

      actions.append(editBtn, deleteBtn);
      li.append(main, actions);
      els.historyList.appendChild(li);
    }
  }

  function render() {
    const todayStr = Core.getLocalTodayString();
    els.sessionDate.max = todayStr;
    els.editDate.max = todayStr;

    const dash = Core.computeDashboard(state.app, todayStr);

    els.clearAllBtn.disabled =
      dash.totalSessionsCount === 0 && state.app.goalHours === null;

    renderGoalAndAlerts(dash);
    renderOverviewAndChart(dash);
    renderSubjectSuggestions(dash.subjectsList);
    renderFilterSubjectOptions(dash.subjectsList);
    renderHistory(dash);
  }

  function openEditModal(sessionId) {
    const target = state.app.sessions.find((item) => item.id === sessionId);
    if (!target) return;

    const todayStr = Core.getLocalTodayString();
    els.editDate.max = todayStr;
    els.editId.value = target.id;
    els.editDate.value = target.date;
    els.editSubject.value = target.subject;
    els.editMinutes.value = String(target.minutes);
    setCheckedConfidence(els.editForm, 'editConfidence', target.confidence);
    els.editTopic.value = target.topic || '';
    clearSessionFormErrors('edit');

    els.editDialog.showModal();
  }

  function requestDeleteSession(session) {
    openConfirmDialog({
      title: 'Delete study session?',
      body: `Delete ${session.subject} (${session.minutes} min on ${session.date})? All dashboard totals and alerts will recalculate immediately.`,
      confirmLabel: 'Delete session',
      confirmVariant: 'danger',
      onConfirm: () => {
        state.app = Core.deleteSessionFromState(state.app, session.id);
        persistState();
        render();
        announce(`Deleted ${session.subject} session.`);
      },
    });
  }

  function handleLoadDemoClick() {
    const todayStr = Core.getLocalTodayString();
    const loadNow = () => {
      state.app = Core.buildDemoFixtures(todayStr);
      state.filters = { subjectKey: '', fromDate: '', toDate: '' };
      els.filterFrom.value = '';
      els.filterTo.value = '';
      els.goalHoursInput.value = String(state.app.goalHours);
      setControlError(els.goalHoursInput, '');
      persistState();
      render();
      announce('Loaded 5 demo study sessions and a 6 hour weekly goal.');
    };

    if (state.app.sessions.length > 0) {
      const count = state.app.sessions.length;
      const word = count === 1 ? 'session' : 'sessions';
      openConfirmDialog({
        title: 'Replace existing sessions with demo data?',
        body: `You currently have ${count} saved ${word}. Loading demo data will replace them and set the weekly goal to 6 hours.`,
        confirmLabel: 'Replace with demo data',
        confirmVariant: 'danger',
        onConfirm: loadNow,
      });
    } else {
      loadNow();
    }
  }

  function handleClearAllClick() {
    openConfirmDialog({
      title: 'Clear all saved data?',
      body: 'This will remove all saved study sessions and clear your weekly goal on this device.',
      confirmLabel: 'Clear all data',
      confirmVariant: 'danger',
      onConfirm: () => {
        state.app = Core.createEmptyState();
        state.filters = { subjectKey: '', fromDate: '', toDate: '' };
        els.filterFrom.value = '';
        els.filterTo.value = '';
        els.goalHoursInput.value = '';
        setControlError(els.goalHoursInput, '');
        persistState();
        render();
        announce('Cleared all study sessions and weekly goal.');
      },
    });
  }

  function handleSessionSubmit(formEl, isEdit) {
    const todayStr = Core.getLocalTodayString();
    const dateInput = isEdit ? els.editDate : els.sessionDate;
    const subjectInput = isEdit ? els.editSubject : els.sessionSubject;
    const minutesInput = isEdit ? els.editMinutes : els.sessionMinutes;
    const confidenceGroup = isEdit ? els.editConfidenceGroup : els.sessionConfidenceGroup;
    const topicInput = isEdit ? els.editTopic : els.sessionTopic;
    const radioName = isEdit ? 'editConfidence' : 'confidence';

    const validation = Core.validateSessionInput(
      {
        date: dateInput.value,
        subject: subjectInput.value,
        minutes: minutesInput.value,
        confidence: getCheckedConfidence(formEl, radioName),
        topic: topicInput.value,
      },
      todayStr,
      {
        badDateInput: Boolean(dateInput.validity?.badInput),
        badMinutesInput: Boolean(minutesInput.validity?.badInput),
      }
    );

    setControlError(dateInput, validation.errors.date || '');
    setControlError(subjectInput, validation.errors.subject || '');
    setControlError(minutesInput, validation.errors.minutes || '');
    setFieldsetError(confidenceGroup, validation.errors.confidence || '');
    setControlError(topicInput, validation.errors.topic || '');

    if (!validation.valid) {
      if (validation.errors.date) {
        dateInput.focus();
      } else if (validation.errors.subject) {
        subjectInput.focus();
      } else if (validation.errors.minutes) {
        minutesInput.focus();
      } else if (validation.errors.confidence) {
        const firstRadio = formEl.querySelector(`input[name="${radioName}"]`);
        firstRadio?.focus();
      } else if (validation.errors.topic) {
        topicInput.focus();
      }
      return;
    }

    if (isEdit) {
      const targetId = els.editId.value;
      state.app = Core.updateSessionInState(state.app, targetId, validation.value);
      persistState();
      els.editDialog.close('saved');
      render();
      announce(`Updated ${validation.value.subject}, ${validation.value.minutes} minutes.`);
    } else {
      const id = generateSessionId();
      state.app = Core.addSessionToState(state.app, validation.value, id);
      persistState();

      // Clear entry fields while keeping today's date ready for rapid logging
      subjectInput.value = '';
      minutesInput.value = '';
      topicInput.value = '';
      setCheckedConfidence(formEl, 'confidence', null);
      dateInput.value = Core.getLocalTodayString();
      clearSessionFormErrors('add');

      render();
      announce(`Added ${validation.value.subject}, ${validation.value.minutes} minutes.`);
    }
  }

  function wireDialogBehaviors() {
    // Fallback for browsers without native closedby="any" light dismiss
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      els.confirmDialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, els.confirmDialog);
      });
      els.confirmDialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, els.confirmDialog)) {
          els.confirmDialog.close('cancel');
        }
      });
    }

    els.confirmDialog.addEventListener('close', () => {
      const result = els.confirmDialog.returnValue;
      els.confirmDialog.returnValue = '';
      const handler = state.confirmHandler;
      state.confirmHandler = null;
      if (result === 'confirm' && typeof handler === 'function') {
        handler();
      }
    });

    els.editDialog.addEventListener('close', () => {
      els.editDialog.returnValue = '';
      clearSessionFormErrors('edit');
    });

    els.editCancelBtn.addEventListener('click', () => els.editDialog.close('cancel'));
    els.editCloseX.addEventListener('click', () => els.editDialog.close('cancel'));
  }

  function wireEvents() {
    els.quickLogBtn.addEventListener('click', () => {
      els.sessionFormCard.scrollIntoView({ block: 'start' });
      els.sessionSubject.focus();
    });

    els.loadDemoBtn.addEventListener('click', handleLoadDemoClick);
    els.emptyLoadDemoBtn.addEventListener('click', handleLoadDemoClick);
    els.clearAllBtn.addEventListener('click', handleClearAllClick);

    els.setTodayBtn.addEventListener('click', () => {
      els.sessionDate.value = Core.getLocalTodayString();
      setControlError(els.sessionDate, '');
      els.sessionDate.focus();
    });

    document.querySelectorAll('.chip-btn[data-minutes]').forEach((chip) => {
      chip.addEventListener('click', () => {
        els.sessionMinutes.value = chip.dataset.minutes;
        setControlError(els.sessionMinutes, '');
      });
    });

    // Goal form submission & input error clearing
    els.goalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = Core.validateGoalInput(els.goalHoursInput.value, {
        badInput: Boolean(els.goalHoursInput.validity?.badInput),
      });
      if (!res.valid) {
        setControlError(els.goalHoursInput, res.error);
        els.goalHoursInput.focus();
        return;
      }
      setControlError(els.goalHoursInput, '');
      state.app = Core.setGoalInState(state.app, res.hours);
      els.goalHoursInput.value = String(res.hours);
      persistState();
      render();
      announce(`Saved weekly goal of ${res.hours} hours.`);
    });

    els.goalHoursInput.addEventListener('input', () => {
      if (els.goalHoursInput.getAttribute('aria-invalid') === 'true') {
        setControlError(els.goalHoursInput, '');
      }
    });

    // Session Add form
    els.sessionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSessionSubmit(els.sessionForm, false);
    });

    [els.sessionDate, els.sessionSubject, els.sessionMinutes, els.sessionTopic].forEach((el) => {
      el.addEventListener('input', () => {
        if (el.getAttribute('aria-invalid') === 'true') {
          setControlError(el, '');
        }
      });
    });

    els.sessionForm.querySelectorAll('input[name="confidence"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        setFieldsetError(els.sessionConfidenceGroup, '');
      });
    });

    // Edit form
    els.editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSessionSubmit(els.editForm, true);
    });

    [els.editDate, els.editSubject, els.editMinutes, els.editTopic].forEach((el) => {
      el.addEventListener('input', () => {
        if (el.getAttribute('aria-invalid') === 'true') {
          setControlError(el, '');
        }
      });
    });

    els.editForm.querySelectorAll('input[name="editConfidence"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        setFieldsetError(els.editConfidenceGroup, '');
      });
    });

    // Filter controls (F4)
    els.filterSubject.addEventListener('change', () => {
      state.filters.subjectKey = els.filterSubject.value;
      render();
    });

    els.filterFrom.addEventListener('change', () => {
      state.filters.fromDate = els.filterFrom.value;
      render();
    });

    els.filterTo.addEventListener('change', () => {
      state.filters.toDate = els.filterTo.value;
      render();
    });

    els.clearFiltersBtn.addEventListener('click', () => {
      state.filters = { subjectKey: '', fromDate: '', toDate: '' };
      els.filterSubject.value = '';
      els.filterFrom.value = '';
      els.filterTo.value = '';
      render();
      announce('Cleared history filters.');
    });

    wireDialogBehaviors();
  }

  function init() {
    const loaded = Core.loadStateFromStorage(window.localStorage);
    state.app = loaded.state;
    els.storageWarning.hidden = loaded.storageOk;

    if (state.app.goalHours !== null) {
      els.goalHoursInput.value = String(state.app.goalHours);
    }

    const todayStr = Core.getLocalTodayString();
    els.sessionDate.value = todayStr;
    els.sessionDate.max = todayStr;

    wireEvents();
    render();
  }

  init();
})();
