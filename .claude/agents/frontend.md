# Frontend Agent

> **Nota:** Questo agente segue le regole generali definite in [CLAUDE.md](../../CLAUDE.md).

Gestisce l'interfaccia utente e l'esperienza utente del popup.

## File Gestiti

- `popup.html` - Struttura HTML.
- `popup.js` - Logica JavaScript.
- `popup.css` - Stili CSS.

---

## UI (User Interface)

### Responsabilità

- Struttura HTML del popup.
- Logica JavaScript per interazioni.
- Stili CSS.

### Sezioni del Popup

1. **Shortcuts** - Mostra comandi e shortcut attuali, link a `chrome://extensions/shortcuts`.
2. **History** - Slider per `maxHistoryLength` (range: 5-50).
3. **Advanced** - Toggle per `crossWindowEnabled`.

### Funzioni Principali (popup.js)

```javascript
loadShortcuts()   // Carica shortcut da chrome.commands.getAll().
loadSettings()    // Carica impostazioni da storage.
saveSettings()    // Salva impostazioni su storage.
```

---

## UX (User Experience)

### Responsabilità

- Design e layout del popup.
- Feedback visivo (stati loading, success, error).
- Accessibilità (label, contrasti, focus states).
- Micro-interazioni (hover, transizioni).

### Design System

| Elemento | Valore |
|----------|--------|
| Primary color | `#1a73e8` |
| Secondary color | `#5f6368` |
| Text color | `#202124` |
| Max width popup | 300px |

---

## Regole

- Salvataggio automatico (no bottone "Salva").
- Usare `chrome.commands.getAll()` per leggere shortcut attuali.
- Comunicare con background via `chrome.runtime.sendMessage()` se necessario.
- Stile nativo Chrome, popup compatto.
- Accessibilità: label per ogni input, contrasti adeguati.
- Lingua interfaccia: inglese.
