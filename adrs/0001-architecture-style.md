# ADR-0001: Application Architecture Style

- **Status:** Accepted
- **Date:** 2026-09-26
- **Deciders:** Architecture team (SEP490-G99)
- **Sources:** `README.md` §10-§12, `doc_raw/Report-4_Software Design Specification.md`, `doc_raw/Diagrams.json` (Software Architecture / Package Diagram pages).

## Context

PMIMS is an internal web application built for PianoBeauty to replace spreadsheet-based tracking of musical instruments, used pianos, spare parts, repairs, and inventory. The system must:

- expose a single web UI to five specialised staff roles (Admin, Business Owner, Warehouse Manager, Warehouse Staff, Repair Technician) under NFR targets ≤ 2 s page load and up to 50 concurrent users;
- host a central business workflow that enforces **non-trivial rules** — append-only inventory transactions, immutable quality checks, lifecycle progression, FIFO recommendations, abnormal-consumption detection;
- integrate with SMTP for notifications and Cloudinary for instrument images;
- run scheduled background jobs (account unlock, audit cleanup, inventory notifications, aging checks).

The codebase already defines four backend projects under `backend/`:

- `PianoBeauty.API` — Controllers / Middleware
- `PianoBeauty.Application` — Services / DTOs / Interfaces / Validators
- `PianoBeauty.Domain` — Entities / Enums / Exceptions
- `PianoBeauty.Infrastructure` — Repositories / Persistence / Identity

The intended dependency direction (per `README.md` §12) is Frontend → API → Application → Domain ← Infrastructure. We need to decide which architectural style best supports the project's size (≈ 14 weeks, 5 members), complexity (≈ 98 use cases across 9 features), and team capacity.

## Decision

Adopt a **layered N-tier architecture** built on **Clean Architecture (Onion / Hexagonal-lite) principles** with the existing four-project backend layout, plus a small React/Vite frontend client.

### High-level shape

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (React + Vite + Tailwind)                          │
│  - Pages, Components, Layouts, Hooks, Services (Axios)       │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / JSON (JWT)
┌──────────────────────────▼──────────────────────────────────┐
│  PianoBeauty.API  (Presentation / Hosting layer)             │
│  - Controllers, Middleware (Auth, Error, Logging, CORS)      │
└──────────────────────────┬──────────────────────────────────┘
                           │ depends on
┌──────────────────────────▼──────────────────────────────────┐
│  PianoBeauty.Application  (Use cases / Orchestration)        │
│  - Services, DTOs, Interfaces, Validators                   │
└──────────────────────────┬──────────────────────────────────┘
                           │ depends on
┌──────────────────────────▼──────────────────────────────────┐
│  PianoBeauty.Domain  (Enterprise business rules)             │
│  - Entities, Enums, Exceptions, Domain Services              │
└──────────────────────────▲──────────────────────────────────┘
                           │ implements interfaces
┌──────────────────────────┴──────────────────────────────────┐
│  PianoBeauty.Infrastructure  (I/O & external world)          │
│  - EF Core Repositories, DbContext, Migrations,              │
│    Identity (JWT, password hashing), Email (SMTP),          │
│    Cloudinary client, Background jobs                        │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
                     MySQL (RDBMS)
```

### Architectural drivers

| Driver | Choice |
|---|---|
| Application shape | Three-tier (Web client ↔ App server ↔ DB) |
| Backend style | Layered + Clean / Onion — Domain at the centre |
| Communication | REST over HTTPS / JSON |
| Frontend type | SPA (single-page React/Vite) |
| Auth | JWT bearer tokens, stateless session |
| Dependency rule | Outer layers depend on inner layers; `Domain` has **zero** project references |
| Mapping | DTOs at the application boundary; no EF entities leaked past `Application` |

### Why this is *not* something else

| Alternative | Reason rejected |
|---|---|
| **Modular Monolith with feature slices** (e.g. one project per bounded context) | The team has 5 members, 14 weeks, and 9 features — module boundaries would force premature distribution decisions and overload the dependency graph for a project that deploys as one unit. |
| **Microservices (per feature)** | Over-engineering for a single-warehouse, 50-concurrent-user workload. Adds DevOps cost (multiple deploys, service discovery, distributed tracing) that the team cannot absorb in 14 weeks. |
| **Hexagonal with strict ports & adapters everywhere** | The hexagonal intent is preserved (interfaces in `Application`, implementations in `Infrastructure`), but we do not formalise full adapter classes for every external dependency. The abstraction cost outweighs the benefit at this scope. |
| **Vertical-slice / Feature folders only** | The use cases are CRUD-heavy with strong cross-feature shared concepts (audit, transactions, permissions). Layered seams make these cross-cutting concerns cleaner. |
| **Server-rendered MVC / Razor** | The requirement targets an internal SPA UI with reactive tables and dashboards. Server rendering would add friction for FE7 (Dashboard & Reporting) and FE5 (real-time notifications). |

## Consequences

### Positive

- **Predictable seams.** The team already follows the four-folder layout; we are codifying it, not inventing it.
- **Testability.** `Application` services and `Domain` entities can be unit-tested without EF Core or HTTP. Validators (FluentValidation) keep input checks out of controllers.
- **EF Core + MySQL fit the relational model** implied by `domains.md` (append-only inventory transactions, 1:1 staff profile, immutable quality checks).
- **Frontend stays simple.** A single React app calls a single `/api/v1` base URL.
- **Background jobs fit naturally** in `Infrastructure` (e.g. `IHostedService` implementations of JOB-01 .. JOB-04).

### Negative

- **Risk of "anemic domain".** Services in `Application` must not become a thin pass-through that pushes logic into `Controllers`. We commit to keeping **business rules in `Domain` entities** (e.g. lifecycle progression, append-only enforcement, FIFO recommendation logic).
- **DTO ↔ Entity mapping overhead.** We accept this as the price of keeping `Domain` independent from EF Core and JSON serialisation.
- **Layer-leak temptation.** Junior developers may put `DbContext` calls in controllers. Code review must enforce the dependency rule.
- **Single deploy unit.** We cannot scale individual features horizontally; if load grows beyond 50 concurrent users we will re-evaluate (likely caching before splitting).

### Neutral

- The dependency direction matches the existing Package Diagram in `Diagrams.json`. No structural change is required to the repository.

## Compliance

This ADR is binding for the backend. Any deviation (e.g. introducing a second backend service, returning EF entities from a controller) requires a new ADR.

## Related

- ADR-0002 — Tech Stack (libraries, runtime versions).
- ADR-0003 — Folder / solution structure (where exactly the layers live in the repo).
- `specs/domains.md` — bounded contexts that map onto these layers.
- `specs/api-contracts.md` — REST surface between Frontend and `PianoBeauty.API`.