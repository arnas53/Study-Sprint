# StudySprint

StudySprint is a fast, mobile-first study planner built for school students to answer one question: **"What should I revise next?"**

It runs completely offline in the browser with plain HTML, CSS, and JavaScript, `localStorage` persistence, and relative paths (`./`) ready for GitHub Pages—no login, backend, API keys, paid services, or remote assets required.

## Screenshots

### Desktop View (`1280x800`)
![StudySprint Desktop Overview alongside Session Form](./screenshots/desktop-overview.png)

### Desktop History & Filters (`1280x800`)
![StudySprint Study History with Filters and Edit/Delete Actions](./screenshots/desktop-history.png)

### Mobile Top View (`360x740`)
![StudySprint Mobile View at 360px showing Goal, Alerts, and Log study CTA](./screenshots/mobile-top.png)

---

## Quick Start & Local Preview

1. Open a terminal inside the `studysprint` directory:
   ```sh
   cd /Users/arnaspal/.gemini/antigravity/scratch/studysprint
   ```
2. Start a local static file server:
   ```sh
   python3 -m http.server 8765 --bind 127.0.0.1
   ```
3. Open **http://127.0.0.1:8765/** in your browser.
4. *(Optional)* Run the unit test suite (requires Node.js 18+):
   ```sh
   node --test tests/core.test.js
   ```

## Project Structure

- `index.html` — Semantic landmarks, goal & session forms, live alerts, bar chart, history filters, and native `<dialog>` edit/confirmation modals
- `css/styles.css` — Mobile-first responsive CSS (`360px`+), cascade layers, high-contrast `:focus-visible`, container queries, and `prefers-reduced-motion` support
- `js/core.js` — Pure calculation engine, local calendar date helpers, input validation, stable sorting, filtering, demo fixtures, and safe `localStorage` serialization
- `js/app.js` — DOM rendering, accessible error linking (`aria-invalid` / `aria-describedby`), modal workflows, and live screen-reader announcements
- `tests/core.test.js` — Automated unit tests covering date math, validation, F1–F6 calculations, ties, boundaries, and storage recovery
- `screenshots/` — Captured desktop (`1280x800`) and mobile (`360x740`) screenshots from browser verification

---

## Required Features Mapped (F1–F6)

| ID | Requirement | Implementation |
| --- | --- | --- |
| **F1** | Add a session (`date`, `subject`, positive whole `minutes`, integer `confidence` 1–5, optional `topic`), rejecting blanks, impossible dates, future dates, and invalid numbers | `#session-form` in `index.html` + `validateSessionInput()` in `js/core.js` + accessible inline validation in `js/app.js` |
| **F2** | Saved history newest-first with stable same-day ordering, browser persistence across refresh/reopen, and safe `"Load demo data"` action | `sortSessionsNewestFirst()` + `localStorage` (`studysprint.v1.state`) + `#load-demo-btn` opening `#confirm-dialog` whenever existing sessions are present |
| **F3** | Edit and delete any session with delete confirmation and immediate recalculation of dashboard, chart, progress, and alerts | Per-row `Edit` (opens `#edit-dialog`) and `Delete` (opens `#confirm-dialog`) actions calling `render()` immediately |
| **F4** | Filter history by subject and inclusive date range with `"Clear filters"` without altering overall dashboard totals | `<search>` filter bar (`#filter-subject`, `#filter-from`, `#filter-to`, `#clear-filters-btn`) applying `filterSessions()` strictly to the history list |
| **F5** | Positive weekly goal in hours, total weekly study time, subject bar chart, weakest subject, and goal progress (bar capped at 100% while real totals remain visible) | `validateGoalInput()` + `computeDashboard()` rendering `#goal-progressbar`, `#kpi-weekly-minutes`, `#kpi-weakest-subject`, and `#subject-chart-list` |
| **F6** | Live Inactive Subject Alert (`>= 3` local days since most recent session) and Live Goal Remaining Alert (`X min short` or `"Goal reached."`), with clear empty states and no `NaN`/negatives | `#inactive-alert-card` and `#goal-alert-card` updated live in `renderGoalAndAlerts()` |
| **Bonus** | Optional `"Next 25 minutes"` card (added after F1–F6 passed) | `#next25-section` using a deterministic rule combining low recent confidence and days since last study (no AI) |

---

## Calculation Rules

- **Local Calendar Dates (No UTC Drift):** Today's date is derived from local wall-clock getters (`getFullYear()`, `getMonth() + 1`, `getDate()`). Calendar day arithmetic (`addDaysToLocalDate`, `diffCalendarDays`) converts valid `YYYY-MM-DD` dates to exact integer day counts so Daylight Saving Time transitions never cause off-by-one shifts.
- **Rolling 7-Day Weekly Window:** Weekly total study time, goal progress, and the subject bar chart include sessions from **`today` plus the preceding 6 local calendar days** (`0 <= daysAgo <= 6`). Older sessions remain in Study History and subject activity tracking, and are flagged in history as `"Outside 7-day total"`.
- **Same-Day History Stability:** History sorts by `date` descending, then by monotonic `createdSeq` descending (preserved when editing a session so edits do not jump rows), then `id` ascending.
- **Weakest Subject & Tie-Break:** Evaluates all saved sessions to find the **lowest recorded confidence (1–5)**. If tied:
  1. **Most recent lowest-confidence entry date** wins (newer date over older date).
  2. **Alphabetical subject name** (`A–Z`, case-insensitive) breaks any remaining tie.
- **Goal Progress & Remaining Time:** `goalMinutes = Math.round(goalHours * 60)`. Progress bar width caps at `100%` (`Math.min(100, rawPercent)`), while the badge and caption always show the real percentage and total minutes (e.g. `270 / 180 min (150% of 3h goal · +90 min over goal)`). Remaining time uses `Math.max(0, goalMinutes - weeklyMinutes)` and displays `"Goal reached."` once met or exceeded.
- **Inactive Subject Alert:** Groups saved sessions case-insensitively by subject and checks each subject's **most recent** session date. Any subject with `daysSinceLast >= 3` local calendar days is flagged; logging or updating a session for that subject today clears or updates the alert immediately.
- **Next 25 Minutes Rule (Explainable, Non-AI):** Ranks each logged subject by `priorityScore = (6 - latestConfidence) * 3 + min(daysSinceLast, 14)`, breaking ties by lower latest confidence, longer gap since last study, lower historical minimum confidence, and alphabetical name.

---

## Tools, AI & Libraries Used

- **AI Coding Assistant / Environment:** Google Antigravity (powered by Gemini)
- **Web Guidance Tooling:** `modern-web-guidance` CLI (used for best practices on native `<dialog>`, form validation/ARIA, accessibility, and responsive CSS layout)
- **Runtime Libraries / Frameworks:** None — built entirely with vanilla HTML5, CSS3, and JavaScript (no external CDNs, font hosts, or build bundlers)
- **Testing & Preview Tools:** Node.js `v22.23.1` (`node:test`), Python 3 (`http.server`), and Antigravity's headless browser verifier for desktop (`1280x800`) and mobile (`360x740`) checks

---

## Publishing on GitHub Pages

Because all assets use relative paths (`./css/styles.css`, `./js/core.js`, `./js/app.js`), StudySprint works both at a root domain and under a repository subpath (`https://<username>.github.io/<repo>/`):

1. Create a new GitHub repository (for example, `studysprint`) and push the contents of this folder (`index.html`, `css/`, `js/`, `README.md`, etc.) to the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose branch **`main`** and folder **`/ (root)`**, then click **Save**.
4. Wait ~1–2 minutes for GitHub Pages to build, then open your published `https://<username>.github.io/<repo>/` URL.

---

## 2–3 Minute Demo Recording Outline (All Six Features)

- **0:00–0:25 — Problem, Empty State & Validation (F1, F5):**
  Introduce StudySprint ("What should I revise next?"). Show the clean empty state (no `NaN` or negative numbers). Briefly submit invalid goal (`0` or blank) and invalid session inputs (blank fields, future date, `12.5` minutes) to show clear inline rejection.
- **0:25–0:55 — Load Demo Data & Weekly Window (F2, F5, F6):**
  Click **Load demo data**. Point out the 6h goal, **270 min** weekly total, **75%** progress, **90 min short** pace alert, **Science** weakest subject (`2/5`) and **Inactive Subject Alert** (`3 days ago`), weekly bar chart (`Maths 150`, `English 60`, `Science 60`), and the 7-day-old `English 120 min` row visible in history while excluded from weekly totals. Also show the `"Next 25 minutes"` card picking `Science` with a clear non-AI explanation.
- **0:55–1:30 — Add Session & Clear Alert (F1, F6):**
  Log `Science`, `30` min, today's date, confidence `4`. Show the immediate jump to **300 min**, **60 min short**, and the Inactive Subject Alert clearing to **All subjects active**. Click **Load demo data** again briefly and cancel the confirmation modal to prove overwrite protection.
- **1:30–2:00 — Edit, Refresh Persistence & Delete (F2, F3):**
  Click **Edit** on the new `Science` session, change `30` → `45` min, and save (**315 min**, **45 min short**). Reload the browser tab to confirm `315 min` and the edited session survive refresh via `localStorage`. Click **Delete**, confirm in the dialog, and show the dashboard returning immediately to **270 min** and flagging `Science` again.
- **2:00–2:30 — Filters & Exceeded Goal (F4, F5, F6):**
  Filter history by **English** (`Showing 2 of 5 sessions`) and then an inclusive date range (`today` to `today`) while pointing out weekly totals stay **270 min**. Click **Clear filters**. Change the weekly goal to `3` hours (`180 min`) to demonstrate **150%** real totals visible while the bar caps at `100%` and the alert reads **"Goal reached."**. Reset goal back to `6` hours.
- **2:30–2:50 — Mobile-First 360px View:**
  Switch browser width to `360px`. Show **Log study** CTA, Goal, and Alerts high on the page, readable horizontal bars, large tap targets, and zero horizontal overflow.

---

## Verification Status

### Automated & Headless Browser Checks Passed
- **Unit tests (`node --test tests/core.test.js`):** 8/8 test blocks passed covering local calendar date helpers, DST/month/year rollovers, F1 invalid inputs, demo fixtures (`270 min`, `75%`, `90 min short`), add/edit/delete math (`300` → `315` → `270`), same-day stable sorting, F4 filter isolation, empty state, goal met/exceeded, inactive 2-day vs 3-day boundaries, confidence tie-breaks, and storage recovery.
- **Headless browser tests (`http://127.0.0.1:8765/`):** Verified at desktop (`1280x800`) and mobile (`360x740`) viewports with zero console/page errors: empty states, invalid goals/sessions, impossible date rejection, demo load + overwrite confirmation, add/edit/delete + page reload persistence, filters + Clear filters, exceeded goal (`150%` text with `100%` capped bar), confidence ties, Next 25 minutes card, keyboard `Tab` focus rings (`:focus-visible`), and zero horizontal overflow at `360px`.

### Still Needs Manual Verification
- **Real physical phone testing:** Touch ergonomics, native mobile date picker UX, and virtual keyboard behavior on an actual iOS/Android handset (not yet tested on physical hardware).
- **Assistive technology testing:** Real screen-reader traversal with VoiceOver (macOS/iOS) or TalkBack (Android).
- **Live GitHub Pages deployment:** Opening the published `https://<username>.github.io/<repo>/` URL after you push to GitHub.
