# Design Document: To Do List Life Dashboard

## Overview

The To Do List Life Dashboard is a fully client-side, single-page productivity application delivered as a static website. It requires no backend, no build toolchain, and no package manager. The entire application is served via three files:

- `index.html` — markup and structural skeleton
- `css/styles.css` — all styling, including light/dark theme definitions
- `js/app.js` — all application logic, organized into named module objects

All user data persists in the browser's `localStorage` using JSON serialization. The application functions correctly when opened directly from the file system via the `file://` protocol.

The six functional modules are:

| Module | Responsibility |
|---|---|
| `StorageManager` | Read/write all data to/from localStorage |
| `ThemeController` | Light/dark mode toggle and persistence |
| `GreetingPanel` | Time display, date display, time-based greeting, custom username |
| `FocusTimer` | Pomodoro countdown with configurable duration |
| `TaskManager` | Add, edit, delete, complete, sort, and deduplicate tasks |
| `QuickLinks` | Add, display, and delete URL shortcuts |

---

## Architecture

### File Layout

```
project-root/
├── index.html          # single entry point
├── css/
│   └── styles.css      # all styles + CSS custom properties for theming
└── js/
    └── app.js          # all JavaScript — six module objects + init()
```

### Module Dependency Graph

```mermaid
graph TD
    Init["init() — DOMContentLoaded"]
    SM[StorageManager]
    TC[ThemeController]
    GP[GreetingPanel]
    FT[FocusTimer]
    TM[TaskManager]
    QL[QuickLinks]

    Init --> SM
    Init --> TC
    Init --> GP
    Init --> FT
    Init --> TM
    Init --> QL

    TC --> SM
    GP --> SM
    FT --> SM
    TM --> SM
    QL --> SM
```

All modules depend on `StorageManager` for persistence. No module depends on another module except through `StorageManager`. Modules are plain JavaScript objects with methods, defined inside an IIFE to avoid polluting the global scope.

### Initialization Sequence

```mermaid
sequenceDiagram
    participant Browser
    participant HEAD as head inline script
    participant DOM as DOMContentLoaded
    participant SM as StorageManager
    participant TC as ThemeController
    participant GP as GreetingPanel
    participant FT as FocusTimer
    participant TM as TaskManager
    participant QL as QuickLinks

    Browser->>HEAD: parse head
    HEAD->>TC: applyThemeBeforePaint()
    Browser->>DOM: fire DOMContentLoaded
    DOM->>SM: init() — load all keys
    SM-->>DOM: data ready
    DOM->>TC: init()
    DOM->>GP: init()
    DOM->>FT: init()
    DOM->>TM: init()
    DOM->>QL: init()
```

Theme application happens **before first paint** via a small inline `<script>` in `<head>` that reads `dashboard_theme` from `localStorage` and sets `document.body.dataset.theme` synchronously. This prevents a flash of the wrong theme.

### Execution Environment Constraints

- No ES modules (to support `file://` without a server; browsers block module scripts on `file://` in some configurations).
- No `import`/`export`. All code lives in a single file, wrapped in an IIFE.
- No external dependencies. No CDN links in `<head>`.

---

## Components and Interfaces

### StorageManager

Responsible for all reads and writes to `localStorage`. Every other module calls this interface exclusively — no module accesses `localStorage` directly.

```
StorageManager
  .get(key)          → parsed value | null
  .set(key, value)   → boolean (true = success, false = write failed)
  .remove(key)       → void
  .isAvailable()     → boolean
```

**localStorage keys:**

| Key | Value type | Default |
|---|---|---|
| `dashboard_tasks` | `Task[]` | `[]` |
| `dashboard_links` | `Link[]` | `[]` |
| `dashboard_theme` | `"light" or "dark"` | `"light"` |
| `dashboard_username` | `string` | `""` |
| `dashboard_pomodoro_duration` | `number` (minutes) | `25` |
| `dashboard_sort_preference` | `"az" or "za" or "incomplete-first" or "completed-first"` | `"az"` |

`get()` returns `null` on a missing key, `null` on a JSON parse error (logging a warning), and the parsed value otherwise. `set()` returns `false` if `localStorage.setItem` throws (e.g., storage quota exceeded or private-browsing restrictions), `true` otherwise.

---

### ThemeController

Manages the active color theme.

```
ThemeController
  .applyThemeBeforePaint()   → void  (called from inline head script)
  .init()                    → void  (called from DOMContentLoaded)
  .toggle()                  → void  (called by toggle button click)
  .getActive()               → "light" | "dark"
```

- The `data-theme` attribute on `<body>` drives all theming via CSS custom property overrides.
- `applyThemeBeforePaint()` is a standalone function (not part of the IIFE) defined before `</head>` so it can run synchronously.
- `toggle()` flips `data-theme`, updates the toggle button's `aria-label` and icon, and calls `StorageManager.set()`.

---

### GreetingPanel

Displays and updates clock, date, greeting, and username.

```
GreetingPanel
  .init()              → void
  .startClock()        → void   (sets up setInterval every 60 s)
  .renderTime()        → void
  .renderDate()        → void
  .renderGreeting()    → void   (reads username from StorageManager)
  .saveName(name)      → void
  .clearName()         → void
```

- `renderTime()` uses `new Date()` wrapped in a try/catch; on failure it renders the error state (Req 1.4).
- Greeting text is determined by a pure `getGreetingPeriod(hour)` function.
- Name validation (max 50 chars) happens inside `saveName()` before calling `StorageManager.set()`.

---

### FocusTimer

Manages countdown state and UI updates.

```
FocusTimer
  .init()              → void
  .start()             → void
  .stop()              → void
  .reset()             → void
  .saveDuration(min)   → void
  ._tick()             → void   (internal, called by setInterval)
  ._render()           → void
  ._formatTime(sec)    → string  (e.g., "25:00")
```

State held in-memory (not persisted between ticks):

| Field | Type | Description |
|---|---|---|
| `_intervalId` | number or null | ID from `setInterval`; null when stopped |
| `_remainingSeconds` | number | Current countdown value |
| `_isRunning` | boolean | Guard against double-start |
| `_configuredMinutes` | number | Currently active duration (loaded from storage) |
| `_pendingMinutes` | number or null | New duration waiting for reset/end |

`_formatTime(sec)` converts total seconds to `"MM:SS"` zero-padded string.

---

### TaskManager

Manages the task list CRUD and sorting.

```
TaskManager
  .init()                        → void
  .addTask(title)                → void
  .editTask(id, newTitle)        → void
  .deleteTask(id)                → void
  .toggleComplete(id)            → void
  .sort(criterion)               → void
  .render()                      → void
  ._validate(title, excludeId?)  → { valid: boolean, error: string | null }
  ._createTask(title)            → Task
  ._saveAndRender()              → void
```

- `_validate()` trims input, checks non-empty (Req 6.5), checks length <= 500 for add / <= 255 for edit (Req 6.6, 8.7), and performs case-insensitive duplicate check against all tasks excluding `excludeId` (Req 7.1, 8.6).
- `sort()` is a pure comparator applied to the in-memory array before re-render. It does not mutate task data, only display order.
- One task may be in edit mode at a time (`_editingId` field); opening a second edit cancels the first silently.

---

### QuickLinks

Manages link CRUD.

```
QuickLinks
  .init()               → void
  .addLink(label, url)  → void
  .deleteLink(id)       → void
  .render()             → void
  ._validate(label, url)→ { valid: boolean, error: string | null }
  ._createLink(l, u)    → Link
  ._saveAndRender()     → void
```

- `_validate()` checks non-empty label and URL, URL starts with `http://` or `https://` (Req 13.5), label <= 100 chars, URL <= 2048 chars.
- Invalid saved links (malformed URL from storage) are rendered as disabled buttons with an indicator (Req 12.5).

---

## Data Models

### Task

```js
/**
 * @typedef {Object} Task
 * @property {string}  id         - UUID v4 (crypto.randomUUID() or fallback)
 * @property {string}  title      - Trimmed task title, 1-500 chars (add) / 1-255 chars (edit)
 * @property {boolean} completed  - Completion status; false on creation
 * @property {string}  createdAt  - ISO 8601 timestamp string (new Date().toISOString())
 */
```

Example:
```json
{
  "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "title": "Buy groceries",
  "completed": false,
  "createdAt": "2026-08-28T09:15:00.000Z"
}
```

### Link

```js
/**
 * @typedef {Object} Link
 * @property {string} id     - UUID v4
 * @property {string} label  - Display label, 1-100 chars
 * @property {string} url    - Full URL starting with http:// or https://, max 2048 chars
 */
```

Example:
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "label": "GitHub",
  "url": "https://github.com"
}
```

### Persisted State Shape (localStorage)

Each value stored in `localStorage` is a JSON-serialized string. `StorageManager.get()` calls `JSON.parse()` and handles `SyntaxError` by returning `null` and resetting the key to its default.

### Sort Criterion Values

| Stored value | Behavior |
|---|---|
| `"az"` | Alphabetical A to Z by `title.toLowerCase()` |
| `"za"` | Alphabetical Z to A by `title.toLowerCase()` |
| `"incomplete-first"` | Incomplete tasks first, then completed; stable secondary sort by `createdAt` |
| `"completed-first"` | Completed tasks first, then incomplete; stable secondary sort by `createdAt` |

### UUID Generation

`crypto.randomUUID()` is used when available (all modern browsers). Fallback for environments where it is unavailable:

```js
function generateId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
```

---

## CSS Architecture

### Custom Properties (Variables)

All colors and theme-sensitive values are defined as CSS custom properties on `:root` (light mode defaults) and overridden under `[data-theme="dark"]`.

```css
:root {
  --color-bg: #f8f9fa;
  --color-surface: #ffffff;
  --color-text-primary: #212529;
  --color-text-secondary: #6c757d;
  --color-accent: #4a90d9;
  --color-border: #dee2e6;
  --color-danger: #dc3545;
  --color-success: #28a745;
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.12);
  --transition-theme: background-color 100ms ease, color 100ms ease;
}

[data-theme="dark"] {
  --color-bg: #1a1d23;
  --color-surface: #252830;
  --color-text-primary: #e9ecef;
  --color-text-secondary: #adb5bd;
  --color-border: #373b44;
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.4);
}
```

Theme transition is applied within 100 ms (Req 15.3) via `--transition-theme` on all themed elements.

### Layout

The dashboard uses CSS Grid for the overall layout:

```
+---------------------------+
|         HEADER            |  ThemeController toggle
+---------------------------+
|      GREETING PANEL       |  Time, date, greeting, name input
+----------+----------------+
|  FOCUS   |  TASK MANAGER  |
|  TIMER   |                |
+----------+----------------+
|       QUICK LINKS         |
+---------------------------+
```

Responsive breakpoint at 768 px collapses the two-column middle section to a single column.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Storage round-trip preserves data

*For any* JavaScript object (Task or Link) written to localStorage via `StorageManager.set()`, calling `StorageManager.get()` with the same key must return an object that deep-equals the original value.

**Validates: Requirements 16.2, 16.3**

---

### Property 2: Greeting period covers all hours without gaps

*For any* integer hour value in the range 0–23 (inclusive), `getGreetingPeriod(hour)` must return exactly one of `"morning"`, `"afternoon"`, `"evening"`, or `"night"` — never null, never undefined, and with no hour left uncovered or covered by more than one period.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

---

### Property 3: Task addition preserves list integrity

*For any* non-empty task title (after trimming) that does not already exist in the task list (case-insensitive), adding it via `TaskManager.addTask()` must result in the list length increasing by exactly 1, and the new task must be retrievable from storage with the same trimmed title and `completed = false`.

**Validates: Requirements 6.2, 6.3, 16.6**

---

### Property 4: Whitespace and duplicate titles are always rejected

*For any* string that is empty, composed entirely of whitespace characters, or whose trimmed value case-insensitively matches the trimmed title of any existing task in the list (whether completed or incomplete), `TaskManager._validate()` must return `{ valid: false }` — regardless of list size or task state.

**Validates: Requirements 6.5, 7.1, 7.2, 7.3**

---

### Property 5: Task edit preserves all unmodified fields

*For any* existing task, editing its title to a new valid value must update only the `title` field; the `id`, `completed`, and `createdAt` fields must remain byte-for-byte identical to their pre-edit values.

**Validates: Requirements 8.3, 8.4**

---

### Property 6: Completion toggle is an involution

*For any* task, toggling its completion status twice (complete then incomplete, or incomplete then complete) must restore the task to exactly its original state — same `completed` value, same `title`, same `id`, same `createdAt`.

**Validates: Requirements 9.2, 9.3, 9.4**

---

### Property 7: Sort produces a stable permutation

*For any* task list and any valid sort criterion (`"az"`, `"za"`, `"incomplete-first"`, `"completed-first"`), `sortTasks()` must return a list containing exactly the same task objects as the original (same count, same `id` values, no mutations), just in a potentially different order.

**Validates: Requirements 11.2**

---

### Property 8: URL validation correctly partitions valid and invalid URLs

*For any* string that does not begin with `http://` or `https://` (including empty strings), `QuickLinks._validate()` must return `{ valid: false }`. *For any* string that begins with `http://` or `https://` paired with a non-empty label of 1–100 characters, it must return `{ valid: true }`.

**Validates: Requirements 13.4, 13.5, 12.5**

---

### Property 9: Timer format is always valid MM:SS

*For any* integer number of seconds in the range 0–5999 (0 to 99:59), `FocusTimer._formatTime(seconds)` must return a string matching the regular expression `^\d{2}:\d{2}$` where the seconds component is in the range 00–59.

**Validates: Requirements 4.1**

---

### Property 10: Username round-trip persists and loads correctly

*For any* display name string of 1–50 non-empty characters, saving it via `GreetingPanel.saveName()` and then reading from storage must return the same string — and any name longer than 50 characters must be rejected without being persisted.

**Validates: Requirements 3.2, 3.3, 3.4, 3.5**

---

### Property 11: Theme toggle is an involution

*For any* initial theme state (`"light"` or `"dark"`), calling `ThemeController.toggle()` twice must restore `document.body.dataset.theme` and the value in localStorage to exactly the original theme.

**Validates: Requirements 15.2, 15.5**

---

### Property 12: Task deletion removes exactly one task

*For any* task list with at least one task, deleting any task via `TaskManager.deleteTask(id)` must reduce the list length by exactly 1 and the deleted task's `id` must no longer appear anywhere in the updated list or in storage.

**Validates: Requirements 10.2, 10.3**

---

### Property 13: Link deletion removes exactly one link

*For any* link list with at least one link, deleting any link via `QuickLinks.deleteLink(id)` must reduce the list length by exactly 1 and the deleted link's `id` must no longer appear anywhere in the updated list or in storage.

**Validates: Requirements 14.2, 14.3**

---

### Property 14: Link addition preserves list integrity

*For any* valid label (1–100 non-empty characters) and valid URL (begins with `http://` or `https://`), calling `QuickLinks.addLink(label, url)` must increase the link list length by exactly 1, and the new link must be retrievable from storage with the same label and URL values.

**Validates: Requirements 13.2, 13.3**

---

## Error Handling

### localStorage Unavailability

Every `StorageManager.set()` call is wrapped in a try/catch. On failure it returns `false`, and the calling module displays an inline error message in the relevant UI section. The in-memory state is still updated so the user can continue working for the current session without data loss. This covers Req 3.7, 5.7, 6.7, 9.5, 10.4, 11.5, 13.6, 14.4, 15.8.

### Corrupted localStorage Data

`StorageManager.get()` wraps `JSON.parse()` in a try/catch. On `SyntaxError`, it:
1. Logs a `console.warn` with the affected key.
2. Removes the corrupted key via `localStorage.removeItem()`.
3. Returns `null` so the calling module falls back to its hardcoded default.

This covers Req 16.4.

### System Clock Unavailability

`GreetingPanel.renderTime()` wraps `new Date()` in a try/catch. On failure it renders an error message in the time and date display slots (Req 1.4).

### Timer Edge Cases

- **Double-start** is guarded by `_isRunning` flag — `start()` returns immediately if already running (Req 4.5).
- **Stop while not running** is guarded by `_isRunning` flag — `stop()` returns immediately if not running (Req 4.7).
- **Reset with missing/invalid duration** falls back to 1500 seconds (25:00) (Req 4.9).
- **Duration change while running** stores the new value in `_pendingMinutes`; it is applied only on the next `reset()` call or after natural countdown completion (Req 5.6).

### Validation Error Display

All validation errors are rendered as inline text nodes adjacent to the relevant input control. Errors are cleared on the next valid submission attempt. No modal dialogs or `alert()` calls are used, keeping the UI accessible and non-blocking.

---

## Testing Strategy

### Overview

Because this is a pure frontend application with no build toolchain, production files contain zero testing dependencies. All test infrastructure is strictly development-only.

The recommended approach:
- **fast-check** for property-based testing of pure logic functions.
- **Jest** (with **jsdom**) for example-based unit tests and DOM integration tests.
- Both run via Node.js and are never bundled into deliverable files.

Pure functions that require no DOM can be tested by extracting them from `app.js` via a lightweight test-only `require`/`import` shim, or by duplicating them into a test utilities module.

### Testable Pure Functions

| Function | Module | DOM dependency |
|---|---|---|
| `getGreetingPeriod(hour)` | GreetingPanel | None |
| `_formatTime(seconds)` | FocusTimer | None |
| `_validate(title, tasks, excludeId?)` | TaskManager | None |
| `sortTasks(tasks, criterion)` | TaskManager | None |
| `_validateLink(label, url)` | QuickLinks | None |
| `StorageManager.get/set` | StorageManager | Requires localStorage mock |

### Unit Tests (Example-Based)

Unit tests cover specific examples, boundary values, and error conditions:

- `getGreetingPeriod()` returns correct string at every boundary hour: 0, 5, 11, 12, 17, 18, 21, 22, 23.
- `_formatTime()`: 0 → `"00:00"`, 59 → `"00:59"`, 60 → `"01:00"`, 1500 → `"25:00"`, 5999 → `"99:59"`.
- `TaskManager._validate()` rejects: empty string, whitespace-only, strings over 500 chars (add) / 255 chars (edit), case-insensitive duplicates across completed and incomplete tasks.
- `QuickLinks._validateLink()` rejects: empty label, empty URL, URL without `http://`/`https://` prefix, label over 100 chars, URL over 2048 chars.
- `StorageManager.get()` returns `null` and removes the key when stored value is malformed JSON.
- Sort comparators produce correct ordering for each of the four criteria with known task sets.
- `FocusTimer._isRunning` guard: calling `start()` twice does not create two intervals.
- `FocusTimer` falls back to 1500 s on `reset()` when `_configuredMinutes` is null or NaN.

### Property-Based Tests

Using **fast-check** (development dependency only, minimum 100 iterations per property):

```
// Feature: todo-life-dashboard, Property 1: Storage round-trip preserves data
fc.assert(fc.property(taskArbitrary, task => {
  StorageManager.set('dashboard_tasks', [task]);
  return deepEqual(StorageManager.get('dashboard_tasks')[0], task);
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 2: Greeting period covers all hours without gaps
fc.assert(fc.property(fc.integer({ min: 0, max: 23 }), hour => {
  const result = getGreetingPeriod(hour);
  return ['morning', 'afternoon', 'evening', 'night'].includes(result);
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 3: Task addition preserves list integrity
fc.assert(fc.property(fc.array(taskArbitrary), validTitleArbitrary, (tasks, title) => {
  fc.pre(!tasks.some(t => t.title.toLowerCase() === title.trim().toLowerCase()));
  const before = tasks.length;
  const result = addTask([...tasks], title);
  return result.length === before + 1 && result[result.length - 1].completed === false;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 4: Whitespace and duplicate titles are always rejected
fc.assert(fc.property(fc.array(taskArbitrary, { minLength: 1 }), fc.nat({ max: 10 }), (tasks, n) => {
  const whitespace = ' '.repeat(n + 1);
  const duplicate = tasks[0].title.toUpperCase();
  return !_validate(whitespace, tasks).valid && !_validate(duplicate, tasks).valid;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 5: Task edit preserves all unmodified fields
fc.assert(fc.property(taskArbitrary, fc.string({ minLength: 1, maxLength: 255 }), (task, newTitle) => {
  const updated = editTaskTitle(task, newTitle.trim());
  return updated.id === task.id &&
         updated.completed === task.completed &&
         updated.createdAt === task.createdAt;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 6: Completion toggle is an involution
fc.assert(fc.property(taskArbitrary, task => {
  const toggled = toggleComplete(task);
  const restored = toggleComplete(toggled);
  return restored.completed === task.completed;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 7: Sort produces a stable permutation
fc.assert(fc.property(
  fc.array(taskArbitrary),
  fc.constantFrom('az', 'za', 'incomplete-first', 'completed-first'),
  (tasks, criterion) => {
    const sorted = sortTasks([...tasks], criterion);
    return sorted.length === tasks.length &&
           tasks.every(t => sorted.some(s => s.id === t.id));
  }
), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 8: URL validation correctly partitions valid and invalid URLs
fc.assert(fc.property(
  fc.string().filter(s => !s.startsWith('http://') && !s.startsWith('https://')),
  fc.string({ minLength: 1, maxLength: 100 }),
  (badUrl, label) => !_validateLink(label, badUrl).valid
), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 9: Timer format is always valid MM:SS
fc.assert(fc.property(fc.integer({ min: 0, max: 5999 }), seconds => {
  const result = _formatTime(seconds);
  return /^\d{2}:\d{2}$/.test(result) && parseInt(result.split(':')[1]) <= 59;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 10: Username round-trip persists and loads correctly
fc.assert(fc.property(fc.string({ minLength: 1, maxLength: 50 }), name => {
  StorageManager.set('dashboard_username', name);
  return StorageManager.get('dashboard_username') === name;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 11: Theme toggle is an involution
fc.assert(fc.property(fc.constantFrom('light', 'dark'), initialTheme => {
  document.body.dataset.theme = initialTheme;
  ThemeController.toggle();
  ThemeController.toggle();
  return document.body.dataset.theme === initialTheme;
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 12: Task deletion removes exactly one task
fc.assert(fc.property(fc.array(taskArbitrary, { minLength: 1 }), tasks => {
  const target = tasks[0];
  const result = deleteTask([...tasks], target.id);
  return result.length === tasks.length - 1 &&
         !result.some(t => t.id === target.id);
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 13: Link deletion removes exactly one link
fc.assert(fc.property(fc.array(linkArbitrary, { minLength: 1 }), links => {
  const target = links[0];
  const result = deleteLink([...links], target.id);
  return result.length === links.length - 1 &&
         !result.some(l => l.id === target.id);
}), { numRuns: 100 });

// Feature: todo-life-dashboard, Property 14: Link addition preserves list integrity
fc.assert(fc.property(
  fc.array(linkArbitrary),
  fc.string({ minLength: 1, maxLength: 100 }),
  fc.oneof(
    fc.string({ minLength: 1 }).map(s => 'https://' + s),
    fc.string({ minLength: 1 }).map(s => 'http://' + s)
  ),
  (links, label, url) => {
    const result = addLink([...links], label, url);
    return result.length === links.length + 1 &&
           result[result.length - 1].label === label &&
           result[result.length - 1].url === url;
  }
), { numRuns: 100 });
```

### Integration and Smoke Tests

- Page load applies saved theme before visible content renders — verified by checking `data-theme` on `<body>` before any component `init()` call (Req 15.6).
- `StorageManager.init()` completes before any `render()` call in the init sequence (Req 16.7).
- Task list and link list render from storage on page load (Req 6, 12, 16.7).
- Quick link button has `target="_blank"` and `rel="noopener noreferrer"` (Req 12.2).
- Empty task list shows empty state message after all tasks deleted (Req 10.5).
- Empty link list shows empty state message on fresh load and after all links deleted (Req 12.4, 14.5).
- Timer reaches 00:00 and displays completion message (Req 4.4).
- No network requests are made at runtime — verified by monitoring `fetch` and `XMLHttpRequest` (Req 17.5).

### Browser Compatibility

Manual smoke-testing on Chrome, Firefox, Edge, and Safari (latest stable) covers Req 17.4. Key browser-specific checks:
- `localStorage` availability, read, and write under `file://` protocol.
- `crypto.randomUUID()` availability (fallback exercised in browsers that lack it).
- CSS custom property inheritance and `data-theme` attribute switching.
- `setInterval` and `clearInterval` behavior across timer start/stop/reset cycles.
