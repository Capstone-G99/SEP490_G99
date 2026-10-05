# ADR-0003: Folder / Solution Structure

- **Status:** Accepted
- **Date:** 2026-09-26
- **Deciders:** Architecture team (SEP490-G99)
- **Sources:** `README.md` §12 (Package Structure), `doc_raw/Diagrams.json` (Package Diagram), existing repository layout under `backend/PianoBeauty.*` and `frontend/pianobeauty-web/`.

## Context

The codebase already contains the four backend projects and a frontend workspace that match the layered Clean / Onion style from ADR-0001. We need to:

1. Confirm the **physical** mapping from packages → folders → projects (the Package Diagram describes logical packages; this ADR describes where each lives in git).
2. Define the **frontend folder layout** so the React app mirrors the same logical separation.
3. Set the rules for **what belongs where** so the team does not put DbContext calls in controllers or EF entities in DTOs.
4. Define the **repository root** layout for cross-cutting artefacts (`docs/`, `specs/`, `adrs/`, `doc_raw/`, CI, etc.).

## Decision

### 3.1 Repository root

```
SEP490_G99/
├── backend/                # .NET 8 solution
├── frontend/               # React + Vite + Tailwind
├── docs/                   # Long-form project documentation
│   └── SPEC/               # Canonical deep-dive specs (e.g. database.md)
├── specs/                  # Concise cross-cutting specs (product-vision, domains, features, user-roles, api-contracts)
├── adrs/                   # Architecture Decision Records (this folder)
├── doc_raw/                # Source documents (DOCX + extracted MD + extract scripts)
├── planning/               # Sprint plans, iteration plans, retrospective notes
├── tasks/                  # Task boards / Kanban exports
├── .github/                # CI workflows, PR / issue templates
├── README.md               # Top-level project entry point
└── LICENSE                 # (Optional, defined in README §23)
```

Rules:

- `doc_raw/` holds **source artefacts only**. Generated `.md` files there are produced by `doc_raw/docx_to_md.ps1` and may be regenerated; they are not the canonical edited versions.
- `specs/` holds the **canonical product/spec documents** referenced by the README and by code.
- `adrs/` is **append-only**. New decisions get new files; old decisions are `Superseded by ADR-NNNN`.
- `docs/SPEC/database.md` is the canonical database design doc (deep table-level detail). The `specs/domains.md` mirrors its entity list at a higher level.

### 3.2 Backend solution

```
backend/
├── PianoBeauty.sln
├── docker-compose.yml       # MySQL 8 for local dev
├── .editorconfig
├── Directory.Build.props   # Common MSBuild properties
├── Directory.Packages.props # Centralised NuGet versions
│
├── PianoBeauty.Domain/                  # ENTERPRISE BUSINESS RULES
│   ├── PianoBeauty.Domain.csproj
│   ├── Entities/                        # Plain C# classes (POCOs)
│   │   ├── Brand.cs
│   │   ├── Instrument.cs
│   │   ├── InstrumentType.cs
│   │   ├── Warehouse.cs
│   │   ├── WarehouseLocation.cs
│   │   ├── Supplier.cs
│   │   ├── SparePart.cs
│   │   ├── InventoryTransaction.cs
│   │   ├── RepairOrder.cs
│   │   ├── RepairPart.cs
│   │   ├── QualityCheck.cs
│   │   ├── Stocktake.cs
│   │   ├── StocktakeDetail.cs
│   │   ├── User.cs
│   │   ├── WarehouseManager.cs
│   │   ├── WarehouseStaff.cs
│   │   └── RepairTechnician.cs
│   ├── Enums/                           # InstrumentStatus, LifecycleStatus, RepairStatus, ...
│   ├── Exceptions/                      # DomainException + specific subtypes
│   ├── ValueObjects/                    # Money, LocationCode, AuditStamp, ...
│   └── DomainServices/                  # Pure rules: FifoRecommender, AgingCalculator, ...
│
├── PianoBeauty.Application/             # USE CASES / ORCHESTRATION
│   ├── PianoBeauty.Application.csproj
│   ├── Common/
│   │   ├── Interfaces/                  # IUnitOfWork, ICurrentUser, IDateTime, IEmailSender, IFileStorage
│   │   ├── Behaviors/                   # Mediator-style pipelines (validation, logging) - optional
│   │   ├── Mappings/                    # Mapster config / profile classes
│   │   └── Models/                      # PagedResult<T>, Result<T>
│   ├── Features/                        # One folder per feature (FE1..FE9)
│   │   ├── Instruments/                 # UC-01..09 + supporting queries
│   │   │   ├── Commands/
│   │   │   ├── Queries/
│   │   │   ├── DTOs/
│   │   │   └── Validators/
│   │   ├── Inventory/                   # FE2: FE2.1, FE2.2, FE2.3
│   │   ├── Repairs/                     # FE3: FE3.1..FE3.6
│   │   ├── SpareParts/                  # FE4
│   │   ├── Purchasing/                  # FE5
│   │   ├── Receiving/                   # FE6: FE6.1..FE6.5
│   │   ├── Reporting/                   # FE7
│   │   ├── Identity/                    # FE8
│   │   └── System/                      # FE9
│   ├── Jobs/                            # Background job definitions (consumed by Infrastructure)
│   │   ├── UnlockExpiredLockedAccountsJob.cs
│   │   ├── CleanUpOldAuditLogEntriesJob.cs
│   │   ├── SendInventoryNotificationsJob.cs
│   │   └── CheckAgingInventoryJob.cs
│   └── DependencyInjection.cs           # AddApplication(IServiceCollection)
│
├── PianoBeauty.Infrastructure/          # I/O, EXTERNAL WORLD
│   ├── PianoBeauty.Infrastructure.csproj
│   ├── Persistence/
│   │   ├── PianoBeautyDbContext.cs
│   │   ├── Configurations/              # IEntityTypeConfiguration<T> per entity
│   │   ├── Migrations/                  # EF Core migrations
│   │   ├── Repositories/                # Repository<T> + specialised
│   │   ├── Interceptors/                # AuditSaveChangesInterceptor
│   │   └── Seeds/                       # Optional initial data
│   ├── Identity/
│   │   ├── JwtTokenService.cs
│   │   ├── PasswordHasher.cs            # BCrypt wrapper
│   │   ├── CurrentUser.cs               # Reads from IHttpContextAccessor
│   │   └── AuthSeeder.cs                # Admin / roles initial seed
│   ├── Email/
│   │   ├── SmtpEmailSender.cs
│   │   └── Templates/
│   ├── Storage/
│   │   └── CloudinaryFileStorage.cs
│   ├── BackgroundJobs/
│   │   ├── JobScheduler.cs              # Maps JOB-01..04 to BackgroundService
│   │   └── AuditCleanupOptions.cs
│   └── DependencyInjection.cs           # AddInfrastructure(IServiceCollection, IConfiguration)
│
└── PianoBeauty.API/                     # PRESENTATION / HOSTING
    ├── PianoBeauty.API.csproj
    ├── Program.cs                       # Composition root: builder.Services + middlewares
    ├── appsettings.json
    ├── appsettings.Development.json
    ├── Properties/launchSettings.json
    ├── Controllers/
    │   ├── AuthController.cs
    │   ├── InstrumentsController.cs
    │   ├── InventoryController.cs
    │   ├── RepairOrdersController.cs
    │   ├── SparePartsController.cs
    │   ├── PurchaseController.cs
    │   ├── ReceivingController.cs
    │   ├── StocktakesController.cs
    │   ├── ReportsController.cs
    │   ├── UsersController.cs
    │   ├── RolesController.cs
    │   ├── AuditLogController.cs
    │   ├── MeController.cs
    │   ├── SystemController.cs
    │   └── JobsController.cs
    ├── Middleware/
    │   ├── ExceptionHandlingMiddleware.cs
    │   ├── RequestLoggingMiddleware.cs
    │   ├── CorrelationIdMiddleware.cs
    │   └── JwtAuthNMiddleware.cs        # (delegates to UseAuthentication)
    ├── Filters/
    │   ├── ValidationFilter.cs
    │   └── PermissionFilter.cs          # Custom IAuthorizationFilter for fine-grained checks
    ├── Auth/
    │   └── PermissionPolicies.cs        # "RequireRole", "RequireApprovalLimit", etc.
    ├── Extensions/
    │   └── ServiceCollectionExtensions.cs
    └── README.md                        # How to run the API
```

### 3.3 Frontend workspace

```
frontend/
├── package.json
├── pnpm-lock.yaml or package-lock.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.cjs
├── .eslintrc.cjs
├── .prettierrc
├── index.html
│
└── pianobeauty-web/
    ├── public/                          # Static assets
    └── src/
        ├── main.tsx                     # React entry, React Router root
        ├── App.tsx                      # Layout / providers
        ├── routes/                      # Route configuration (role-protected)
        │   ├── index.tsx
        │   ├── auth.routes.tsx
        │   ├── admin.routes.tsx
        │   ├── warehouse.routes.tsx
        │   ├── technician.routes.tsx
        │   └── business.routes.tsx
        ├── pages/                       # Screen-level components (per UC / screen)
        │   ├── auth/
        │   ├── instruments/             # FE1
        │   ├── inventory/               # FE2
        │   ├── repairs/                 # FE3
        │   ├── spare-parts/             # FE4
        │   ├── purchasing/              # FE5
        │   ├── receiving/               # FE6
        │   ├── reports/                 # FE7
        │   ├── identity/                # FE8
        │   └── system/                  # FE9
        ├── components/                  # Reusable UI (Button, Modal, Table, Card, FormField...)
        ├── layouts/                     # Header / Sidebar / Footer per role
        ├── hooks/                       # Custom hooks (useAuth, useDebounce, usePermission)
        ├── services/                    # Axios instance, per-resource clients
        │   ├── http.ts                  # baseURL, interceptors, error normalisation
        │   ├── auth.service.ts
        │   ├── instruments.service.ts
        │   └── ...
        ├── stores/                      # Global state (auth, ui, notifications)
        ├── types/                       # TS types mirroring backend DTOs
        ├── utils/                       # formatCurrency, formatDate, validators
        ├── constants/                   # Roles, statuses, enums
        ├── locales/                     # i18n (vi-VN primary, en-US secondary)
        └── styles/
```

> The existing `frontend/app/` and `frontend/.agents/` folders are **kept** as separate areas (the former holds prototype pages from the welcome screen; the latter hosts agent skills). Production UI lives under `frontend/pianobeauty-web/src/` so the team has a stable root for the React app.

### 3.4 Dependency rule (enforced by both project references and code review)

```
PianoBeauty.API            →  PianoBeauty.Application,  PianoBeauty.Infrastructure
PianoBeauty.Infrastructure →  PianoBeauty.Application,  PianoBeauty.Domain
PianoBeauty.Application    →  PianoBeauty.Domain
PianoBeauty.Domain         →  (no project references)
```

Equivalently:

```
Domain  ◀──  Application  ◀──  Infrastructure  ◀──  API
                            ▲
                            └────  Application (services reference Infrastructure interfaces via DI)
```

Concrete do/don't list:

| Allowed | Forbidden |
|---|---|
| Controller calls `IInventoryService` (from `Application`) | Controller calling `DbContext` directly |
| `IInventoryService` implemented in `Application` calling repository interface from `Application.Common.Interfaces` | Implementation in `Application` referencing `PianoBeautyDbContext` |
| EF Core entity configuration classes in `Infrastructure/Persistence/Configurations` | EF attributes (`[Table]`, `[Column]`) on `Domain` entities |
| DTOs in `Application/Features/<X>/DTOs` returning to API | Returning EF entities from controller actions |
| Domain rule (e.g. lifecycle progression) in `Domain.Entities.Instrument` | Pushing lifecycle logic into a controller or service |
| `IEmailSender`, `IFileStorage` interfaces in `Application.Common.Interfaces` | `SmtpEmailSender` or `CloudinaryFileStorage` referenced from `Application` |

### 3.5 Naming conventions

| Concern | Convention | Example |
|---|---|---|
| Solution / projects | PascalCase, "PianoBeauty." prefix | `PianoBeauty.Application` |
| Namespace | Matches folder structure under `PianoBeauty.<Layer>.<Feature>...` | `PianoBeauty.Application.Features.Inventory.Commands` |
| Entities | Singular, no prefix | `Instrument`, `RepairOrder` |
| Tables (DB) | Snake_case, plural | `instruments`, `repair_orders` |
| Columns (DB) | Snake_case | `serial_number`, `current_valuation` |
| Primary keys | `<EntityName>Id` | `InstrumentId` |
| Foreign keys | `<RelatedEntityName>Id` | `WarehouseId`, `SupplierId` |
| Controllers | `<Resource>sController` (plurals) | `InstrumentsController` |
| Service interfaces | `I<Thing>Service` | `IInventoryService` |
| Service implementations | `<Thing>Service` | `InventoryService` |
| DTOs | `<UseCase><Kind>Dto` or `<Resource>Dto` | `CreateInstrumentDto`, `InstrumentDetailDto` |
| Validators | `<Dto>Validator` | `CreateInstrumentDtoValidator` |
| Tests | `<Subject>Tests` | `InstrumentLifecycleTests` |
| React components | PascalCase, one component per file | `InstrumentList.tsx` |
| React hooks | `use<Thing>` | `useAuth` |
| Services (FE) | `<thing>.service.ts` | `instruments.service.ts` |

### 3.6 Test layout (mirrors source tree)

```
backend/
└── tests/
    ├── PianoBeauty.Domain.UnitTests/
    ├── PianoBeauty.Application.UnitTests/
    ├── PianoBeauty.Infrastructure.IntegrationTests/   # uses Testcontainers MySQL
    └── PianoBeauty.API.IntegrationTests/              # WebApplicationFactory

frontend/
└── pianobeauty-web/
    └── src/__tests__/
        ├── pages/
        ├── components/
        └── hooks/
```

## Consequences

### Positive

- The mapping matches the existing repo (`backend/PianoBeauty.*` projects, `frontend/pianobeauty-web/`) and the Package Diagram; **no files need to move**.
- One folder per feature in `Application/Features/` keeps UC groups (`FE1..FE9`) discoverable and lets feature owners work in parallel without conflicts.
- Centralised NuGet versions in `Directory.Packages.props` prevent version drift.
- The `Domain` project has zero project references, which is mechanically enforced.

### Negative / Risks

- **Discipline required.** Code review must catch violations (controllers importing DbContext, entities leaking as DTOs, etc.).
- **Feature folders** in `Application` may tempt developers to duplicate shared services. Shared logic stays in `Application/Common` or `Domain/DomainServices`.
- **Tests are not yet in the tree.** Adding them later requires an ADR update only if the layout diverges from §3.6.
- **The `frontend/app/` prototype folder** is a code-smell magnet — keep it isolated and document its purpose in the frontend README.

### Neutral

- We do not adopt a single multi-project .slnx file format in this ADR; the existing `.sln` is fine.
- We do not introduce a shared `BuildingBlocks` project. If patterns repeat across features we will revisit.

## Compliance

- New backend projects, new folders under `Application/Features`, or any cross-cutting helper that lives outside `Domain` requires a new ADR.
- Re-organising `frontend/pianobeauty-web/src/` requires updating this ADR before merging.

## Related

- ADR-0001 — Application Architecture Style.
- ADR-0002 — Tech Stack.
- `specs/domains.md` — which entities live in which subfolder of `PianoBeauty.Domain/Entities/`.
- `specs/features.md` — which UC groups map to `Application/Features/<X>/`.