# Frontend Agent

> **Note:** This agent follows the general rules defined in [CLAUDE.md](../../CLAUDE.md).

Manages the user interface and the user experience of the popup.

## Managed Files

- `popup.html` - HTML structure.
- `popup.js` - JavaScript logic.
- `popup.css` - CSS styles.

---

## UI (User Interface)

### Responsibilities

- HTML structure of the popup.
- JavaScript logic for interactions.
- CSS styles.

### Popup Sections

1. **Shortcuts** - Shows current commands and shortcuts, link to `chrome://extensions/shortcuts`.
2. **History** - Slider for `maxHistoryLength` (range: 5-50).
3. **Advanced** - Toggle for `crossWindowEnabled`.
4. **Debug** - Toggle for `debugEnabled`, marker with an optional note, log download and clear.

### Main Functions (popup.js)

```javascript
loadShortcuts()   // Loads shortcuts from chrome.commands.getAll().
loadSettings()    // Loads settings from storage.
saveSettings()    // Saves settings to storage.
```

---

## UX (User Experience)

### Responsibilities

- Popup design and layout.
- Visual feedback (loading, success, error states).
- Accessibility (labels, contrast, focus states).
- Micro-interactions (hover, transitions).

### Design System

| Element | Value |
|---------|-------|
| Primary color | `#1a73e8` |
| Secondary color | `#5f6368` |
| Text color | `#202124` |
| Max popup width | 300px |

---

## Rules

- Automatic saving (no "Save" button).
- Use `chrome.commands.getAll()` to read the current shortcuts.
- Communicate with the background via `chrome.runtime.sendMessage()` when needed.
- Native Chrome style, compact popup.
- Accessibility: a label for every input, adequate contrast.
- Interface language: English.
