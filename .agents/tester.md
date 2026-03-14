# Tester Agent

> **Nota:** Questo agente segue le regole generali definite in [CLAUDE.md](../../CLAUDE.md).

Verifica il funzionamento del codice prodotto dagli altri agenti.

## Responsabilità

- Definire strategie di test.
- Creare checklist per test manuali.
- Implementare unit test dove utile.

---

## Checklist Test Manuale

### Funzionalità Core

- [ ] Navigazione previous-tab funziona (`Ctrl+.` / `Cmd+.`).
- [ ] Navigazione next-tab funziona (`Ctrl+Shift+.` / `Cmd+Shift+.`).
- [ ] History persiste dopo riavvio browser.
- [ ] Tab chiusi vengono rimossi dalla history.

### Popup

- [ ] Popup si apre correttamente cliccando sull'icona.
- [ ] Shortcut vengono mostrati correttamente.
- [ ] Link "Customize" apre `chrome://extensions/shortcuts`.
- [ ] Slider history funziona (range 5-50).
- [ ] Toggle cross-window funziona.
- [ ] Impostazioni vengono salvate automaticamente.
- [ ] Impostazioni persistono dopo chiusura popup.

### Cross-Window

- [ ] Navigazione tra tab di finestre diverse (se abilitata).
- [ ] La finestra di destinazione viene portata in primo piano.

---

## Scenari Edge Case

- [ ] History vuota (nessuna navigazione precedente).
- [ ] Un solo tab aperto.
- [ ] Tab chiuso mentre si naviga nella history.
- [ ] Riavvio service worker (Chrome può terminarlo).
- [ ] Navigazione rapida (shortcut premuti velocemente).
- [ ] maxHistoryLength raggiunto (tab vecchi rimossi).

---

## Come Testare

### Setup

1. Caricare estensione: `chrome://extensions` → Developer mode → Load unpacked.
2. Aprire console service worker: click su "service worker" nella pagina estensione.

### Test Navigazione

1. Aprire 3+ tab.
2. Navigare tra i tab cliccando.
3. Usare shortcut per tornare indietro.
4. Usare shortcut per andare avanti.
5. Verificare nella console i log di navigazione.

### Test Persistenza

1. Navigare tra alcuni tab.
2. Chiudere completamente Chrome.
3. Riaprire Chrome.
4. Verificare che la navigazione riprenda dalla history salvata.

### Test Settings

1. Aprire popup.
2. Modificare slider history.
3. Chiudere e riaprire popup.
4. Verificare che il valore sia mantenuto.
