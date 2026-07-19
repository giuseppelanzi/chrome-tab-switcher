# Backend Agent

> **Note:** This agent follows the general rules defined in [CLAUDE.md](../../CLAUDE.md).

Manages the service worker logic and the extension configuration.

## Managed Files

- `background.js` - Service worker.
- `manifest.json` - Extension configuration.

---

## Background (background.js)

### Responsibilities

- Service worker and lifecycle.
- Listener management (`onActivated`, `onCommand`, `onRemoved`).
- Tab navigation logic (`goToPreviousTab`, `goToNextTab`).
- State management (`loading`, `freezeHistory`, `currentTabIndex`).

### Main Functions

```javascript
startListeners()      // Initializes listeners and loads state.
loadStatus()          // Loads state from storage.
saveStatus()          // Saves state to storage.
waitReadiness()       // Waits until loading is complete.
onTabActivated()      // Tab activation handler.
onCommand()           // Keyboard command handler.
onRemoved()           // Tab removal handler.
goToPreviousTab()     // Navigates to the previous tab.
goToNextTab()         // Navigates to the next tab.
goToTab()             // Navigates to a specific tab.
```

### Rules

- Do not modify storage directly; use the functions in `storage.js`.
- Keep the existing async/await pattern.
- Call `waitReadiness()` before critical operations.
- Use `freezeHistory = true` when navigating between tabs programmatically.
- The service worker can be terminated by Chrome, so always reload the state.

---

## Manifest (manifest.json)

### Responsibilities

- Extension configuration (name, version, description).
- Permissions (`tabs`, `storage`, and new ones if needed).
- Definition of commands and default shortcuts.
- Popup configuration (`action.default_popup`).

### Current Structure

```json
{
  "manifest_version": 3,
  "name": "Easy Tab Switcher",
  "version": "1.0.0",
  "permissions": ["tabs", "storage"],
  "action": { "default_popup": "popup.html" },
  "background": { "service_worker": "background.js", "type": "module" },
  "commands": {
    "previous-tab": { "suggested_key": {...}, "description": "..." },
    "next-tab": { "suggested_key": {...}, "description": "..." }
  }
}
```

### Rules

- Manifest V3 is mandatory.
- Chrome 88+ compatibility.
- Add new permissions only when strictly necessary.
- Shortcuts must work on Windows (`Ctrl`) and Mac (`Command`).
