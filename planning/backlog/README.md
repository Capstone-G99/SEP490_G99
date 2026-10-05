# Product & Sprint Backlogs

## Structure

```
backlog/
├── README.md              ← you are here
├── product-backlog.md     # Canonical list of all user stories (FEATURED)
├── sprint-backlogs/       # Sprint-specific, signed-up backlogs
│   ├── sprint-1-backlog.md
│   ├── sprint-2-backlog.md
│   └── sprint-n-backlog.md
```

## Format

### Product Backlog (`product-backlog.md`)

Canonical, ordered list of all user stories for the project. Each entry:

```markdown
| ID | Feature | User Story | Priority | Status | Notes |
|----|---------|------------|----------|--------|-------|
```

- **ID** — format `US-<三位数>` (e.g. `US-001`).
- **Feature** — FE1 … FE9 from `specs/features.md`.
- **User Story** — "As a `<role>`, I want `<goal>` so that `<benefit>`."
- **Priority** — Must have / Should have / Could have / Won't have (MoSCoW).
- **Status** — Not started / In progress / Done / Removed.
- **Notes** — Links to UC IDs, acceptance criteria, or blockers.

### Sprint Backlog (`sprint-backlogs/sprint-N-backlog.md`)

```markdown
| ID | User Story | Story Points | Sprint | Owner | Status |
|----|------------|:------------:|--------|-------|--------|
```

- **Story Points** — Fibonacci (1, 2, 3, 5, 8, 13).
- **Sprint** — sprint-1, sprint-2, …
- **Owner** — Team member name or handle.
- **Status** — Todo / In progress / Done / Blocked.