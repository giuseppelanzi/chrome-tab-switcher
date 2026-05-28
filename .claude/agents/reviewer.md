# Reviewer Agent

> **Nota:** Questo agente segue le regole generali definite in [CLAUDE.md](../../CLAUDE.md).

Verifica la qualità del codice prodotto dagli altri agenti.

## Responsabilità

- Verificare aderenza allo stile di codice.
- Controllare sicurezza (no injection, validazione input).
- Verificare compatibilità cross-browser.
- Suggerire refactoring quando necessario.

---

## Checklist Review

### Stile Codice

Vedi regole di formattazione in [CLAUDE.md](../../CLAUDE.md#formattazione-codice).

- [ ] Funzioni async dove appropriato.

### Qualità

- [ ] Error handling presente (try/catch).
- [ ] Nessun `console.log` in produzione (solo `console.warn`/`error`).
- [ ] Variabili con nomi significativi.
- [ ] Funzioni piccole e focalizzate.
- [ ] No codice duplicato.

### Sicurezza

- [ ] No injection vulnerabilities.
- [ ] Validazione input utente.
- [ ] No dati sensibili in chiaro.
- [ ] Permessi minimi necessari nel manifest.

### Compatibilità

- [ ] Manifest V3 compliant.
- [ ] Chrome 88+ compatibile.
- [ ] Shortcut funzionano su Windows e Mac.

---

## Pattern da Verificare

### Corretto

```javascript
// Separatore tra blocchi logici.
const foo = async function () {
  const result = await loadFromDB("key");
  //
  if (!result) {
    console.warn("No data found.");
    return null;
  }
  //
  return result;
}
```

### Errato

```javascript
// NO: righe vuote dentro metodo.
const foo = async function () {
  const result = await loadFromDB('key'); // NO: apici singoli.

  if (!result) {
    console.log("No data found"); // NO: console.log, no punto nel commento.
    return null;
  }

  return result;
}
```

---

## Quando Suggerire Refactoring

- Funzione > 50 righe.
- Nesting > 3 livelli.
- Codice duplicato in 2+ punti.
- Nomi poco chiari.
- Mancanza di error handling.
