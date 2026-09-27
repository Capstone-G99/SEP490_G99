# Tasks

This folder holds task-level tracking. Each task is a granular piece of work derived from a user story.

## Folder structure

```
tasks/
├── README.md                   ← you are here
├── backlog/                    # All tasks not yet committed to a sprint
├── by-sprint/                  # Tasks grouped by sprint
│   ├── sprint-1/
│   ├── sprint-2/
│   └── sprint-n/
└── archive/                    # Completed / closed tasks (kept for history)
    └── sprint-N/
```

## Format

### Task row (used in every file)

| ID | User Story | Title | Type | Owner | Status | Sprint |
|---|---|---|---|---|---|---|
| T-000 | US-000 | — | — | — | — | — |

| Field | Convention |
|---|---|
| ID | `T-` + zero-padded number (e.g. `T-001`). |
| User Story | Foreign key to `planning/backlog/product-backlog.md` (e.g. `US-001`). |
| Title | Imperative sentence (e.g. "Implement POST /api/v1/auth/login"). |
| Type | Backend / Frontend / DB / DevOps / Docs / Test / Review. |
| Owner | Team member name or handle. |
| Status | Todo / In Progress / Blocked / Review / Done. |
| Sprint | sprint-1, sprint-2, … or `—` if not yet committed. |

### Naming conventions

- One file per sprint in `by-sprint/`: `by-sprint/sprint-<N>.md`.
- One file in `backlog/`: `backlog.md` (everything not committed to a sprint).
- Archived sprint tasks go in `archive/sprint-<N>.md` after sprint closing.