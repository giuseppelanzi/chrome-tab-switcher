# Tester Agent

> **Note:** This agent follows the general rules defined in [CLAUDE.md](../../CLAUDE.md).

Verifies that the code produced by the other agents works.

## Responsibilities

- Define test strategies.
- Create checklists for manual tests.
- Implement unit tests where useful.

---

## Manual Test Checklist

### Core Functionality

- [ ] previous-tab navigation works (`Ctrl+.` / `Cmd+.`).
- [ ] next-tab navigation works (`Ctrl+Shift+.` / `Cmd+Shift+.`).
- [ ] History persists after a browser restart.
- [ ] Closed tabs are removed from the history.

### Popup

- [ ] Popup opens correctly when clicking the icon.
- [ ] Shortcuts are shown correctly.
- [ ] "Customize" link opens `chrome://extensions/shortcuts`.
- [ ] History slider works (range 5-50).
- [ ] Cross-window toggle works.
- [ ] Settings are saved automatically.
- [ ] Settings persist after closing the popup.

### Cross-Window

- [ ] Navigation between tabs of different windows (if enabled).
- [ ] The target window is brought to the foreground.

### Debug

- [ ] The Debug toggle is off by default and persists.
- [ ] With debug off, nothing is logged and the service worker console has no `console.log`.
- [ ] With debug on, tab switches and shortcuts grow the counter and print `[ETS] ...` lines.
- [ ] Moving the history slider does not turn debug off.
- [ ] "Add marker" (button or Enter) adds a `marker` entry with the note and a snapshot.
- [ ] "Download log" saves a `.log` file with the header and one line per entry.
- [ ] "Clear" resets the counter to 0 (a cold service worker may add its startup entries right after).
- [ ] Turning debug on while the service worker is stopped still logs `debug-enabled`.

---

## Edge Case Scenarios

- [ ] Empty history (no previous navigation).
- [ ] Only one tab open.
- [ ] Tab closed while navigating the history.
- [ ] Service worker restart (Chrome may terminate it).
- [ ] Tab switch after 30+ s of inactivity (service worker stopped): the tab is recorded and `Cmd+.` goes back to it.
- [ ] Rapid navigation (shortcuts pressed quickly).
- [ ] maxHistoryLength reached (old tabs removed).

---

## How to Test

### Setup

1. Load the extension: `chrome://extensions` → Developer mode → Load unpacked.
2. Open the service worker console: click "service worker" on the extension page.

### Navigation Test

1. Open 3+ tabs.
2. Navigate between tabs by clicking.
3. Use the shortcut to go back.
4. Use the shortcut to go forward.
5. Check the navigation logs in the console.

### Persistence Test

1. Navigate between a few tabs.
2. Close Chrome completely.
3. Reopen Chrome.
4. Verify that navigation resumes from the saved history.

### Settings Test

1. Open the popup.
2. Change the history slider.
3. Close and reopen the popup.
4. Verify that the value is retained.
