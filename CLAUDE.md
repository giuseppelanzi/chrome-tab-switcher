# AGENTS.md

Guidelines for agents (Codex CLI, Claude Code, etc.) working on this repository.

## How agents should operate

- Use `apply_patch`; avoid `git commit`/branches unless explicitly requested.
- Search: prefer `rg` to find files/text; read files in blocks of ≤ 250 lines.
- Planning: use `update_plan` for multi-step tasks; keep a single `in_progress` phase.
- Scope: minimal, focused changes; respect the existing style; do not rename files without reason.
- Safety: no network/installers/destructive commands without approval; do not open GUIs.
- Communication: concise messages before commands, in Italian; brief progress updates.
- Communication: always propose changes in diff format.
- Validation: when possible, use the repo's scripts/commands to verify build/tests, without introducing external tools.

### Agent-specific notes

- Codex CLI: follow the rules on `apply_patch`, `rg`, `update_plan` and the preamble before commands.
- Claude Code: treat this document as the canonical source; same constraints on changes, search and communication.

## Code formatting

- Inside a method, never add blank lines; use a `//` line to separate parts of the code.
- Comments must always end with a period.
- Prefer `"` over `'` for strings.
- Use 2-space indentation, not tabs.

---

## Sub-Agent Orchestrator

This project uses a system of specialized agents with a hierarchical architecture.

### Architecture

```
                    ┌─────────────────┐
                    │  ORCHESTRATOR   │
                    │  (Coordinates)  │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        ▼                    ▼                    ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│    BACKEND    │   │   FRONTEND    │   │    STORAGE    │
│ (Background + │   │  (UI + UX)    │   │  (storage.js) │
│   Manifest)   │   │   (Popup)     │   │               │
└───────────────┘   └───────────────┘   └───────────────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────┴────────┐
                    │                 │
                    ▼                 ▼
           ┌───────────────┐ ┌───────────────┐
           │    TESTER     │ │   REVIEWER    │
           │   (Testing)   │ │ (Code Review) │
           └───────────────┘ └───────────────┘
```

### Workflow

See details and examples in [orchestrator.md](.claude/agents/orchestrator.md).

---

## Available Agents

Detailed instructions for each agent in `.claude/agents/`:

| Agent | File | Responsibility |
|-------|------|----------------|
| Orchestrator | [orchestrator.md](.claude/agents/orchestrator.md) | Coordinates all agents |
| Backend | [backend.md](.claude/agents/backend.md) | `background.js`, `logger.js`, `manifest.json` |
| Frontend | [frontend.md](.claude/agents/frontend.md) | `popup.html`, `popup.js`, `popup.css` |
| Storage | [storage.md](.claude/agents/storage.md) | `storage.js` |
| Tester | [tester.md](.claude/agents/tester.md) | Manual tests and checklists |
| Reviewer | [reviewer.md](.claude/agents/reviewer.md) | Code review and style |

---

## Project Structure

```
chrome-tab-switcher/
├── manifest.json      # Extension configuration.
├── background.js      # Service worker.
├── logger.js          # Opt-in debug log.
├── storage.js         # Data persistence.
├── popup.html         # Popup UI.
├── popup.js           # Popup logic.
├── popup.css          # Popup styles.
├── icons/             # Extension icons.
├── .claude/agents/            # Specialized agent instructions.
└── AGENTS.md          # This file.
```

---

## Final Verification

See the full checklist in [tester.md](.claude/agents/tester.md).
