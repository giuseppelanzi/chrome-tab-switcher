# Backend Agent

> **Nota:** Questo agente segue le regole generali definite in [CLAUDE.md](../../CLAUDE.md).

Gestisce la logica del service worker e la configurazione dell'estensione.

## File Gestiti

- `background.js` - Service worker.
- `manifest.json` - Configurazione estensione.

---

## Background (background.js)

### Responsabilità

- Service worker e lifecycle.
- Gestione listeners (`onActivated`, `onCommand`, `onRemoved`).
- Logica di navigazione tab (`goToPreviousTab`, `goToNextTab`).
- Gestione stato (`loading`, `freezeHistory`, `currentTabIndex`).

### Funzioni Principali

```javascript
startListeners()      // Inizializza listeners e carica stato.
loadStatus()          // Carica stato da storage.
saveStatus()          // Salva stato su storage.
waitReadiness()       // Attende che il caricamento sia completo.
onTabActivated()      // Handler attivazione tab.
onCommand()           // Handler comandi keyboard.
onRemoved()           // Handler rimozione tab.
goToPreviousTab()     // Naviga al tab precedente.
goToNextTab()         // Naviga al tab successivo.
goToTab()             // Naviga a un tab specifico.
```

### Regole

- Non modificare direttamente lo storage, usare le funzioni di `storage.js`.
- Mantenere il pattern async/await esistente.
- Chiamare `waitReadiness()` prima di operazioni critiche.
- Usare `freezeHistory = true` quando si naviga programmaticamente tra tab.
- Il service worker può essere terminato da Chrome, ricaricare sempre lo stato.

---

## Manifest (manifest.json)

### Responsabilità

- Configurazione estensione (nome, versione, descrizione).
- Permessi (`tabs`, `storage`, e nuovi se necessari).
- Definizione comandi e shortcut di default.
- Configurazione popup (`action.default_popup`).

### Struttura Attuale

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

### Regole

- Manifest V3 obbligatorio.
- Compatibilità Chrome 88+.
- Aggiungere nuovi permessi solo se strettamente necessari.
- Shortcut devono funzionare su Windows (`Ctrl`) e Mac (`Command`).
