# Escludere i tab delle app installate dalla cronologia

## Contesto

TODO in `_analysis/todo.md`: *"impedire che vengano gestiti i tab delle app installate sul sistema (come youtube music)"*.

Oggi `background.js` traccia **tutti** i tab indistintamente (`chrome.tabs.query({})` e `chrome.tabs.onActivated`). Le PWA/app installate (YouTube Music, Spotify, ecc.) aprono una finestra dedicata con `window.type === "app"` (oppure `"popup"`). Quando l'utente interagisce con queste finestre, il tab finisce nella history e gli shortcut `Ctrl/Cmd+.` possono portare l'utente su quella finestra "app" invece che restare sui tab del browser — comportamento indesiderato.

Obiettivo: le finestre non-`normal` non devono mai entrare in `tabsHistory`, e se per qualche motivo ci finiscono (history esistente) vanno ripulite.

## Approccio

Filtrare a monte, in fase di attivazione, controllando il tipo di finestra. `chrome.tabs.onActivated` riceve `activeInfo` che contiene già `windowId`, quindi basta una `chrome.windows.get(windowId)` e scartare se `window.type !== "normal"`.

Stessa logica applicata al purge iniziale per pulire history ereditata.

## Modifiche

### `background.js`

1. **Nuovo helper** `isNormalWindow(windowId)`:
   - `const win = await chrome.windows.get(windowId);`
   - ritorna `win.type === "normal"` (try/catch → `false` in caso di errore).
   - Separare le parti con `//` come da convenzione `CLAUDE.md`.

2. **`onTabActivated(activeInfo)`** (riga 115):
   - Dopo il blocco `freezeHistory` (per preservarne il reset) aggiungere:
     ```js
     // Ignoro i tab delle finestre app/popup (es. PWA come YouTube Music).
     if (!(await isNormalWindow(activeInfo.windowId)))
       return;
     ```

3. **`purgeMissingTabs()`** (riga 34):
   - Dopo `chrome.tabs.query({})`, filtrare via i tab di finestre non-`normal`:
     ```js
     // Recupero la mappa windowId → type per filtrare le app windows.
     const windows = await chrome.windows.getAll();
     const normalWindowIds = new Set(windows.filter(w => w.type === "normal").map(w => w.id));
     openedTabs = openedTabs.filter(t => normalWindowIds.has(t.windowId));
     ```
   - Così le history residue che puntano a tab in finestre app vengono rimosse come "missing".

### `manifest.json`

Nessuna modifica richiesta: `chrome.windows` è disponibile in MV3 senza permission aggiuntive per la lettura di `type`/`id`. Se in test Chrome restituisce dati insufficienti, aggiungere `"tabs"` ai `permissions`.

## File critici

- `background.js` — unico file da modificare.
- `manifest.json` — solo se emerge necessità di `"tabs"` permission in fase di test.

## Verifica

1. Caricare la cartella come unpacked extension da `chrome://extensions` (oppure `node build-zip.js`).
2. Installare una PWA (es. YouTube Music) così da avere una finestra app.
3. Scenario A — alternare tra due tab in finestra normale, poi cliccare sulla finestra YouTube Music, tornare al browser: premendo `Cmd+.` l'estensione deve tornare al tab precedente **nel browser**, non alla finestra app.
4. Scenario B — partire con history che include un tab di finestra app (simulare commentando temporaneamente il filtro, navigare, riattivare): al reload del service worker `purgeMissingTabs` deve rimuoverlo (verificabile dai log `console.log("purged", ...)`).
5. Scenario C — regressione: verificare che lo switch tra tab normali continui a funzionare come prima (Ctrl/Cmd+. avanti/indietro).
