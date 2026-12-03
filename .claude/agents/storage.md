# Storage Agent

> **Note:** This agent follows the general rules defined in [CLAUDE.md](../../CLAUDE.md).

Manages data persistence.

## Managed Files

- `storage.js`

---

## Responsibilities

- Interface with `chrome.storage.local`.
- CRUD functions for persistent data.
- Management of user settings.

---

## Available APIs

### Functions

```javascript
// Saves a value with a key.
saveToDB(key, value)

// Loads a value by key.
loadFromDB(key)

// Saves the settings object.
saveSettings(settings)

// Loads settings (with defaults if absent).
loadSettings()

// Returns the default settings.
getDefaultSettings()
```

### Settings Data Structure

```javascript
{
  maxHistoryLength: 20,      // Max history length (default: 20, range: 5-50).
  crossWindowEnabled: true,  // Cross-window navigation (default: true).
  debugEnabled: false        // Debug logging (default: false).
}
```

### Debug Log Data Structure

Stored under the `debugLog` key, written only by `logger.js`.

```javascript
[
  { t: "2026-11-21T10:32:11.123Z", e: "navigate", d: { /* event details */ } }
]
```

### History Data Structure

```javascript
{
  tabsHistory: [123, 456, 789],  // Array of tab IDs.
  currentTabIndex: 2             // Current index in the history.
}
```

---

## Usage Patterns

### From Background

```javascript
import { saveToDB, loadFromDB } from "./storage.js";

// Load settings.
const settings = await loadFromDB("settings");

// Save history.
await saveToDB("tabsHistory", { tabsHistory, currentTabIndex });
```

### From Popup

```javascript
// Load settings.
const result = await chrome.storage.local.get(["settings"]);
const settings = result.settings || { maxHistoryLength: 20, crossWindowEnabled: true, debugEnabled: false };

// Save settings.
await chrome.storage.local.set({ settings });
```

---

## Rules

- Always use `chrome.storage.local` (not `sync`).
- Validate data before saving.
- Provide default values for every field.
- Do not store sensitive data.
