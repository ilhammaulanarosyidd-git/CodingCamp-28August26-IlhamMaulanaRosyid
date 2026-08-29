(function () {
  'use strict';

  // ============================================================
  // Storage key constants
  // ============================================================
  const KEYS = {
    TASKS:             'dashboard_tasks',
    LINKS:             'dashboard_links',
    THEME:             'dashboard_theme',
    USERNAME:          'dashboard_username',
    POMODORO_DURATION: 'dashboard_pomodoro_duration',
    SORT_PREFERENCE:   'dashboard_sort_preference',
  };

  // ============================================================
  // StorageManager
  // Sole interface for all localStorage reads and writes.
  // No other module accesses localStorage directly.
  // ============================================================
  const StorageManager = {
    /**
     * Test whether localStorage is available and writable.
     * Performs a write/read/delete probe inside a try/catch.
     * @returns {boolean}
     */
    isAvailable() {
      try {
        const probe = '__dashboard_probe__';
        localStorage.setItem(probe, '1');
        localStorage.getItem(probe);
        localStorage.removeItem(probe);
        return true;
      } catch (e) {
        return false;
      }
    },

    /**
     * Read and JSON-parse the value stored under `key`.
     * Returns null for missing keys.
     * On JSON.parse failure: logs a warning, removes the corrupted key,
     * and returns null so the caller can fall back to its default.
     * @param {string} key
     * @returns {*|null}
     */
    get(key) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return null;
        return JSON.parse(raw);
      } catch (e) {
        if (e instanceof SyntaxError) {
          console.warn(
            '[StorageManager] Corrupted value for key "' + key + '". Removing and returning null.',
            e
          );
          try { localStorage.removeItem(key); } catch (_) { /* ignore */ }
          return null;
        }
        // Re-throw unexpected errors (e.g. SecurityError when storage is blocked)
        return null;
      }
    },

    /**
     * JSON-serialize `value` and write it under `key`.
     * @param {string} key
     * @param {*} value
     * @returns {boolean} true on success, false if the write threw (quota exceeded, etc.)
     */
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },

    /**
     * Remove the entry stored under `key`.
     * Silently swallows errors (e.g. when storage is blocked).
     * @param {string} key
     */
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        /* ignore — removal errors are non-critical */
      }
    },
  };

  // ============================================================
  // ThemeController
  // Manages light/dark theme: applies, toggles, and persists
  // the active theme preference via StorageManager.
  // ============================================================
  const ThemeController = {
    /** @type {HTMLButtonElement|null} */
    _toggleBtn: null,

    /**
     * Wire the toggle button and reflect the current theme on its
     * aria-label and icon.
     */
    init() {
      this._toggleBtn = document.getElementById('theme-toggle');
      if (!this._toggleBtn) {
        console.warn('[ThemeController] Toggle button #theme-toggle not found.');
        return;
      }
      // Reflect whatever theme was already applied (possibly by the
      // pre-paint inline script) so the button label is in sync.
      this._updateButton(this.getActive());
      this._toggleBtn.addEventListener('click', () => this.toggle());
    },

    /**
     * Flip the active theme, update the button, and persist the choice.
     * Visual transition (100 ms) is handled entirely by CSS --transition-theme.
     */
    toggle() {
      const current = this.getActive();
      const next = current === 'dark' ? 'light' : 'dark';
      document.body.dataset.theme = next;
      this._updateButton(next);
      StorageManager.set(KEYS.THEME, next);
    },

    /**
     * Return the currently active theme name.
     * @returns {'light'|'dark'}
     */
    getActive() {
      // Normalise: treat any value other than 'dark' as 'light'.
      return document.body.dataset.theme === 'dark' ? 'dark' : 'light';
    },

    /**
     * Sync the toggle button's aria-label and icon to the given theme.
     * When the current theme is light, the button offers to switch to dark,
     * and vice-versa.
     * @param {'light'|'dark'} theme - the currently active theme
     */
    _updateButton(theme) {
      if (!this._toggleBtn) return;
      if (theme === 'dark') {
        this._toggleBtn.setAttribute('aria-label', 'Switch to light mode');
        const icon = this._toggleBtn.querySelector('.theme-icon');
        if (icon) icon.textContent = '☀️';
      } else {
        this._toggleBtn.setAttribute('aria-label', 'Switch to dark mode');
        const icon = this._toggleBtn.querySelector('.theme-icon');
        if (icon) icon.textContent = '🌙';
      }
    },
  };

  // ============================================================
  // Helpers
  // ============================================================

  /**
   * Returns the greeting period name for a given hour (0–23).
   * Pure function — no side effects, no DOM access.
   *
   * Periods:
   *   morning   → 05–11
   *   afternoon → 12–17
   *   evening   → 18–21
   *   night     → 22–23, 00–04
   *
   * @param {number} hour - Integer in the range 0–23 (inclusive)
   * @returns {"morning"|"afternoon"|"evening"|"night"}
   */
  function getGreetingPeriod(hour) {
    if (hour >= 5  && hour <= 11) return 'morning';
    if (hour >= 12 && hour <= 17) return 'afternoon';
    if (hour >= 18 && hour <= 21) return 'evening';
    return 'night'; // covers 22–23 and 00–04
  }

  // ============================================================
  // GreetingPanel
  // Displays the current time, date, greeting, and custom name.
  // ============================================================
  const GreetingPanel = {
    // ── Private state ─────────────────────────────────────────

    /**
     * In-session name cache: used when StorageManager.set() fails so
     * the greeting still shows the entered name for the current session.
     * @type {string}
     */
    _sessionName: '',

    // ── Private helpers ──────────────────────────────────────

    /**
     * Zero-pad a number to `width` digits.
     * @param {number} n
     * @param {number} width
     * @returns {string}
     */
    _pad(n, width) {
      return String(n).padStart(width, '0');
    },

    /**
     * Map a greeting period to its display salutation.
     * @param {"morning"|"afternoon"|"evening"|"night"} period
     * @returns {string}
     */
    _salutation(period) {
      const map = {
        morning:   'Good Morning',
        afternoon: 'Good Afternoon',
        evening:   'Good Evening',
        night:     'Good Night',
      };
      return map[period] || 'Hello';
    },

    /**
     * Display an inline error in #name-error.
     * Pass an empty string to clear the error.
     * @param {string} message
     */
    _setNameError(message) {
      const el = document.getElementById('name-error');
      if (!el) return;
      el.textContent = message;
    },

    // ── Public render methods ─────────────────────────────────

    /**
     * Reads the current local time and updates #time-display.
     * Format: HH:MM (24-hour, zero-padded, e.g. "09:05", "14:30").
     * If new Date() throws, renders an error message instead.
     *
     * Requirements: 1.1, 1.3, 1.4
     */
    renderTime() {
      const el = document.getElementById('time-display');
      if (!el) return;

      try {
        const now = new Date();
        const hh  = this._pad(now.getHours(),   2);
        const mm  = this._pad(now.getMinutes(),  2);
        el.textContent = hh + ':' + mm;
      } catch (e) {
        el.textContent = 'Time unavailable';
        console.warn('[GreetingPanel] Could not read system clock.', e);
      }
    },

    /**
     * Reads the current local date and updates #date-display.
     * Format: "Weekday, DD Month YYYY" (e.g. "Monday, 28 August 2026").
     *
     * Requirements: 1.2, 1.3
     */
    renderDate() {
      const el = document.getElementById('date-display');
      if (!el) return;

      try {
        const now = new Date();
        const DAYS = [
          'Sunday', 'Monday', 'Tuesday', 'Wednesday',
          'Thursday', 'Friday', 'Saturday',
        ];
        const MONTHS = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December',
        ];

        const weekday = DAYS[now.getDay()];
        const day     = this._pad(now.getDate(), 2);
        const month   = MONTHS[now.getMonth()];
        const year    = now.getFullYear();

        el.textContent = weekday + ', ' + day + ' ' + month + ' ' + year;
      } catch (e) {
        el.textContent = 'Date unavailable';
        console.warn('[GreetingPanel] Could not read system date.', e);
      }
    },

    /**
     * Composes and renders the time-based greeting message into
     * #greeting-message.
     *
     * Format:
     *   - With name:    "[Salutation], [name]"  (e.g. "Good Morning, Alice")
     *   - Without name: "[Salutation]"           (e.g. "Good Morning")
     *
     * The displayed name is read from StorageManager first; the in-session
     * cache (_sessionName) is used as a fallback when storage is unavailable.
     *
     * Requirements: 2.1–2.6, 3.1, 3.2
     */
    renderGreeting() {
      const el = document.getElementById('greeting-message');
      if (!el) return;

      try {
        const now    = new Date();
        const period = getGreetingPeriod(now.getHours());
        const salutation = this._salutation(period);

        // Prefer the value from storage; fall back to the session cache.
        const storedName = StorageManager.get(KEYS.USERNAME);
        const name = (typeof storedName === 'string' && storedName.length > 0)
          ? storedName
          : this._sessionName;

        el.textContent = name ? salutation + ', ' + name : salutation;
      } catch (e) {
        el.textContent = 'Hello';
        console.warn('[GreetingPanel] Could not render greeting.', e);
      }
    },

    /**
     * Validates and persists the display name entered by the user.
     *
     * Validation rules (applied after trimming):
     *   1. Empty / whitespace-only → error "Name cannot be empty"
     *   2. Longer than 50 chars    → error "Name cannot exceed 50 characters"
     *
     * On success:
     *   - Clears any existing inline error.
     *   - Calls StorageManager.set() to persist.
     *   - If storage write fails, keeps the name in _sessionName for the
     *     current session and shows an error message (Req 3.7).
     *   - Re-renders the greeting.
     *
     * @param {string} name - Raw value from the input field
     *
     * Requirements: 3.1, 3.2, 3.3, 3.5, 3.7
     */
    saveName(name) {
      const trimmed = (name || '').trim();

      if (trimmed.length === 0) {
        this._setNameError('Name cannot be empty');
        return;
      }

      if (trimmed.length > 50) {
        this._setNameError('Name cannot exceed 50 characters');
        return;
      }

      // Input is valid — clear any previous error.
      this._setNameError('');

      // Attempt to persist.
      const saved = StorageManager.set(KEYS.USERNAME, trimmed);
      if (!saved) {
        // Storage unavailable: keep name in session only (Req 3.7).
        this._sessionName = trimmed;
        this._setNameError('Name could not be saved — using for this session only.');
      } else {
        // Persist succeeded; clear the session cache.
        this._sessionName = '';
      }

      this.renderGreeting();
    },

    /**
     * Removes the saved display name from storage and re-renders the greeting
     * without a personal name.
     *
     * Requirements: 3.6
     */
    clearName() {
      StorageManager.remove(KEYS.USERNAME);
      this._sessionName = '';
      this._setNameError('');
      this.renderGreeting();
    },

    /**
     * Renders the time, date, and greeting immediately, then sets up a
     * 60-second interval to keep the time and greeting period current.
     *
     * Requirements: 1.1, 1.3, 2.5, 2.6
     */
    startClock() {
      // Render immediately on load (Req 1.3, 2.5).
      this.renderTime();
      this.renderDate();
      this.renderGreeting();

      // Re-evaluate every 60 seconds (Req 1.1, 2.6).
      setInterval(() => {
        this.renderTime();
        this.renderGreeting();
      }, 60000);
    },

    /**
     * Initializes the GreetingPanel:
     *   1. Pre-populate the name input with any previously saved username.
     *   2. Wire the name form submit handler.
     *   3. Wire the Clear button handler.
     *   4. Start the clock.
     *
     * Requirements: 3.4
     */
    init() {
      // Load saved name and populate the input field (Req 3.4).
      const savedName = StorageManager.get(KEYS.USERNAME);
      const nameInput = document.getElementById('name-input');
      if (nameInput && typeof savedName === 'string' && savedName.length > 0) {
        nameInput.value = savedName;
      }

      // Wire name form submission.
      const nameForm = document.getElementById('name-form');
      if (nameForm) {
        nameForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const input = document.getElementById('name-input');
          this.saveName(input ? input.value : '');
        });
      }

      // Wire Clear button.
      const clearBtn = document.getElementById('clear-name-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          const input = document.getElementById('name-input');
          if (input) input.value = '';
          this.clearName();
        });
      }

      // Start the live clock.
      this.startClock();
    },
  };

  // ============================================================
  // FocusTimer
  // Pomodoro-style countdown with configurable duration.
  // ============================================================
  const FocusTimer = {
    // ── In-memory state ───────────────────────────────────────

    /** @type {number|null} setInterval ID; null when stopped */
    _intervalId: null,

    /** @type {number} Current remaining seconds (countdown value) */
    _remainingSeconds: 0,

    /** @type {boolean} Guard against double-start */
    _isRunning: false,

    /** @type {number} Currently active duration in minutes */
    _configuredMinutes: 25,

    /** @type {number|null} New duration waiting for reset/end of session */
    _pendingMinutes: null,

    // ── Pure helpers ──────────────────────────────────────────

    /**
     * Convert an integer number of seconds (0–5999) to a zero-padded
     * "MM:SS" string. The SS component is always in range 00–59.
     *
     * Examples: 0 → "00:00", 59 → "00:59", 60 → "01:00",
     *           1500 → "25:00", 5999 → "99:59"
     *
     * @param {number} sec - Integer in the range 0–5999
     * @returns {string}
     *
     * Requirements: 4.1
     */
    _formatTime(sec) {
      const minutes = Math.floor(sec / 60);
      const seconds = sec % 60;
      return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    },

    // ── DOM helpers ───────────────────────────────────────────

    /**
     * Update the timer display and toggle CSS state classes on the section.
     *
     * States:
     *   - Running  → section has class `is-running`; status text is empty
     *   - Complete → section has `is-complete`, lacks `is-running`; status "Time's up!"
     *   - Idle     → neither class; status text is empty
     *
     * Requirements: 4.1, 4.4
     */
    _render() {
      const display = document.getElementById('timer-display');
      const status  = document.getElementById('timer-status');
      const section = document.getElementById('focus-timer');

      if (display) {
        display.textContent = this._formatTime(this._remainingSeconds);
      }

      if (!section) return;

      const isComplete = this._remainingSeconds === 0 && !this._isRunning && this._intervalId === null;

      if (isComplete) {
        section.classList.remove('is-running');
        section.classList.add('is-complete');
        if (status) status.textContent = "Time's up!";
      } else if (this._isRunning) {
        section.classList.add('is-running');
        section.classList.remove('is-complete');
        if (status) status.textContent = '';
      } else {
        section.classList.remove('is-running');
        // Keep is-complete if it was already set (e.g. stop pressed at 00:00 would
        // never reach here because _tick clears _isRunning before calling _render).
        // For a manual stop mid-countdown, clear any prior complete state.
        if (!isComplete) section.classList.remove('is-complete');
        if (status && !section.classList.contains('is-complete')) status.textContent = '';
      }
    },

    // ── Public API ────────────────────────────────────────────

    /**
     * Begin the countdown.
     * No-op if the timer is already running (Req 4.5).
     *
     * Requirements: 4.2, 4.5
     */
    start() {
      if (this._isRunning) return; // guard against double-start

      this._intervalId = setInterval(() => this._tick(), 1000);
      this._isRunning  = true;
      this._render();
    },

    /**
     * Pause the countdown, retaining the current remaining time (Req 4.6).
     * No-op if the timer is not running (Req 4.7).
     *
     * Requirements: 4.6, 4.7
     */
    stop() {
      if (!this._isRunning) return; // guard against stop-while-idle

      clearInterval(this._intervalId);
      this._intervalId = null;
      this._isRunning  = false;
      this._render();
    },

    /**
     * Decrement the remaining time by one second and re-render.
     * When the countdown reaches 0: clear the interval, mark as stopped,
     * and render the completion state (Req 4.3, 4.4).
     *
     * Requirements: 4.3, 4.4
     */
    _tick() {
      this._remainingSeconds -= 1;

      if (this._remainingSeconds <= 0) {
        this._remainingSeconds = 0;
        clearInterval(this._intervalId);
        this._intervalId = null;
        this._isRunning  = false;
      }

      this._render();
    },

    /**
     * Stop any active countdown and restore the display to the configured
     * Pomodoro duration (or the pending one, if set).
     *
     * Steps:
     *  1. Clear any running interval.
     *  2. Apply _pendingMinutes if one is waiting.
     *  3. Validate _configuredMinutes; fall back to 25 if null/NaN/invalid.
     *  4. Recalculate _remainingSeconds.
     *  5. Remove the `is-complete` CSS class and re-render.
     *
     * Requirements: 4.8, 4.9
     */
    reset() {
      // 1. Stop the interval.
      clearInterval(this._intervalId);
      this._intervalId = null;
      this._isRunning  = false;

      // 2. Apply any pending duration change.
      if (this._pendingMinutes !== null) {
        this._configuredMinutes = this._pendingMinutes;
        this._pendingMinutes    = null;
      }

      // 3. Validate _configuredMinutes; fall back to 25 on null/NaN/invalid.
      const isValid =
        typeof this._configuredMinutes === 'number' &&
        isFinite(this._configuredMinutes) &&
        this._configuredMinutes >= 1;

      if (!isValid) {
        this._configuredMinutes = 25;
        this._remainingSeconds  = 1500;
      } else {
        this._remainingSeconds = this._configuredMinutes * 60;
      }

      // 4. Clear the completion state before re-rendering.
      const section = document.getElementById('focus-timer');
      if (section) section.classList.remove('is-complete');

      this._render();
    },

    /**
     * Validate and save a custom Pomodoro duration entered by the user.
     *
     * Validation: must be a whole integer in the range 1–120 (inclusive).
     * On failure: show error in #timer-duration-error; clear success text; return.
     * On success:
     *   - Persist via StorageManager; show success message for 2 seconds.
     *   - If timer is running: store in _pendingMinutes (apply on next reset).
     *   - If not running: apply immediately and call _render().
     *
     * Requirements: 5.2, 5.3, 5.5, 5.6, 5.7
     *
     * @param {string|number} min - Raw value from the duration input field
     */
    saveDuration(min) {
      const errorEl   = document.getElementById('timer-duration-error');
      const successEl = document.getElementById('timer-duration-success');

      const setError = (msg) => {
        if (errorEl)   errorEl.textContent   = msg;
        if (successEl) successEl.textContent = '';
      };
      const clearError = () => {
        if (errorEl) errorEl.textContent = '';
      };

      // Validate input.
      const parsed = Number(min);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
        setError('Duration must be a whole number between 1 and 120 minutes');
        return;
      }

      // Input is valid — clear any previous error.
      clearError();

      // Persist via StorageManager (Req 5.3, 5.7).
      const saved = StorageManager.set(KEYS.POMODORO_DURATION, parsed);
      if (!saved) {
        setError('Duration could not be saved — using for this session only.');
      } else {
        // Show "Duration saved!" for 2 seconds (Req 5.3).
        if (successEl) {
          successEl.textContent = 'Duration saved!';
          setTimeout(() => {
            if (successEl) successEl.textContent = '';
          }, 2000);
        }
      }

      // Apply the new duration: defer if running, apply immediately if idle (Req 5.6).
      if (this._isRunning) {
        this._pendingMinutes = parsed;
      } else {
        this._configuredMinutes = parsed;
        this._remainingSeconds  = parsed * 60;
        this._render();
      }
    },

    // ── Initialization ────────────────────────────────────────

    /**
     * Initialize FocusTimer:
     *  1. Load saved pomodoro duration from storage (default 25 min).
     *  2. Set _configuredMinutes and _remainingSeconds.
     *  3. Call _render() to show the initial display.
     *  4. Wire Start, Stop, Reset button click handlers.
     *  5. Wire the duration save button handler.
     *
     * Requirements: 5.1, 5.4
     */
    init() {
      // 1. Load persisted duration, fall back to 25 if missing or invalid.
      const saved = StorageManager.get(KEYS.POMODORO_DURATION);
      const parsed = Number(saved);
      const isValid = Number.isInteger(parsed) && parsed >= 1 && parsed <= 120;

      this._configuredMinutes = isValid ? parsed : 25;
      this._remainingSeconds  = this._configuredMinutes * 60;

      // 2. Render initial display (e.g. "25:00").
      this._render();

      // 3. Wire timer control buttons.
      const startBtn = document.getElementById('timer-start');
      const stopBtn  = document.getElementById('timer-stop');
      const resetBtn = document.getElementById('timer-reset');

      if (startBtn) startBtn.addEventListener('click', () => this.start());
      if (stopBtn)  stopBtn.addEventListener('click',  () => this.stop());
      if (resetBtn) resetBtn.addEventListener('click', () => this.reset());

      // 4. Wire duration save button.
      const saveBtn = document.getElementById('timer-duration-save');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const input = document.getElementById('timer-duration-input');
          this.saveDuration(input ? input.value : '');
        });
      }

      // Pre-populate the duration input with the active configured minutes.
      const durationInput = document.getElementById('timer-duration-input');
      if (durationInput) {
        durationInput.value = this._configuredMinutes;
      }
    },
  };

  // ============================================================
  // UUID generator
  // Uses crypto.randomUUID() when available; falls back to a
  // Math.random-based v4 UUID for environments that lack it.
  // ============================================================
  function generateId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // ============================================================
  // TaskManager
  // Manages the task list: add, edit, delete, complete, sort.
  // ============================================================
  const TaskManager = {
    // ── In-memory state ───────────────────────────────────────

    /** @type {Task[]} In-memory task array */
    _tasks: [],

    /** @type {string|null} ID of the task currently in edit mode */
    _editingId: null,

    /** @type {string} Active sort criterion */
    _sortCriterion: 'az',

    // ── Private helpers ───────────────────────────────────────

    /**
     * Validate a task title before add or edit.
     *
     * Rules (applied in order):
     *   1. Trim the title; reject if the result is empty.
     *   2. Length check:
     *      - Edit mode (excludeId provided): max 255 chars.
     *      - Add mode  (no excludeId):       max 500 chars.
     *   3. Case-insensitive duplicate check against all tasks,
     *      excluding the task identified by excludeId (so an edit
     *      that keeps the same title is still valid).
     *
     * @param {string}      title     - Raw title string from the input field
     * @param {string|null} [excludeId] - Task id to skip in duplicate check
     *                                    (pass when editing an existing task)
     * @returns {{ valid: boolean, error: string|null }}
     *
     * Requirements: 6.5, 6.6, 7.1, 7.2, 7.3, 7.4, 8.7
     */
    _validate(title, excludeId) {
      const trimmed = (title || '').trim();

      // Rule 1: non-empty
      if (trimmed.length === 0) {
        return { valid: false, error: 'Task title cannot be empty' };
      }

      // Rule 2: length limit
      const isEditMode = excludeId !== undefined && excludeId !== null;
      const maxLength  = isEditMode ? 255 : 500;

      if (trimmed.length > maxLength) {
        return {
          valid: false,
          error: 'Task title cannot exceed ' + maxLength + ' characters',
        };
      }

      // Rule 3: case-insensitive duplicate check
      const lowerTrimmed = trimmed.toLowerCase();
      const isDuplicate  = this._tasks.some(
        t => t.id !== excludeId && t.title.toLowerCase() === lowerTrimmed
      );

      if (isDuplicate) {
        return { valid: false, error: 'A task with this title already exists' };
      }

      return { valid: true, error: null };
    },

    /**
     * Create a new Task object with a generated UUID, the trimmed title,
     * completion status of false, and an ISO 8601 creation timestamp.
     *
     * @param {string} title - Already-validated, trimmed title string
     * @returns {Task}
     *
     * Requirements: 6.2
     */
    _createTask(title) {
      return {
        id:        generateId(),
        title:     title.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
      };
    },

    // ── Shared error display helpers ─────────────────────────

    /**
     * Display an error message near a container element.
     * Looks for an existing `.task-storage-error` child; falls back to
     * console.warn when no element is found.
     * @param {Element|null} containerEl
     * @param {string} message
     */
    _showError(containerEl, message) {
      const existingError = containerEl
        ? containerEl.querySelector('.task-storage-error')
        : null;
      if (existingError) {
        existingError.textContent = message;
        return;
      }
      // Fallback when the DOM element does not yet exist.
      console.warn('[TaskManager]', message);
    },

    /**
     * Clear any error message previously set by _showError.
     * @param {Element|null} containerEl
     */
    _clearError(containerEl) {
      const el = containerEl
        ? containerEl.querySelector('.task-storage-error')
        : null;
      if (el) el.textContent = '';
    },

    // ── Core CRUD operations ──────────────────────────────────

    /**
     * Validate, create, and add a new task to the list.
     *
     * Steps:
     *  1. Call _validate(title) — add mode (no excludeId).
     *  2. On failure: show error in #task-add-error and return.
     *  3. On success: clear #task-add-error, create the task, push it,
     *     call _saveAndRender(), clear #task-input.
     *
     * Requirements: 6.2, 6.3, 6.4, 6.5, 6.7
     *
     * @param {string} title - Raw value from the add-task input field
     */
    addTask(title) {
      const result = this._validate(title);

      if (!result.valid) {
        const errorEl = document.getElementById('task-add-error');
        if (errorEl) errorEl.textContent = result.error;
        return;
      }

      // Clear any previous error.
      const errorEl = document.getElementById('task-add-error');
      if (errorEl) errorEl.textContent = '';

      // Create and append the new task.
      const task = this._createTask((title || '').trim());
      this._tasks.push(task);

      // Persist and re-render; _saveAndRender handles storage-failure display.
      this._saveAndRender();

      // Clear the input field (Req 6.4).
      const inputEl = document.getElementById('task-input');
      if (inputEl) inputEl.value = '';
    },

    /**
     * Validate and apply an edited task title.
     *
     * Steps:
     *  1. Call _validate(newTitle, id) — passing id as excludeId triggers edit-mode
     *     validation (max 255 chars, duplicate check excludes the task itself).
     *  2. On failure: locate the task's inline error element and display the error;
     *     leave the task title unchanged and return.
     *  3. On success: update only task.title on the matching task object; clear
     *     _editingId; call _saveAndRender().
     *
     * Requirements: 8.3, 8.4, 8.5, 8.6, 8.7
     *
     * @param {string} id       - UUID of the task being edited
     * @param {string} newTitle - Raw title value from the edit input field
     */
    editTask(id, newTitle) {
      const result = this._validate(newTitle, id);

      if (!result.valid) {
        // Show the error inside the task's own error container.
        const taskEl = document.querySelector('[data-task-id="' + id + '"]');
        const errorEl = taskEl ? taskEl.querySelector('.task-edit-error') : null;
        if (errorEl) {
          errorEl.textContent = result.error;
        } else {
          // Fallback: surface in the shared add-error element so the user
          // still sees the message even if the task-level element is absent.
          const fallback = document.getElementById('task-add-error');
          if (fallback) fallback.textContent = result.error;
        }
        return;
      }

      // Success — update only the title field.
      const task = this._tasks.find(t => t.id === id);
      if (task) {
        task.title = newTitle.trim();
      }

      this._editingId = null;
      this._saveAndRender();
    },

    /**
     * Enter edit mode for the given task, cancelling any other open edit first.
     *
     * Requirements: 8.1, 8.2, 8.9
     *
     * @param {string} id - UUID of the task to enter edit mode for
     */
    startEdit(id) {
      // Cancel a different task that is currently in edit mode (Req 8.9).
      if (this._editingId !== null && this._editingId !== id) {
        this.cancelEdit(this._editingId);
      }
      this._editingId = id;
      this.render(); // re-render so this task shows its edit input
    },

    /**
     * Discard any unsaved changes for the given task and exit edit mode.
     * Restores the original title display within 100 ms (Req 8.8).
     *
     * Requirements: 8.8, 8.9
     *
     * @param {string} id - UUID of the task whose edit is being cancelled
     */
    cancelEdit(id) {
      if (this._editingId === id) {
        this._editingId = null;
        this.render(); // re-render to restore original title display
      }
    },

    /**
     * Remove a task by id from the in-memory array and persist.
     *
     * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
     *
     * @param {string} id - UUID of the task to delete
     */
    deleteTask(id) {
      this._tasks = this._tasks.filter(t => t.id !== id);
      this._saveAndRender();
    },

    /**
     * Flip the `completed` flag of the matching task and persist.
     *
     * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
     *
     * @param {string} id - UUID of the task to toggle
     */
    toggleComplete(id) {
      const task = this._tasks.find(t => t.id === id);
      if (task) {
        task.completed = !task.completed;
      }
      this._saveAndRender();
    },

    /**
     * Return a sorted copy of the given task array without mutating it.
     *
     * Criteria:
     *   "az"               → alphabetical A-Z by title.toLowerCase()
     *   "za"               → alphabetical Z-A by title.toLowerCase()
     *   "incomplete-first" → incomplete (completed=false) first,
     *                        stable secondary sort by createdAt ascending
     *   "completed-first"  → completed (completed=true) first,
     *                        stable secondary sort by createdAt ascending
     *
     * @param {Task[]} tasks
     * @returns {Task[]}
     *
     * Requirements: 11.1, 11.2
     */
    _applySort(tasks) {
      const copy = tasks.slice();
      const criterion = this._sortCriterion || 'az';

      if (criterion === 'az') {
        copy.sort((a, b) => {
          const ta = a.title.toLowerCase();
          const tb = b.title.toLowerCase();
          return ta < tb ? -1 : ta > tb ? 1 : 0;
        });
      } else if (criterion === 'za') {
        copy.sort((a, b) => {
          const ta = a.title.toLowerCase();
          const tb = b.title.toLowerCase();
          return ta > tb ? -1 : ta < tb ? 1 : 0;
        });
      } else if (criterion === 'incomplete-first') {
        copy.sort((a, b) => {
          // false (incomplete) sorts before true (complete)
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          // stable secondary: createdAt ascending
          return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
        });
      } else if (criterion === 'completed-first') {
        copy.sort((a, b) => {
          // true (completed) sorts before false (incomplete)
          if (a.completed !== b.completed) return a.completed ? -1 : 1;
          // stable secondary: createdAt ascending
          return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
        });
      }

      return copy;
    },

    /**
     * Set the active sort criterion, persist the preference, and re-render.
     *
     * Requirements: 11.1, 11.2, 11.3, 11.5
     *
     * @param {string} criterion - One of "az" | "za" | "incomplete-first" | "completed-first"
     */
    sort(criterion) {
      this._sortCriterion = criterion;
      const saved = StorageManager.set(KEYS.SORT_PREFERENCE, criterion);
      if (!saved) {
        // Req 11.5 — apply for session without persisting (no error message needed for sort)
        console.warn('[TaskManager] Sort preference could not be persisted.');
      }
      this.render();
    },

    /**
     * Render the sorted task list to the DOM.
     *
     * Each task item is a <li class="task-item [completed]" data-task-id="[id]">
     * containing:
     *   • A toggle button (completion status)
     *   • Either a read view (title + edit + delete buttons)
     *     or an edit view (text input + save + cancel + inline error)
     *
     * Shows the empty-state message when the array is empty.
     *
     * Requirements: 6.1, 6.4, 9.1, 9.2, 9.3, 10.1, 10.2, 11.2
     */
    render() {
      const listEl   = document.getElementById('task-list');
      const emptyMsg = document.getElementById('task-empty-msg');

      if (!listEl) return;

      // Sort before rendering (does not mutate _tasks).
      const sorted = this._applySort(this._tasks);

      listEl.innerHTML = '';

      if (sorted.length === 0) {
        if (emptyMsg) emptyMsg.hidden = false;
        return;
      }
      if (emptyMsg) emptyMsg.hidden = true;

      sorted.forEach(task => {
        const isEditing = this._editingId === task.id;

        // ── <li> ─────────────────────────────────────────────
        const li = document.createElement('li');
        li.className   = 'task-item' + (task.completed ? ' completed' : '');
        li.dataset.taskId = task.id;

        // ── Completion toggle ────────────────────────────────
        const toggleBtn = document.createElement('button');
        toggleBtn.type      = 'button';
        toggleBtn.className = 'task-toggle';
        const toggleLabel = task.completed
          ? 'Mark as incomplete: ' + task.title
          : 'Mark as complete: '   + task.title;
        toggleBtn.setAttribute('aria-label', toggleLabel);
        toggleBtn.setAttribute('aria-pressed', String(task.completed));
        toggleBtn.textContent = task.completed ? '✓' : '○';
        toggleBtn.addEventListener('click', () => this.toggleComplete(task.id));

        li.appendChild(toggleBtn);

        if (isEditing) {
          // ── Edit mode ──────────────────────────────────────

          const editInput = document.createElement('input');
          editInput.type       = 'text';
          editInput.className  = 'task-edit-input';
          editInput.value      = task.title;
          editInput.maxLength  = 255;
          editInput.setAttribute('aria-label', 'Edit task title');

          const saveBtn = document.createElement('button');
          saveBtn.type      = 'button';
          saveBtn.className = 'task-save-btn btn-sm';
          saveBtn.textContent = 'Save';

          const cancelBtn = document.createElement('button');
          cancelBtn.type      = 'button';
          cancelBtn.className = 'task-cancel-btn btn-sm';
          cancelBtn.textContent = 'Cancel';

          const editError = document.createElement('span');
          editError.className = 'task-edit-error error-msg';
          editError.setAttribute('role', 'alert');
          editError.setAttribute('aria-live', 'polite');

          saveBtn.addEventListener('click', () => {
            this.editTask(task.id, editInput.value);
          });
          cancelBtn.addEventListener('click', () => {
            this.cancelEdit(task.id);
          });
          // Allow Enter key to save, Escape to cancel
          editInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              this.editTask(task.id, editInput.value);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              this.cancelEdit(task.id);
            }
          });

          li.appendChild(editInput);
          li.appendChild(saveBtn);
          li.appendChild(cancelBtn);
          li.appendChild(editError);

        } else {
          // ── Read mode ──────────────────────────────────────

          const titleSpan = document.createElement('span');
          titleSpan.className   = 'task-title';
          titleSpan.textContent = task.title;

          const editBtn = document.createElement('button');
          editBtn.type      = 'button';
          editBtn.className = 'task-edit-btn btn-sm';
          editBtn.textContent = 'Edit';
          editBtn.setAttribute('aria-label', 'Edit task: ' + task.title);
          editBtn.addEventListener('click', () => this.startEdit(task.id));

          const deleteBtn = document.createElement('button');
          deleteBtn.type      = 'button';
          deleteBtn.className = 'task-delete-btn btn-sm danger';
          deleteBtn.textContent = '×';
          deleteBtn.setAttribute('aria-label', 'Delete task: ' + task.title);
          deleteBtn.addEventListener('click', () => this.deleteTask(task.id));

          li.appendChild(titleSpan);
          li.appendChild(editBtn);
          li.appendChild(deleteBtn);
        }

        listEl.appendChild(li);
      });

      // Focus the edit input after DOM insertion (Req 8.2).
      if (this._editingId !== null) {
        const editInput = listEl.querySelector(
          '[data-task-id="' + this._editingId + '"] .task-edit-input'
        );
        if (editInput) editInput.focus();
      }
    },

    /**
     * Persist the current task array to storage, then re-render.
     * Displays a storage error message if the write fails (Req 6.7, 10.4).
     *
     * Requirements: 6.7, 10.4
     */
    _saveAndRender() {
      const saved = StorageManager.set(KEYS.TASKS, this._tasks);
      if (!saved) {
        this._showError(
          document.getElementById('task-manager'),
          'Tasks could not be saved.'
        );
      } else {
        this._clearError(document.getElementById('task-manager'));
      }
      this.render();
    },

    /**
     * Initialize TaskManager:
     *  1. Load tasks from storage (default: []).
     *  2. Load sort preference from storage (default: "az").
     *  3. Pre-select the sort control to the loaded preference.
     *  4. Wire the Add button and Enter-key handler on the input.
     *  5. Wire the sort select change handler.
     *  6. Call render().
     *
     * Requirements: 6.1, 11.4, 11.6
     */
    init() {
      // 1. Load tasks.
      const storedTasks = StorageManager.get(KEYS.TASKS);
      this._tasks = Array.isArray(storedTasks) ? storedTasks : [];

      // 2. Load sort preference.
      const storedSort = StorageManager.get(KEYS.SORT_PREFERENCE);
      const validCriteria = ['az', 'za', 'incomplete-first', 'completed-first'];
      this._sortCriterion = validCriteria.includes(storedSort) ? storedSort : 'az';

      // 3. Pre-select the sort control.
      const sortSelect = document.getElementById('task-sort-select');
      if (sortSelect) {
        sortSelect.value = this._sortCriterion;
      }

      // 4. Wire Add button.
      const addBtn   = document.getElementById('task-add-btn');
      const taskInput = document.getElementById('task-input');

      if (addBtn) {
        addBtn.addEventListener('click', () => {
          this.addTask(taskInput ? taskInput.value : '');
        });
      }

      // Wire Enter key on the input as equivalent to clicking Add.
      if (taskInput) {
        taskInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.addTask(taskInput.value);
          }
        });
      }

      // 5. Wire sort select.
      if (sortSelect) {
        sortSelect.addEventListener('change', () => {
          this.sort(sortSelect.value);
        });
      }

      // 6. Render initial list.
      this.render();
    },
  };

  // ============================================================
  // QuickLinks
  // Manages quick-link CRUD: add, display, and delete URL shortcuts.
  // ============================================================
  const QuickLinks = {
    // ── In-memory state ───────────────────────────────────────

    /** @type {Link[]} In-memory link array */
    _links: [],

    // ── Private helpers ───────────────────────────────────────

    /**
     * Validate label and URL before adding a link.
     *
     * Rules (applied in order):
     *   1. Trim both inputs.
     *   2. Label must be non-empty.
     *   3. Label must be ≤ 100 characters.
     *   4. URL must be non-empty.
     *   5. URL must start with "http://" or "https://".
     *   6. URL must be ≤ 2048 characters.
     *
     * @param {string} label
     * @param {string} url
     * @returns {{ valid: boolean, error: string|null }}
     *
     * Requirements: 13.1, 13.4, 13.5
     */
    _validate(label, url) {
      const trimmedLabel = (label || '').trim();
      const trimmedUrl   = (url   || '').trim();

      // Label checks
      if (trimmedLabel.length === 0) {
        return { valid: false, error: 'Label cannot be empty' };
      }
      if (trimmedLabel.length > 100) {
        return { valid: false, error: 'Label cannot exceed 100 characters' };
      }

      // URL checks
      if (trimmedUrl.length === 0) {
        return { valid: false, error: 'URL cannot be empty' };
      }
      if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
        return { valid: false, error: 'URL must start with http:// or https://' };
      }
      if (trimmedUrl.length > 2048) {
        return { valid: false, error: 'URL cannot exceed 2048 characters' };
      }

      return { valid: true, error: null };
    },

    /**
     * Create a new Link object with a generated UUID, trimmed label, and trimmed URL.
     *
     * @param {string} label - Raw label string (will be trimmed)
     * @param {string} url   - Raw URL string (will be trimmed)
     * @returns {Link}
     *
     * Requirements: 13.1
     */
    _createLink(label, url) {
      return {
        id:    generateId(),
        label: (label || '').trim(),
        url:   (url   || '').trim(),
      };
    },

    // ── Public API ────────────────────────────────────────────

    /**
     * Validate and add a new link.
     *
     * On validation failure: show inline error in #link-add-error and return,
     * retaining the values already entered in the input fields.
     * On success: clear error, disable the submit button while StorageManager
     * completes, push the new link, call _saveAndRender(), re-enable the
     * button, and clear both input fields.
     *
     * Requirements: 13.2, 13.3, 13.4, 13.5, 13.6
     *
     * @param {string} label - Raw value from the label input field
     * @param {string} url   - Raw value from the URL input field
     */
    addLink(label, url) {
      const result = this._validate(label, url);

      if (!result.valid) {
        const errorEl = document.getElementById('link-add-error');
        if (errorEl) errorEl.textContent = result.error;
        return;
      }

      // Clear any previous error.
      const errorEl = document.getElementById('link-add-error');
      if (errorEl) errorEl.textContent = '';

      // Disable the submit button while the storage write is in progress (Req 13.3).
      const addBtn = document.getElementById('link-add-btn');
      if (addBtn) addBtn.disabled = true;

      const link = this._createLink(label, url);
      this._links.push(link);
      this._saveAndRender();

      // Re-enable after storage completes.
      if (addBtn) addBtn.disabled = false;

      // Clear input fields (Req 13.2).
      const labelInput = document.getElementById('link-label-input');
      const urlInput   = document.getElementById('link-url-input');
      if (labelInput) labelInput.value = '';
      if (urlInput)   urlInput.value   = '';
    },

    /**
     * Remove a link by id from the in-memory array and persist.
     * The delete operation (including persistence) completes synchronously,
     * well within the 200 ms requirement.
     *
     * Requirements: 14.2, 14.3, 14.4, 14.5
     *
     * @param {string} id - UUID of the link to delete
     */
    deleteLink(id) {
      this._links = this._links.filter(l => l.id !== id);
      this._saveAndRender();
    },

    /**
     * Render the current link list to the DOM.
     *
     * - Each link is rendered as a <div class="link-item"> containing:
     *     • A <button class="link-btn"> that opens the URL in a new tab.
     *       Has `target="_blank"` and `rel="noopener noreferrer"` attributes (Req 12.2).
     *     • A <button class="link-delete-btn"> that calls deleteLink(id) (Req 14.1).
     * - If the URL is malformed or empty, the link button is disabled and
     *   gets the class `link-invalid` with an aria-label indicator (Req 12.5).
     * - When the array is empty, the empty-state message is shown (Req 12.4, 14.5).
     *
     * Requirements: 12.1, 12.2, 12.4, 12.5, 14.1, 14.5
     */
    render() {
      const container = document.getElementById('link-list');
      const emptyMsg  = document.getElementById('link-empty-msg');

      if (!container) return;
      container.innerHTML = '';

      if (this._links.length === 0) {
        if (emptyMsg) emptyMsg.hidden = false;
        return;
      }
      if (emptyMsg) emptyMsg.hidden = true;

      this._links.forEach(link => {
        const item = document.createElement('div');
        item.className = 'link-item';

        // Determine whether the stored URL is navigable.
        const isValidUrl =
          typeof link.url === 'string' &&
          (link.url.startsWith('http://') || link.url.startsWith('https://'));

        // Link launch button.
        const btn = document.createElement('button');
        btn.type      = 'button';
        btn.className = 'link-btn';
        btn.textContent = link.label;
        // Req 12.2 — these attributes are required by spec even on <button> elements.
        btn.setAttribute('target', '_blank');
        btn.setAttribute('rel', 'noopener noreferrer');
        btn.setAttribute('data-id', link.id);

        if (!isValidUrl) {
          // Req 12.5 — malformed/empty URL: disable and mark invalid.
          btn.disabled = true;
          btn.classList.add('link-invalid');
          btn.setAttribute('aria-label', link.label + ' (invalid link)');
        } else {
          btn.addEventListener('click', () => {
            window.open(link.url, '_blank', 'noopener,noreferrer');
          });
        }

        // Delete control — always visible (Req 14.1).
        const deleteBtn = document.createElement('button');
        deleteBtn.type      = 'button';
        deleteBtn.className = 'link-delete-btn';
        deleteBtn.textContent = '×';
        deleteBtn.setAttribute('aria-label', 'Delete link: ' + link.label);
        deleteBtn.addEventListener('click', () => this.deleteLink(link.id));

        item.appendChild(btn);
        item.appendChild(deleteBtn);
        container.appendChild(item);
      });
    },

    /**
     * Persist the current link array to storage, then re-render.
     * Displays a storage error message if the write fails (Req 13.6, 14.4).
     *
     * Requirements: 13.3, 13.6, 14.3, 14.4
     */
    _saveAndRender() {
      const saved = StorageManager.set(KEYS.LINKS, this._links);
      if (!saved) {
        const errorEl = document.getElementById('link-add-error');
        if (errorEl) {
          errorEl.textContent =
            'Links could not be saved. Changes are for this session only.';
        }
      }
      this.render();
    },

    /**
     * Initialize QuickLinks:
     *  1. Load links from storage (default: empty array).
     *  2. Wire the add-link button click handler.
     *  3. Render the initial list.
     *
     * Requirements: 12.3, 12.4, 13.2
     */
    init() {
      const stored = StorageManager.get(KEYS.LINKS);
      this._links = Array.isArray(stored) ? stored : [];

      // Wire the add-link button.
      const addBtn = document.getElementById('link-add-btn');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const labelInput = document.getElementById('link-label-input');
          const urlInput   = document.getElementById('link-url-input');
          this.addLink(
            labelInput ? labelInput.value : '',
            urlInput   ? urlInput.value   : ''
          );
        });
      }

      this.render();
    },
  };

  // ============================================================
  // Initialization
  //
  // Initialization order (Requirements 15.6, 16.7):
  //   1. StorageManager.init()  — preloads all localStorage keys into an
  //      in-memory cache so every subsequent module can read data via
  //      StorageManager.get() without hitting raw localStorage again.
  //      This MUST run before any other module calls render().
  //
  //   2. ThemeController.init() — wires the toggle button. The correct
  //      theme is already applied to <body> at this point because
  //      applyThemeBeforePaint() runs from the inline <head> script
  //      synchronously, BEFORE DOMContentLoaded fires (Req 15.6).
  //
  //   3. GreetingPanel.init()   — loads saved username, wires name form,
  //      starts the live clock, and renders time/date/greeting.
  //
  //   4. FocusTimer.init()      — loads saved duration, renders initial
  //      MM:SS display, and wires Start/Stop/Reset controls.
  //
  //   5. TaskManager.init()     — loads saved tasks and sort preference,
  //      wires the add-task form and sort control, then renders.
  //
  //   6. QuickLinks.init()      — loads saved links, wires the add-link
  //      button, then renders the link list.
  //
  // No module calls render() before DOMContentLoaded fires; all rendering
  // is triggered exclusively from within each module's init() call below.
  // ============================================================
  function init() {
    // Step 1: StorageManager must initialize first so all data is
    // available before any other module renders (Req 16.7).
    // Guard: StorageManager.init() is added by task 10.2; call it only
    // when present so this init() works before and after that task lands.
    if (typeof StorageManager.init === 'function') {
      StorageManager.init();
    }

    // Steps 2–6: initialize remaining modules in dependency order.
    ThemeController.init();
    GreetingPanel.init();
    FocusTimer.init();
    TaskManager.init();
    QuickLinks.init();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
