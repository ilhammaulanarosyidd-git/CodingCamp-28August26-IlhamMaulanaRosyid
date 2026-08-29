# Requirements Document

## Introduction

The **To Do List Life Dashboard** is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It serves as a personal productivity hub accessible from any modern browser, providing a greeting panel, a customizable focus timer (Pomodoro-style), a task management list, and a quick-links launcher — all persisted in the browser's Local Storage with no backend required. The application supports light/dark mode, custom user names, duplicate task prevention, task sorting, and configurable timer durations.

---

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **Greeting_Panel**: The UI component that displays the current time, date, and a time-based greeting message.
- **Focus_Timer**: The countdown timer component that follows a Pomodoro-style workflow.
- **Task_Manager**: The UI component responsible for adding, editing, completing, sorting, and deleting tasks.
- **Task**: A single to-do item containing a title, completion status, and creation timestamp.
- **Quick_Links**: The UI component that renders user-defined shortcut buttons pointing to external URLs.
- **Link**: A single quick-link item containing a label and a URL.
- **Storage_Manager**: The module responsible for reading and writing all persistent data to and from the browser's Local Storage API.
- **Theme_Controller**: The module responsible for managing and persisting the light/dark mode preference.
- **User**: The person operating the Dashboard in a browser.
- **Local_Storage**: The browser's built-in `localStorage` Web API used for client-side persistence.
- **Pomodoro_Duration**: The configurable countdown duration for the Focus_Timer, expressed in minutes.
- **Session**: A single browser tab instance of the Dashboard from page load to page unload.

---

## Requirements

---

### Requirement 1: Greeting Panel — Time and Date Display

**User Story:** As a User, I want to see the current time and date on the Dashboard, so that I can stay aware of the present moment without switching to another application.

#### Acceptance Criteria

1. THE Greeting_Panel SHALL display the current local time in HH:MM 24-hour format, updated every 60 seconds.
2. THE Greeting_Panel SHALL display the current local date in the format "Weekday, DD Month YYYY" (e.g., "Monday, 28 August 2026").
3. WHEN the Dashboard page loads, THE Greeting_Panel SHALL render the current local time and date within 1 second, without requiring user interaction.
4. IF the system clock is unavailable when the Dashboard page loads, THEN THE Greeting_Panel SHALL display an error message indicating that the time and date cannot be retrieved.

---

### Requirement 2: Greeting Panel — Time-Based Greeting Message

**User Story:** As a User, I want to see a greeting that changes based on the time of day, so that the Dashboard feels personal and context-aware.

#### Acceptance Criteria

1. WHILE the local time is between 05:00 and 11:59, THE Greeting_Panel SHALL display the message "Good Morning".
2. WHILE the local time is between 12:00 and 17:59, THE Greeting_Panel SHALL display the message "Good Afternoon".
3. WHILE the local time is between 18:00 and 21:59, THE Greeting_Panel SHALL display the message "Good Evening".
4. WHILE the local time is between 22:00 and 04:59, THE Greeting_Panel SHALL display the message "Good Night".
5. WHEN the Dashboard page loads, THE Greeting_Panel SHALL evaluate the current local time and display the correct greeting within 500 milliseconds of the page becoming interactive.
6. WHILE the Dashboard page is open, THE Greeting_Panel SHALL re-evaluate the local time at least once per minute and update the displayed greeting if the current time has crossed into a new greeting period as defined in criteria 1–4.

---

### Requirement 3: Greeting Panel — Custom User Name

**User Story:** As a User, I want to enter my name so the greeting addresses me personally, so that the Dashboard feels tailored to me.

#### Acceptance Criteria

1. THE Greeting_Panel SHALL provide an input field for the User to enter a display name of up to 50 characters.
2. WHEN the User submits a non-empty display name, THE Greeting_Panel SHALL incorporate the name into the greeting message using the format "[Time-of-Day Salutation], [display name]".
3. WHEN the User submits a non-empty display name, THE Storage_Manager SHALL persist the display name to Local_Storage within 500 milliseconds.
4. WHEN the Dashboard page loads and a previously saved display name exists in Local_Storage, THE Greeting_Panel SHALL load and display that name without requiring re-entry.
5. IF the User submits a display name exceeding 50 characters, THEN THE Greeting_Panel SHALL reject the input and display an error message indicating the character limit, without persisting any value.
6. IF the User clears the name field and submits, THEN THE Greeting_Panel SHALL display the greeting without a personal name and THE Storage_Manager SHALL remove the previously saved display name from Local_Storage.
7. IF Local_Storage is unavailable when the User submits a display name, THEN THE Storage_Manager SHALL display an error message indicating that the name could not be saved, and THE Greeting_Panel SHALL display the entered name for the current session only.

---

### Requirement 4: Focus Timer — Countdown Behavior

**User Story:** As a User, I want a focus timer that counts down from a set duration, so that I can work in focused intervals.

#### Acceptance Criteria

1. THE Focus_Timer SHALL display the remaining time in MM:SS format, where MM is a zero-padded integer in the range 00–99 and SS is a zero-padded integer in the range 00–59.
2. WHEN the User activates the Start control, THE Focus_Timer SHALL begin counting down one second at a time from the currently displayed remaining time.
3. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL update the displayed time every second, decrementing the remaining time by exactly one second per update.
4. WHEN the countdown reaches 00:00, THE Focus_Timer SHALL stop automatically and display a visible completion status message within the timer interface.
5. IF the User activates the Start control while the Focus_Timer is already counting down, THEN THE Focus_Timer SHALL ignore the activation and continue the current countdown without interruption.
6. WHEN the User activates the Stop control during a countdown, THE Focus_Timer SHALL pause the countdown and retain the remaining time as displayed at the moment of activation.
7. IF the User activates the Stop control while the Focus_Timer is not counting down, THEN THE Focus_Timer SHALL ignore the activation and retain the currently displayed time unchanged.
8. WHEN the User activates the Reset control, THE Focus_Timer SHALL stop any active countdown and restore the displayed time to the configured Pomodoro_Duration.
9. IF the configured Pomodoro_Duration is not set or is invalid at the time the User activates the Reset control, THEN THE Focus_Timer SHALL restore the displayed time to a default duration of 25:00.

---

### Requirement 5: Focus Timer — Configurable Duration

**User Story:** As a User, I want to change the timer duration from the default 25 minutes, so that I can adapt the focus interval to my own workflow.

#### Acceptance Criteria

1. THE Focus_Timer SHALL default to a Pomodoro_Duration of 25 minutes on first use.
2. THE Focus_Timer SHALL provide an input mechanism for the User to specify a custom Pomodoro_Duration as a whole number of minutes between 1 and 120 inclusive, rejecting non-integer and non-numeric input before submission.
3. WHEN the User saves a valid custom Pomodoro_Duration, THE Storage_Manager SHALL persist the value to Local_Storage and confirm the save by displaying a success indication to the User.
4. WHEN the Dashboard page loads and a saved Pomodoro_Duration exists in Local_Storage, THE Focus_Timer SHALL initialize to that saved duration without requiring any User action.
5. IF the User enters a Pomodoro_Duration value that is not a whole number, is less than 1, or is greater than 120, THEN THE Focus_Timer SHALL reject the value, display an error message indicating the valid range of 1 to 120 minutes, and preserve the previously active Pomodoro_Duration unchanged.
6. WHEN the Pomodoro_Duration is changed while a countdown session is in progress, THE Focus_Timer SHALL apply the new duration only after the User activates the Reset control or after the current countdown session reaches zero.
7. IF Local_Storage is unavailable when the User saves a custom Pomodoro_Duration, THEN THE Storage_Manager SHALL display an error message indicating that the duration could not be saved, and THE Focus_Timer SHALL continue operating with the entered duration for the current session only.

---

### Requirement 6: Task Manager — Add Tasks

**User Story:** As a User, I want to add new tasks to my to-do list, so that I can track the things I need to do.

#### Acceptance Criteria

1. THE Task_Manager SHALL provide a text input field accepting up to 500 characters and a submission control for creating a new Task.
2. WHEN the User submits a task title containing at least 1 non-whitespace character, THE Task_Manager SHALL add the Task to the list with a default completion status of incomplete.
3. WHEN a new Task is added, THE Storage_Manager SHALL persist the updated task list to Local_Storage within 500 milliseconds.
4. WHEN a new Task is added, THE Task_Manager SHALL clear the text input field.
5. IF the User attempts to submit an empty task title or a title containing only whitespace characters, THEN THE Task_Manager SHALL reject the submission and display a descriptive validation message without adding a Task.
6. IF the User submits a task title exceeding 500 characters, THEN THE Task_Manager SHALL reject the submission and display a validation message indicating the maximum character limit.
7. IF Local_Storage write operation fails when persisting a new Task, THEN THE Storage_Manager SHALL display an error message indicating the task could not be saved, and THE Task_Manager SHALL retain the newly added task in the current session's displayed list.

---

### Requirement 7: Task Manager — Prevent Duplicate Tasks

**User Story:** As a User, I want the system to prevent me from adding a task that already exists, so that my list stays clean and free of repetition.

#### Acceptance Criteria

1. WHEN the User submits a task title that matches an existing Task title (case-insensitive comparison), THE Task_Manager SHALL reject the submission and display a message indicating the task already exists.
2. THE Task_Manager SHALL perform duplicate detection against the full current task list, including both incomplete and completed Tasks.
3. WHEN the User submits a task title consisting entirely of whitespace characters, THE Task_Manager SHALL reject the submission and display a message indicating the title is invalid.
4. IF the task list contains no existing Tasks, THEN THE Task_Manager SHALL accept any non-empty task title submission without performing duplicate detection.

---

### Requirement 8: Task Manager — Edit Tasks

**User Story:** As a User, I want to edit the title of an existing task, so that I can correct mistakes or update task descriptions.

#### Acceptance Criteria

1. THE Task_Manager SHALL provide an edit control for each Task in the list.
2. WHEN the User activates the edit control for a Task, THE Task_Manager SHALL display the current task title in an editable text field with focus set to the field.
3. WHEN the User saves an edited task title that contains between 1 and 255 non-whitespace characters and does not match any other existing Task title (case-insensitive), THE Task_Manager SHALL update the Task with the new trimmed title.
4. WHEN a Task title is updated, THE Storage_Manager SHALL persist the updated task list to Local_Storage within 500 milliseconds.
5. IF the User saves an edited task title that is empty or contains only whitespace characters, THEN THE Task_Manager SHALL reject the change, retain the original task title, and display a validation message indicating the title cannot be empty.
6. IF the User saves an edited task title that matches an existing Task title (case-insensitive), THEN THE Task_Manager SHALL reject the change, retain the original task title, and display a validation message indicating the duplicate title.
7. IF the User saves an edited task title that exceeds 255 characters, THEN THE Task_Manager SHALL reject the change, retain the original task title, and display a validation message indicating the maximum character limit.
8. WHEN the User cancels an edit, THE Task_Manager SHALL discard all changes and restore the original task title within 100 milliseconds.
9. WHILE a Task is in edit mode, THE Task_Manager SHALL allow only one Task to be in edit mode at a time.

---

### Requirement 9: Task Manager — Mark Tasks as Done

**User Story:** As a User, I want to mark tasks as completed, so that I can track my progress.

#### Acceptance Criteria

1. THE Task_Manager SHALL provide a completion toggle control for each Task in the task list.
2. WHEN the User activates the completion toggle for an incomplete Task, THE Task_Manager SHALL mark the Task as completed and apply a visual distinction to the Task text.
3. WHEN the User activates the completion toggle for a completed Task, THE Task_Manager SHALL mark the Task as incomplete and remove the completed visual distinction from the Task text.
4. WHEN a Task's completion status changes, THE Storage_Manager SHALL persist the updated task list to Local_Storage within 1 second.
5. IF the Local_Storage write operation fails when persisting a Task completion status change, THEN THE Storage_Manager SHALL display an error message indicating the change could not be saved, and the Task_Manager SHALL retain the updated completion status in the current session.

---

### Requirement 10: Task Manager — Delete Tasks

**User Story:** As a User, I want to delete tasks I no longer need, so that I can keep my list relevant and uncluttered.

#### Acceptance Criteria

1. THE Task_Manager SHALL provide a delete control for each Task in the list.
2. WHEN the User activates the delete control for a Task, THE Task_Manager SHALL remove that Task and its associated delete control from the list.
3. WHEN a Task is deleted, THE Storage_Manager SHALL persist the updated task list to Local_Storage within 1 second.
4. IF Local_Storage is unavailable when persisting after a Task deletion, THEN THE Storage_Manager SHALL display an error message indicating the change could not be saved, and THE Task_Manager SHALL retain the deletion in the current session's displayed list.
5. WHEN all Tasks are deleted, THE Task_Manager SHALL display a message indicating the task list is empty.

---

### Requirement 11: Task Manager — Sort Tasks

**User Story:** As a User, I want to sort my task list, so that I can view tasks in the order most useful to me.

#### Acceptance Criteria

1. THE Task_Manager SHALL provide a sort control offering at minimum the following sort options: alphabetical ascending (A–Z), alphabetical descending (Z–A), incomplete tasks first, and completed tasks first.
2. WHEN the User selects a sort option, THE Task_Manager SHALL reorder the displayed task list according to the selected criterion within 100 milliseconds.
3. WHEN the User selects a sort option, THE Storage_Manager SHALL persist the selected sort preference to Local_Storage.
4. WHEN the Dashboard page loads and a saved sort preference exists in Local_Storage, THE Task_Manager SHALL apply that sort order to the task list on render.
5. IF Local_Storage is unavailable when the User selects a sort option, THEN THE Task_Manager SHALL apply the selected sort order for the current session without persisting the preference.
6. IF Local_Storage is unavailable on page load, THEN THE Task_Manager SHALL render the task list using alphabetical ascending (A–Z) as the default sort order.

---

### Requirement 12: Quick Links — Display and Launch

**User Story:** As a User, I want to see shortcut buttons for my favorite websites, so that I can open them quickly without typing URLs.

#### Acceptance Criteria

1. THE Quick_Links SHALL render each saved Link as a labeled button displaying the Link's name, with a maximum label length of 50 characters.
2. WHEN the User activates a Link button, THE Quick_Links SHALL open the associated URL in a new browser tab without navigating away from the current page.
3. WHEN the Dashboard page loads and saved Links exist in Local_Storage, THE Quick_Links SHALL render all saved Links within 500 milliseconds without requiring re-entry.
4. WHEN the Dashboard page loads and no saved Links exist in Local_Storage, THE Quick_Links SHALL display a message indicating that no links have been saved.
5. IF the URL associated with a Link button is malformed or empty, THEN THE Quick_Links SHALL disable that button and display an indicator on it signaling that the link is invalid.

---

### Requirement 13: Quick Links — Add and Save Links

**User Story:** As a User, I want to add and save new quick links, so that I can build a personalized set of shortcuts.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide an input field for a link label accepting up to 100 characters, an input field for a URL accepting up to 2048 characters, and a submission control.
2. WHEN the User submits a non-empty label and a valid URL, THE Quick_Links SHALL append the Link to the end of the list and render it as a button displaying the label text within 300 milliseconds.
3. WHEN a new Link is added, THE Storage_Manager SHALL persist the updated link list to Local_Storage before the submission control becomes interactive again.
4. IF the User submits an empty label or an empty URL, THEN THE Quick_Links SHALL reject the submission, retain the values already entered in the input fields, and display a validation message indicating which field is empty.
5. IF the User submits a URL that does not begin with "http://" or "https://", THEN THE Quick_Links SHALL reject the submission, retain the values already entered in the input fields, and display a validation message indicating the URL format requirement.
6. IF Local_Storage is unavailable when THE Storage_Manager attempts to persist the link list, THEN THE Quick_Links SHALL display an error message indicating the link could not be saved and preserve the newly added link in the current session's displayed list.

---

### Requirement 14: Quick Links — Delete Links

**User Story:** As a User, I want to remove quick links I no longer need, so that my shortcuts stay relevant.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide a delete control for each saved Link that is visible without requiring hover or focus.
2. WHEN the User activates the delete control for a Link, THE Quick_Links SHALL remove that Link from the list within 200 milliseconds.
3. WHEN a Link is deleted, THE Storage_Manager SHALL persist the updated link list to Local_Storage before the delete operation is considered complete.
4. IF Local_Storage is unavailable when persisting after a Link deletion, THEN THE Storage_Manager SHALL display an error message indicating the change could not be saved, and THE Quick_Links SHALL retain the deletion in the current session's displayed list.
5. WHEN all Links are deleted, THE Quick_Links SHALL display the empty state message indicating that no links have been saved.

---

### Requirement 15: Theme Controller — Light/Dark Mode Toggle

**User Story:** As a User, I want to switch between light and dark mode, so that I can use the Dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Theme_Controller SHALL provide a toggle control permanently visible in the Dashboard header.
2. WHEN the User activates the theme toggle, THE Theme_Controller SHALL switch the Dashboard from the currently active mode to the opposite mode (light to dark, or dark to light).
3. WHEN the theme changes, THE Theme_Controller SHALL apply the new color scheme to all visible Dashboard components within 100 milliseconds, without a page reload.
4. WHEN the theme changes, THE Theme_Controller SHALL update the toggle control's visual state to reflect the currently active mode.
5. WHEN the theme changes, THE Storage_Manager SHALL persist the selected theme preference to Local_Storage.
6. WHEN the Dashboard page loads and a saved theme preference exists in Local_Storage, THE Theme_Controller SHALL apply that theme synchronously before the first paint of any visible content.
7. IF no theme preference is saved in Local_Storage, THEN THE Theme_Controller SHALL default to light mode.
8. IF Local_Storage is unavailable when reading or writing the theme preference, THEN THE Theme_Controller SHALL apply the default light mode and continue operating without persisting the preference for that session.

---

### Requirement 16: Storage Manager — Data Persistence

**User Story:** As a User, I want all my data saved automatically, so that the Dashboard retains my settings and tasks between browser sessions.

#### Acceptance Criteria

1. THE Storage_Manager SHALL use the browser's Local_Storage API as the sole persistence mechanism.
2. THE Storage_Manager SHALL store all data as serialized JSON strings in Local_Storage.
3. THE Storage_Manager SHALL deserialize JSON strings from Local_Storage into structured objects before making data available to Dashboard components.
4. IF Local_Storage data for a given key is malformed or unparsable, THEN THE Storage_Manager SHALL discard the corrupted value, initialize that key with a valid default, and continue normal operation.
5. THE Dashboard SHALL make no network requests to any backend server to read or render user settings and tasks after the initial page load.
6. WHEN any Dashboard setting or task data changes, THE Storage_Manager SHALL write the updated serialized JSON for the affected key to Local_Storage before the next browser event loop cycle completes.
7. WHEN the Dashboard initializes, THE Storage_Manager SHALL read all recognized Local_Storage keys and make the deserialized data available to Dashboard components before any Dashboard component renders.

---

### Requirement 17: Technical Constraints — File and Browser Compatibility

**User Story:** As a User, I want the Dashboard to work in any modern browser with a single HTML file setup, so that I can use it anywhere without installation.

#### Acceptance Criteria

1. THE Dashboard SHALL be implemented using only HTML, CSS, and Vanilla JavaScript, with no external frameworks, libraries, or remotely fetched resources of any kind.
2. THE Dashboard SHALL confine all styling to a single CSS file located in the `css/` directory.
3. THE Dashboard SHALL confine all scripting to a single JavaScript file located in the `js/` directory.
4. THE Dashboard SHALL load and operate correctly in Chrome, Firefox, Edge, and Safari at their latest stable release versions at the time of testing, where "operate correctly" means all features render and function without errors in the browser console.
5. THE Dashboard SHALL open directly from the local file system via the `file://` protocol without requiring a local server, such that all features load and function correctly without making any network requests at runtime.
