# Architecture Decision Records (ADRs)

This folder holds the project's **Architecture Decision Records** — short, immutable documents that capture **why** a technical decision was made, what alternatives were considered, and what consequences followed.

## Format

Each ADR follows the [Michael Nygard template](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions):

1. **Status** — `Proposed` | `Accepted` | `Superseded by ADR-NNNN` | `Deprecated`.
2. **Date** and **Deciders**.
3. **Context** — the forces at play (requirements, constraints, prior decisions).
4. **Decision** — the choice we made.
5. **Consequences** — positive, negative, neutral.
6. **Compliance** — what the decision forbids / requires.
7. **Related** — cross-links to other ADRs and specs.

## Index

| # | Title | Status | Date |
|---|---|---|---|
| [0001](./0001-architecture-style.md) | Application Architecture Style | Accepted | 2026-09-26 |
| [0002](./0002-tech-stack.md) | Tech Stack | Accepted | 2026-09-26 |
| [0003](./0003-folder-structure.md) | Folder / Solution Structure | Accepted | 2026-09-26 |

## How to add a new ADR

1. Copy the next available number: `NNNN-short-kebab-title.md`.
2. Fill in the seven sections above. Keep it short — one decision per ADR.
3. Link it from this index and from any ADR it supersedes.
4. Open a PR. Approval requires **at least one other team member** (two-person review).
5. Once merged, ADRs are **append-only**. If a decision changes, write a new ADR that explicitly supersedes the old one and update the index.

## Conventions

- Numbering is monotonically increasing and never re-used.
- An ADR is **never deleted**. If a decision is rolled back, mark it `Superseded by ADR-NNNN` and link to the replacement.
- Use present tense in the **Decision** section ("We adopt…") and past tense in **Consequences** ("This commit us to…").
- Cite canonical sources (`README.md`, `specs/*.md`, `doc_raw/*.md`, project files) instead of copying them.
- Reject template residue from Report-4 (VnPay/SePay webhooks, RS256 JWT, Redis caching, etc.) — see ADR-0002.

## Sources of decisions

ADRs must be consistent with:

- `README.md` — project overview, scope, NFRs.
- `specs/product-vision.md` — vision, business problems, success criteria.
- `specs/domains.md` — bounded contexts and entity model.
- `specs/features.md` — use cases and feature numbering.
- `specs/user-roles.md` — roles and permissions.
- `specs/api-contracts.md` — REST surface.

If an ADR contradicts a canonical spec, the spec is updated **and** the change is cross-linked from the ADR.