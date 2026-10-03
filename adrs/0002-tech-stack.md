# ADR-0002: Tech Stack

- **Status:** Accepted
- **Date:** 2026-09-26
- **Deciders:** Architecture team (SEP490-G99)
- **Sources:** `README.md` §10-§11, `doc_raw/Report-4_Software Design Specification.md`, `doc_raw/Diagrams.json`, `backend/PianoBeauty.*` project files, `frontend/pianobeauty-web/` config.

## Context

PMIMS must be delivered in 14 weeks by a 5-person team. We need a stack that:

- matches the architecture chosen in ADR-0001 (layered Clean / Onion with REST/JSON over JWT);
- supports a relational data model with append-only transactions and immutable audit;
- keeps deployment simple (one web app, one DB);
- is teachable to undergraduate team members;
- works on Windows + modern browsers (Chrome / Edge);
- minimises the use of template residue from Report-4 (VnPay/SePay webhooks, RS256 JWT, Redis caching, refresh-token cookie) that **does not** apply to PMIMS.

## Decision

### 2.1 Frontend

| Concern | Choice | Rationale |
|---|---|---|
| Build tool | **Vite** | Fast dev server, ESM, simple `npm run dev` / `npm run build`. |
| Framework | **React 18 + TypeScript** | Matches `frontend/pianobeauty-web/` and Report-4 component descriptions. |
| Styling | **Tailwind CSS** | Utility-first; matches Report-4 §I component table. |
| Routing | **React Router** (v6) | SPA navigation, role-protected routes. |
| State / data | **React Query (TanStack Query)** for server state + **Context API / Zustand** for local UI state | Keeps Controllers thin; avoids Redux boilerplate for 14-week scope. |
| HTTP | **Axios** with interceptors (JWT bearer, error normalisation) | Matches Report-4 §I "services (Axios)". |
| Forms | **React Hook Form** + **Zod** | Validation aligned with backend `FluentValidation`. |
| Charts | **Recharts** | Used by FE7 dashboard / reporting. |
| Testing | **Vitest** + **React Testing Library** | Aligns with Vite ecosystem. |

### 2.2 Backend

| Concern | Choice | Version target | Rationale |
|---|---|---|---|
| Runtime | **.NET (LTS)** | **.NET 8.0** | Latest LTS at project start; matches README §10. |
| Web framework | **ASP.NET Core** (controllers + minimal APIs only where useful) | 8.0 | Idiomatic for .NET 8; controllers match Package Diagram. |
| ORM | **Entity Framework Core 8** (Pomelo provider) | 8.x | First-class MySQL support via Pomelo. |
| Validation | **FluentValidation** | 11.x | Declarative, testable, matches `Validators` package. |
| Mapping | **Mapster** or **AutoMapper** | latest | Avoid hand-written boilerplate for DTO ↔ Entity. *(Pick Mapster for speed; AutoMapper is also acceptable.)* |
| Auth | **JWT bearer (HS256)** via `Microsoft.AspNetCore.Authentication.JwtBearer` | 8.x | Simplest path that satisfies FE9 authentication. **Reject RS256** from Report-4 template residue. |
| Password hashing | **BCrypt.Net-Next** | latest | Strong adaptive hashing for Report-3 login flow. |
| Logging | **Serilog** + sinks to file + console (Seq optional in dev) | latest | Structured logging aligned with NFR `audit`. |
| Background jobs | **`IHostedService`** in-process (or `BackgroundService`) | built-in | Sufficient for JOB-01..JOB-04. Avoid Hangfire until load grows. |
| Mail | `MailKit` over SMTP | latest | Standard SMTP; matches Report-3 §5.2 SMTP server. |
| File / image | **Cloudinary .NET SDK** | latest | Matches Report-3 §5.2; see note below. |
| Testing | **xUnit** + **FluentAssertions** + **Moq** | latest | Standard for .NET. |
| Coverage | **coverlet** + reportgenerator | latest | 80 %+ on `Domain` and `Application`. |

### 2.3 Data

| Concern | Choice | Version target | Rationale |
|---|---|---|---|
| RDBMS | **MySQL 8.0** (or 8.4 LTS) | 8.0+ | Matches README §10 and `Diagrams.json` data tier. |
| Provider | **Pomelo.EntityFrameworkCore.MySql** | 8.x | Maintained provider; supports `utf8mb4` for Vietnamese text. |
| Migrations | `dotnet ef migrations` | built-in | Per `Persistence/Migrations/`. |
| Charset / collation | `utf8mb4` / `utf8mb4_unicode_ci` | — | Required for Vietnamese accents. |
| Time zone | Store `DateTime` as UTC; configure EF Core with `DateTimeKind.Utc` | — | Cross-team consistency. |

### 2.4 External integrations

| Service | Use | Decision |
|---|---|---|
| **SMTP mail server** | Reset-password, notifications | Required. Configure via system parameters (`specs/api-contracts.md` §12.1). |
| **Cloudinary** | Instrument image storage (Report-3 §5.2) | **Accepted as documented.** Wrap with backend endpoints; confirm credentials with the project supervisor before going live. |
| **VnPay / SePay webhooks** | — | **Rejected.** Listed in Report-3 §6.2-§6.3 as template residue; PMIMS v1 has no payment gateway. |
| **Redis** | — | **Rejected for v1.** Report-4 §III.2.1 mentions it as template residue; in-process caching is sufficient for ≤ 50 concurrent users. |

### 2.5 Tooling

| Concern | Choice | Rationale |
|---|---|---|
| IDE | Visual Studio 2022 / Rider / VS Code | Team preference; .NET 8 supported on all three. |
| Version control | **Git** + GitFlow-lite (`main`, `develop`, `feature/*`, `release/*`, `hotfix/*`) | 5-person team; protects `main`. |
| Conventional commits | `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:` | Easy changelog. |
| CI | **GitHub Actions** (lint, build, test on PR) | Free, integrated. |
| Container (dev) | **Docker Compose** for MySQL 8 | No need to install MySQL locally. |
| Container (app) | Single Dockerfile per app | Optional for v1. |

## Consequences

### Positive

- **Single-language backend** (.NET 8 + C# 12) reduces context switching inside the team.
- **EF Core + MySQL via Pomelo** handles UTF-8 / Vietnamese text correctly out of the box (with `utf8mb4`).
- **Vite + React 18 + Tailwind** is the same stack the team already began in `frontend/pianobeauty-web/`.
- **No payment, no Redis, no message broker** keeps the deployable surface minimal.
- **JWT (HS256) + BCrypt** is the path of least resistance for the auth flow in Report-3 §1.2.

### Negative / Risks

- **JWT secret management.** HS256 requires the symmetric secret to be stored in the environment. We commit to `dotnet user-secrets` in dev and env vars / secret manager in production. (A future ADR can move to RS256 + JWKS if multi-service auth is needed.)
- **In-process background jobs** (JOB-01..JOB-04) run inside the web process. A long-running job could block startup or be lost on restart. We mitigate by keeping jobs idempotent and short-running.
- **Cloudinary dependency** must be configurable; offline dev mode should not break local builds. Use a feature flag / settings toggle.
- **No caching layer.** All reads hit MySQL. At ≤ 50 concurrent users this is fine; revisit if metrics warrant.
- **React Query** adds a dependency the team must learn. We accept the cost in exchange for sane loading/error states.

### Neutral

- The pomelo provider is the de-facto standard; we still pin a major version.
- We do not adopt OpenTelemetry / distributed tracing in v1. Structured Serilog logs with a correlation ID per request are sufficient.

## Compliance

- Any new external service (e.g. Redis, payment gateway, queue) requires a new ADR.
- Any change of .NET major version, ORM, or frontend framework requires a new ADR.

## Related

- ADR-0001 — Application Architecture Style.
- ADR-0003 — Folder / Solution Structure (where these libraries live).
- `specs/api-contracts.md` §12 External integrations.
- `doc_raw/Report-4_Software Design Specification.md` (architecture table only — explicitly exclude §III template residue).