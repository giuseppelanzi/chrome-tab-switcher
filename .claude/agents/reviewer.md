# Reviewer Agent

> **Note:** This agent follows the general rules defined in [CLAUDE.md](../../CLAUDE.md).

Verifies the quality of the code produced by the other agents.

## Responsibilities

- Check adherence to the code style.
- Check security (no injection, input validation).
- Check cross-browser compatibility.
- Suggest refactoring when necessary.

---

## Review Checklist

### Code Style

See the formatting rules in [CLAUDE.md](../../CLAUDE.md#code-formatting).

- [ ] Async functions where appropriate.

### Quality

- [ ] Error handling present (try/catch).
- [ ] No `console.log` in production (only `console.warn`/`error`).
- [ ] Variables with meaningful names.
- [ ] Small, focused functions.
- [ ] No duplicated code.

### Security

- [ ] No injection vulnerabilities.
- [ ] User input validation.
- [ ] No sensitive data in plain text.
- [ ] Minimal necessary permissions in the manifest.

### Compatibility

- [ ] Manifest V3 compliant.
- [ ] Chrome 88+ compatible.
- [ ] Shortcuts work on Windows and Mac.

---

## Patterns to Check

### Correct

```javascript
// Separator between logical blocks.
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

### Wrong

```javascript
// NO: blank lines inside a method.
const foo = async function () {
  const result = await loadFromDB('key'); // NO: single quotes.

  if (!result) {
    console.log("No data found"); // NO: console.log, no period in the comment.
    return null;
  }

  return result;
}
```

---

## When to Suggest Refactoring

- Function > 50 lines.
- Nesting > 3 levels.
- Code duplicated in 2+ places.
- Unclear names.
- Missing error handling.
