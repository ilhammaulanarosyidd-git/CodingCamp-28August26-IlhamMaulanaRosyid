# Implementation Plan: To Do List Life Dashboard

## Overview

Build a fully client-side, single-page productivity dashboard using only HTML, CSS, and Vanilla JavaScript. All logic lives in three files: `index.html`, `css/styles.css`, and `js/app.js`. Data persists exclusively via `localStorage`. The six functional modules — `StorageManager`, `ThemeController`, `GreetingPanel`, `FocusTimer`, `TaskManager`, and `QuickLinks` — are implemented as plain objects inside a single IIFE, wired together by an `init()` function called on `DOMContentLoaded`.

---

## Tasks

- [ ] 1. Scaffold project structure and HTML skeleton
  - [-] 1.1 Create the three project files: `index.html`, `css/styles.css`, and `js/app.js`
    - `index.html` must include: `<link>` to `css/styles.css`, a `<script>` tag in `<head>` for the pre-paint theme snippet, and a `<script>` tag at bottom of `<body>` for `js/app.js`
    - Add semantic sectioning elements: `<header>` (theme toggle), `<section id="greeting">`, `<section id="focus-timer">`, `<section id="task-manager">`, `<section id="quick-links">`
    - `css/styles.css` must declare `:root` custom properties and `[data-theme="dark"]` overrides as specified in the design
    - `js/app.js` must open and close with an IIFE; define the `init()` function bound to `DOMContentLoaded`
    - _Requirements: 17.1, 17.2, 17.3_

  - [-] 1.2 Add CSS layout and base responsive styles
    - Implement CSS Grid layout matching the design's four-row structure: header, greeting, two-column middle (timer + tasks), quick links
    - Add responsive breakpoint at 768 px collapsing the two-column middle section to single column
    - Add base typography, button resets, and input resets using custom property tokens only
    - _Requirements: 17.1, 17.2_

- [x] 2. Implement `StorageManager`
  - [x] 2.1 Implement `StorageManager.isAvailable()`, `get()`, `set()`, and `remove()`
    - `isAvailable()`: attempt a test write/read/delete in a try/catch; return boolean
    - `get(key)`: call `localStorage.getItem`, wrap `JSON.parse` in try/catch — on `SyntaxError` log a console.warn, call `localStorage.removeItem(key)`, return `null`
    - `set(key, value)`: call `JSON.stringify` then `localStorage.setItem` inside try/catch; return `true` on success, `false` on any thrown error
    - `remove(key)`: call `localStorage.removeItem(key)` inside try/catch
    - Define all six storage key constants: `dashboard_tasks`, `dashboard_links`, `dashboard_theme`, `dashboard_username`, `dashboard_pomodoro_duration`, `dashboard_sort_preference`
    - _Requirements: 16.1, 16.2, 16.3, 16.4_

  - [ ]* 2.2 Write property test for `StorageManager` storage round-trip
    - **Property 1: Storage round-trip preserves data**
    - Set up Jest + jsdom + fast-check as dev dependencies in a `test/` directory; mock `localStorage` with a Map-backed stub
    - Assert that `StorageManager.set(key, value)` followed by `StorageManager.get(key)` deep-equals the original value for arbitrary Task and Link objects
    - **Validates: Requirements 16.2, 16.3**

  - [ ]* 2.3 Write unit tests for `StorageManager` error paths
    - Test that `get()` returns `null` and removes the key when stored value is malformed JSON
    - Test that `set()` returns `false` when `localStorage.setItem` throws (simulate quota error)
    - Test that `isAvailable()` returns `false` when storage throws
    - _Requirements: 16.4_

- [x] 3. Implement `ThemeController`
  - [x] 3.1 Implement `ThemeController.applyThemeBeforePaint()` inline head script
    - Add a small `<script>` block in `<head>` (before any `<link>`) that reads `dashboard_theme` from `localStorage` and sets `document.body.dataset.theme` synchronously
    - This function must NOT be inside the IIFE; it runs before the IIFE loads
    - Fall back to `"light"` if key is missing or `localStorage` throws
    - _Requirements: 15.6, 15.7, 15.8_

  - [x] 3.2 Implement `ThemeController.init()`, `toggle()`, and `getActive()`
    - `init()`: wire the toggle button's click handler to `toggle()`; set the button's `aria-label` and icon to reflect the current theme loaded from `StorageManager`
    - `toggle()`: flip `document.body.dataset.theme`, update toggle button `aria-label` and icon, call `StorageManager.set('dashboard_theme', newTheme)`; complete within 100 ms (CSS transition handles the rest)
    - `getActive()`: return `document.body.dataset.theme`
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

  - [ ]* 3.3 Write property test for theme toggle involution
    - **Property 11: Theme toggle is an involution**
    - For each initial theme value (`"light"`, `"dark"`): set `document.body.dataset.theme`, call `toggle()` twice, assert `dataset.theme` and storage value equal the original
    - **Validates: Requirements 15.2, 15.5**

- [x] 4. Implement `GreetingPanel`
  - [x] 4.1 Implement `getGreetingPeriod(hour)` pure function and `GreetingPanel.renderTime()` / `renderDate()`
    - `getGreetingPeriod(hour)`: return `"morning"` (5–11), `"afternoon"` (12–17), `"evening"` (18–21), `"night"` (22–4) for any integer 0–23
    - `renderTime()`: call `new Date()` in a try/catch; format as HH:MM 24-hour; on error render the error state message in the time slot
    - `renderDate()`: format as "Weekday, DD Month YYYY"
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4_

  - [ ]* 4.2 Write property test for greeting period full coverage
    - **Property 2: Greeting period covers all hours without gaps**
    - For every integer 0–23, assert `getGreetingPeriod(hour)` returns exactly one of `["morning","afternoon","evening","night"]`
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4**

  - [x] 4.3 Implement `GreetingPanel.renderGreeting()`, `saveName()`, `clearName()`, and `startClock()`
    - `renderGreeting()`: compose "[Time-of-Day Salutation], [display name]" (or salutation alone if no name); read username from `StorageManager`
    - `saveName(name)`: trim input; reject if empty or > 50 chars with inline error message; call `StorageManager.set`; on storage failure display error but keep name in session
    - `clearName()`: call `StorageManager.remove('dashboard_username')`; re-render greeting without a name
    - `startClock()`: call `renderTime()`, `renderDate()`, `renderGreeting()` immediately on load; then `setInterval` every 60 seconds to update time and re-evaluate greeting period
    - `init()`: load saved name from storage; wire name input submit handler; call `startClock()`
    - _Requirements: 1.1, 1.3, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ]* 4.4 Write property test for username round-trip persistence
    - **Property 10: Username round-trip persists and loads correctly**
    - For arbitrary strings of 1–50 chars: save via `saveName()`, read from storage, assert equality
    - For strings > 50 chars: assert `saveName()` rejects without persisting
    - **Validates: Requirements 3.3, 3.4, 3.5**

  - [ ]* 4.5 Write unit tests for `GreetingPanel` boundary cases
    - `getGreetingPeriod()` returns correct string at every boundary hour: 0, 5, 11, 12, 17, 18, 21, 22, 23
    - `renderTime()` renders error state when `new Date()` throws
    - `saveName()` with 50-char name succeeds; 51-char name fails
    - _Requirements: 1.4, 2.1, 2.2, 2.3, 2.4, 3.5_

- [x] 5. Checkpoint — StorageManager, ThemeController, GreetingPanel
  - Ensure all tests pass; verify in browser that theme applies before paint, clock renders within 1 second on load, and greeting updates correctly. Ask the user if questions arise.

- [x] 6. Implement `FocusTimer`
  - [x] 6.1 Implement `FocusTimer._formatTime(seconds)` and in-memory state initialization
    - `_formatTime(sec)`: convert integer 0–5999 to zero-padded `"MM:SS"` string; SS component must be 00–59
    - Initialize state fields: `_intervalId = null`, `_remainingSeconds`, `_isRunning = false`, `_configuredMinutes`, `_pendingMinutes = null`
    - `init()`: load saved `dashboard_pomodoro_duration` from storage (fall back to 25); set `_configuredMinutes` and `_remainingSeconds`; call `_render()`; wire Start, Stop, Reset button handlers and duration input save handler
    - _Requirements: 4.1, 5.1, 5.4_

  - [ ]* 6.2 Write property test for timer format validity
    - **Property 9: Timer format is always valid MM:SS**
    - For all integers 0–5999: assert `_formatTime(n)` matches `/^\d{2}:\d{2}$/` and seconds component ≤ 59
    - **Validates: Requirements 4.1**

  - [x] 6.3 Implement `FocusTimer.start()`, `stop()`, `_tick()`, and `_render()`
    - `start()`: guard with `_isRunning`; create `setInterval` calling `_tick()` every 1000 ms; set `_isRunning = true`
    - `_tick()`: decrement `_remainingSeconds`; call `_render()`; when reaching 0 call `clearInterval`, set `_isRunning = false`, display completion status message
    - `stop()`: guard with `!_isRunning`; call `clearInterval(_intervalId)`; set `_isRunning = false`; retain displayed remaining time
    - `_render()`: update the timer display element with `_formatTime(_remainingSeconds)` and toggle completion/running CSS state classes
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [x] 6.4 Implement `FocusTimer.reset()` and `saveDuration(min)`
    - `reset()`: call `clearInterval`; set `_isRunning = false`; if `_pendingMinutes` is set apply it to `_configuredMinutes` and clear `_pendingMinutes`; set `_remainingSeconds = _configuredMinutes * 60`; fall back to 1500 (25:00) when `_configuredMinutes` is null/NaN/invalid; call `_render()`
    - `saveDuration(min)`: validate that input is a whole integer 1–120; on failure display error message and preserve current duration unchanged; on success call `StorageManager.set('dashboard_pomodoro_duration', min)` and show success indicator; if timer running, store in `_pendingMinutes` instead of applying immediately; if not running, apply immediately and call `_render()`
    - _Requirements: 4.8, 4.9, 5.2, 5.3, 5.5, 5.6, 5.7_

  - [ ]* 6.5 Write unit tests for `FocusTimer` edge cases
    - `start()` called twice does not create two intervals (check `_isRunning` guard)
    - `stop()` while not running is a no-op
    - `reset()` with null/NaN `_configuredMinutes` restores to 1500 s (25:00)
    - `saveDuration()` rejects 0, 121, non-integer, and non-numeric values
    - `_formatTime`: 0 → `"00:00"`, 59 → `"00:59"`, 60 → `"01:00"`, 1500 → `"25:00"`, 5999 → `"99:59"`
    - _Requirements: 4.5, 4.7, 4.9, 5.2, 5.5_

- [ ] 7. Implement `TaskManager`
  - [x] 7.1 Implement `TaskManager._validate()` and `_createTask()`
    - `_validate(title, excludeId?)`: trim title; reject empty/whitespace-only; reject length > 500 (add mode) or > 255 (edit mode, when `excludeId` is provided); perform case-insensitive duplicate check against all tasks (completed and incomplete) excluding `excludeId`; return `{ valid: boolean, error: string | null }`
    - `_createTask(title)`: return a Task object with UUID (via `generateId()`), trimmed title, `completed: false`, `createdAt: new Date().toISOString()`
    - Add `generateId()` utility using `crypto.randomUUID()` with the design's fallback
    - _Requirements: 6.1, 6.5, 6.6, 7.1, 7.2, 7.3, 7.4, 8.7_

  - [ ]* 7.2 Write property test for task validation rejection
    - **Property 4: Whitespace and duplicate titles are always rejected**
    - For arbitrary non-empty task lists: assert `_validate(whitespaceString, tasks)` returns `{ valid: false }` and `_validate(tasks[0].title.toUpperCase(), tasks)` returns `{ valid: false }`
    - **Validates: Requirements 6.5, 7.1, 7.2, 7.3**

  - [x] 7.3 Implement `TaskManager.addTask()`, `deleteTask()`, and `toggleComplete()`
    - `addTask(title)`: call `_validate()`; on failure show inline error and return; on success call `_createTask()`, push to in-memory array, call `_saveAndRender()`; on storage failure show error but keep task in session list
    - `deleteTask(id)`: filter task from array by id; call `_saveAndRender()`; on storage failure show error; when list becomes empty show empty-state message
    - `toggleComplete(id)`: flip `completed` on matching task; call `_saveAndRender()`; on storage failure show error but retain updated status in session
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.7, 9.1, 9.2, 9.3, 9.4, 9.5, 10.1, 10.2, 10.3, 10.4, 10.5_

  - [ ]* 7.4 Write property test for task addition list integrity
    - **Property 3: Task addition preserves list integrity**
    - For arbitrary task arrays and a non-duplicate valid title: assert `addTask()` increases length by exactly 1 and new task has `completed = false`
    - **Validates: Requirements 6.2, 6.3, 16.6**

  - [ ]* 7.5 Write property test for completion toggle involution
    - **Property 6: Completion toggle is an involution**
    - For arbitrary tasks: call `toggleComplete` twice; assert `completed` is restored to original value
    - **Validates: Requirements 9.2, 9.3, 9.4**

  - [ ]* 7.6 Write property test for task deletion removes exactly one
    - **Property 12: Task deletion removes exactly one task**
    - For non-empty task lists: delete the first task; assert length decreases by 1 and deleted id is absent
    - **Validates: Requirements 10.2, 10.3**

  - [x] 7.7 Implement `TaskManager.editTask()` with single-edit-mode guard
    - `editTask(id, newTitle)`: call `_validate(newTitle.trim(), id)` (edit mode); on failure show inline error, retain original title, return; on success update `title` on the matching task object without touching `id`, `completed`, or `createdAt`; call `_saveAndRender()`
    - Enforce single-edit-mode: track `_editingId`; when edit control is activated for a task while another is in edit mode, cancel the previous edit silently before opening the new one
    - Cancel edit: discard changes, restore original title display within 100 ms
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9_

  - [ ]* 7.8 Write property test for task edit preserves unmodified fields
    - **Property 5: Task edit preserves all unmodified fields**
    - For arbitrary tasks and valid new titles: assert `editTask()` leaves `id`, `completed`, and `createdAt` byte-for-byte identical
    - **Validates: Requirements 8.3, 8.4**

  - [-] 7.9 Implement `TaskManager.sort()`, `render()`, `_saveAndRender()`, and `init()`
    - `sort(criterion)`: apply comparator to in-memory array copy — `"az"`/`"za"` by `title.toLowerCase()`, `"incomplete-first"`/`"completed-first"` with stable secondary sort by `createdAt`; re-render within 100 ms; call `StorageManager.set('dashboard_sort_preference', criterion)`
    - `render()`: iterate task array, build task item DOM nodes with completion toggle, edit control, and delete control; apply current sort before render; show empty-state message when array is empty
    - `_saveAndRender()`: call `StorageManager.set('dashboard_tasks', tasks)`; call `render()`
    - `init()`: load tasks and sort preference from storage (defaults: `[]`, `"az"`); wire add-task form submit; wire sort control change handler; call `render()`
    - _Requirements: 6.1, 6.4, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [ ]* 7.10 Write property test for sort produces stable permutation
    - **Property 7: Sort produces a stable permutation**
    - For arbitrary task arrays and all four sort criteria: assert `sortTasks()` returns same count and same `id` values as input with no mutations
    - **Validates: Requirements 11.2**

  - [ ]* 7.11 Write unit tests for `TaskManager` boundary cases
    - `_validate()` rejects: empty string, whitespace-only, > 500 chars (add), > 255 chars (edit), case-insensitive duplicate across completed and incomplete tasks
    - Sort comparators produce correct ordering for each of the four criteria with known task sets
    - _Requirements: 6.5, 6.6, 7.1, 7.2, 7.3, 8.5, 8.6, 8.7, 11.1_

- [~] 8. Checkpoint — FocusTimer and TaskManager
  - Ensure all tests pass; verify in browser that timer counts down and stops at 00:00, tasks can be added/edited/deleted/sorted/toggled, and storage persists across page reloads. Ask the user if questions arise.

- [x] 9. Implement `QuickLinks`
  - [x] 9.1 Implement `QuickLinks._validate()` and `_createLink()`
    - `_validate(label, url)`: reject empty label; reject label > 100 chars; reject empty URL; reject URL that does not start with `http://` or `https://`; reject URL > 2048 chars; return `{ valid: boolean, error: string | null }`
    - `_createLink(label, url)`: return a Link object with UUID, trimmed label, trimmed URL
    - _Requirements: 13.1, 13.4, 13.5_

  - [ ]* 9.2 Write property test for URL validation partitioning
    - **Property 8: URL validation correctly partitions valid and invalid URLs**
    - For arbitrary strings not starting with `http://` or `https://`: assert `_validate(validLabel, badUrl).valid === false`
    - For arbitrary strings starting with `http://` or `https://` with valid label: assert `_validate(label, url).valid === true`
    - **Validates: Requirements 13.4, 13.5, 12.5**

  - [x] 9.3 Implement `QuickLinks.addLink()`, `deleteLink()`, `render()`, `_saveAndRender()`, and `init()`
    - `addLink(label, url)`: call `_validate()`; on failure show inline validation error, retain input field values; on success call `_createLink()`, push to array, call `_saveAndRender()`; disable submission control until `StorageManager.set()` completes; on storage failure show error but keep link in session list
    - `deleteLink(id)`: filter link from array by id; call `_saveAndRender()`; delete must complete within 200 ms; persist before considered complete; show empty-state message when list is empty
    - `render()`: iterate link array; render each Link as a `<button>` with `target="_blank"` and `rel="noopener noreferrer"`; if URL is malformed/empty disable the button and show invalid-link indicator; show empty-state message when array is empty
    - `_saveAndRender()`: call `StorageManager.set('dashboard_links', links)`; call `render()`
    - `init()`: load links from storage (default `[]`); wire add-link form submit; call `render()`
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 13.2, 13.3, 13.4, 13.5, 13.6, 14.1, 14.2, 14.3, 14.4, 14.5_

  - [ ]* 9.4 Write property test for link addition list integrity
    - **Property 14: Link addition preserves list integrity**
    - For arbitrary link arrays and a valid label+URL pair: assert `addLink()` increases length by 1 and new link has correct label and URL
    - **Validates: Requirements 13.2, 13.3**

  - [ ]* 9.5 Write property test for link deletion removes exactly one
    - **Property 13: Link deletion removes exactly one link**
    - For non-empty link lists: delete the first link; assert length decreases by 1 and deleted id is absent
    - **Validates: Requirements 14.2, 14.3**

  - [ ]* 9.6 Write unit tests for `QuickLinks` validation boundary cases
    - `_validate()` rejects: empty label, label > 100 chars, empty URL, URL without `http://`/`https://` prefix, URL > 2048 chars
    - `render()` disables button and shows indicator when stored URL is malformed
    - _Requirements: 12.5, 13.4, 13.5_

- [ ] 10. Integration wiring and `init()` sequence
  - [-] 10.1 Implement the top-level `init()` function and module initialization order
    - `init()` is bound to `DOMContentLoaded`; call in order: `StorageManager.init()` → `ThemeController.init()` → `GreetingPanel.init()` → `FocusTimer.init()` → `TaskManager.init()` → `QuickLinks.init()`
    - Ensure `StorageManager` loads all keys and makes data available before any component calls `render()`
    - Verify that `ThemeController.applyThemeBeforePaint()` runs from the inline `<head>` script before `DOMContentLoaded` fires, so the correct theme is set on first paint
    - _Requirements: 15.6, 16.7, 17.4, 17.5_

  - [~] 10.2 Add `StorageManager.init()` to preload all keys
    - `init()`: call `get()` for each of the six known keys once; store results in a module-level cache object so subsequent `get()` calls hit the cache instead of raw `localStorage`; populate missing keys with defaults
    - _Requirements: 16.7_

  - [ ]* 10.3 Write integration tests for the initialization sequence
    - Verify `StorageManager.init()` completes before any `render()` call
    - Verify theme is set on `<body>` before first component `init()` runs
    - Verify task list and link list render from storage on page load
    - Verify quick link buttons have `target="_blank"` and `rel="noopener noreferrer"`
    - _Requirements: 15.6, 16.7, 12.2_

- [ ] 11. Final polish, validation, and cross-browser smoke tests
  - [~] 11.1 Add missing empty-state messages and inline error rendering helpers
    - Ensure every section has its empty-state message element in HTML and the correct show/hide logic in each module
    - Implement a shared `showError(containerEl, message)` and `clearError(containerEl)` helper used by all modules for consistent inline error display
    - Verify no `alert()` or modal calls exist anywhere in `app.js`
    - _Requirements: 6.5, 7.1, 10.5, 12.4, 14.5_

  - [~] 11.2 Validate no network requests are made at runtime
    - Add a dev-only smoke test that mocks `fetch` and `XMLHttpRequest` and asserts neither is called during full app initialization and a representative set of user interactions
    - _Requirements: 16.5, 17.5_

  - [ ]* 11.3 Write final integration smoke tests
    - Timer reaches 00:00 and displays completion message
    - Empty task list message appears after all tasks deleted
    - Empty link list message appears on fresh load and after all links deleted
    - Saved theme, sort preference, username, and pomodoro duration all load correctly on page refresh
    - _Requirements: 4.4, 10.5, 12.4, 14.5, 15.6, 16.7_

- [~] 12. Final checkpoint — Ensure all tests pass
  - Run the full test suite; verify all property tests, unit tests, and integration tests pass. Open `index.html` directly via `file://` in Chrome, Firefox, Edge, and Safari and confirm all features work without console errors. Ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build
- The `*` marker applies only to test sub-tasks; all implementation sub-tasks are mandatory
- Each task references specific requirements from `requirements.md` for traceability
- Correctness properties in `design.md` are numbered 1–14; each property test sub-task references its property number explicitly
- No task involves deploying, running the app manually, or any operation outside writing/modifying/testing code
- All property tests use **fast-check** (dev dependency); all unit/integration tests use **Jest** with **jsdom**
- Test files live in a `test/` directory and are never included in the deliverable HTML/CSS/JS files

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.1"] },
    { "id": 3, "tasks": ["3.2", "4.1"] },
    { "id": 4, "tasks": ["3.3", "4.2", "4.3"] },
    { "id": 5, "tasks": ["4.4", "4.5", "6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3"] },
    { "id": 7, "tasks": ["6.4", "7.1"] },
    { "id": 8, "tasks": ["6.5", "7.2", "7.3"] },
    { "id": 9, "tasks": ["7.4", "7.5", "7.6", "7.7", "9.1"] },
    { "id": 10, "tasks": ["7.8", "7.9", "9.2", "9.3"] },
    { "id": 11, "tasks": ["7.10", "7.11", "9.4", "9.5", "9.6", "10.1"] },
    { "id": 12, "tasks": ["10.2"] },
    { "id": 13, "tasks": ["10.3", "11.1"] },
    { "id": 14, "tasks": ["11.2", "11.3"] }
  ]
}
```
