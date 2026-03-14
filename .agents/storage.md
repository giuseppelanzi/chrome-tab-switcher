# Storage Agent

> **Nota:** Questo agente segue le regole generali definite in [CLAUDE.md](../../CLAUDE.md).

Gestisce la persistenza dei dati.

## File Gestiti

- `storage.js`

---

## Responsabilità

- Interfaccia con `chrome.storage.local`.
- Funzioni CRUD per i dati persistenti.
- Gestione delle impostazioni utente.

---

## API Disponibili

### Funzioni

```javascript
// Salva un valore con chiave.
saveToDB(key, value)

// Carica un valore per chiave.
loadFromDB(key)

// Salva oggetto impostazioni.
saveSettings(settings)

// Carica impostazioni (con default se assenti).
loadSettings()

// Ritorna impostazioni di default.
getDefaultSettings()
```

### Struttura Dati Settings

```javascript
{
  maxHistoryLength: 20,      // Lunghezza max history (default: 20, range: 5-50).
  crossWindowEnabled: true   // Navigazione cross-window (default: true).
}
```

### Struttura Dati History

```javascript
{
  tabsHistory: [123, 456, 789],  // Array di tab ID.
  currentTabIndex: 2             // Indice corrente nella history.
}
```

---

## Pattern di Utilizzo

### Da Background

```javascript
import { saveToDB, loadFromDB } from "./storage.js";

// Carica settings.
const settings = await loadFromDB("settings");

// Salva history.
await saveToDB("tabsHistory", { tabsHistory, currentTabIndex });
```

### Da Popup

```javascript
// Carica settings.
const result = await chrome.storage.local.get(["settings"]);
const settings = result.settings || { maxHistoryLength: 20, crossWindowEnabled: true };

// Salva settings.
await chrome.storage.local.set({ settings });
```

---

## Regole

- Usare sempre `chrome.storage.local` (non `sync`).
- Validare i dati prima di salvare.
- Fornire valori di default per ogni campo.
- Non salvare dati sensibili.
