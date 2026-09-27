# Planning

This folder holds all project planning artefacts: product backlog, sprint plans, retrospectives, and the master timeline.

## Folder structure

```
planning/
├── backlog/              # Canonical product backlog + sprint-specific backlogs
├── retrospectives/        # Per-sprint retrospective notes
├── sprints/               # Per-sprint planning documents
└── timeline/              # Master project timeline
```

## Format rules

- All files use **Markdown**.
- Sprint numbers are 1-based (sprint-1, sprint-2, …).
- Backlog items are written as user stories and reference `specs/features.md` by use-case ID (UC-01 … UC-98).
- Every folder contains a README that explains the format used by files in that folder.

## Sources

Artefacts here are derived from:
- `specs/features.md` — features and use cases.
- `specs/product-vision.md` — scope, success criteria, NFRs.
- `doc_raw/Report-2_Project Management Plan.md` — schedule, iterations, capacity.
- `README.md` §3 (Project Goals) and §5 (Features).