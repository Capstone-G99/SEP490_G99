# PianoBeauty Project Structure Specification

## 1. Purpose

This specification defines the required repository structure, technology stack, architectural style, project boundaries, and development rules for the PianoBeauty Inventory Management System.

The AI/developer MUST follow this specification when creating or modifying the repository structure.

The system MUST be implemented as a **Monolithic Web Application** with:

* Frontend: React
* Backend: ASP.NET Core Web API (.NET)
* Database: MySQL
* ORM: Entity Framework Core
* API Style: RESTful API

---

# 2. Architecture

PianoBeauty MUST use a **Layered Monolithic Architecture**.

The system consists of:

```text
React Frontend
       |
       | HTTP/REST API
       v
ASP.NET Core Monolith
       |
       +-- Presentation Layer
       +-- Application Layer
       +-- Domain Layer
       +-- Infrastructure Layer
       |
       v
    MySQL
```

The backend MUST remain a single deployable application.

The system MUST NOT be divided into Microservices.

---

# 3. Repository Structure

The repository MUST follow this structure:

```text
PianoBeauty/
│
├── backend/
│   │
│   ├── PianoBeauty.sln
│   │
│   ├── PianoBeauty.API/
│   │   ├── Controllers/
│   │   ├── Middleware/
│   │   ├── Extensions/
│   │   ├── Program.cs
│   │   ├── appsettings.json
│   │   └── appsettings.Development.json
│   │
│   ├── PianoBeauty.Application/
│   │   ├── Interfaces/
│   │   ├── Services/
│   │   ├── DTOs/
│   │   ├── Validators/
│   │   └── Common/
│   │
│   ├── PianoBeauty.Domain/
│   │   ├── Entities/
│   │   ├── Enums/
│   │   ├── ValueObjects/
│   │   ├── Exceptions/
│   │   └── Interfaces/
│   │
│   └── PianoBeauty.Infrastructure/
│       ├── Persistence/
│       │   ├── Configurations/
│       │   └── Migrations/
│       ├── Repositories/
│       ├── Services/
│       ├── Identity/
│       └── ExternalServices/
│
├── frontend/
│   │
│   └── pianobeauty-web/
│       ├── public/
│       ├── src/
│       │   ├── assets/
│       │   ├── components/
│       │   ├── layouts/
│       │   ├── pages/
│       │   │   ├── auth/
│       │   │   ├── dashboard/
│       │   │   ├── inventory/
│       │   │   ├── instruments/
│       │   │   ├── purchase-orders/
│       │   │   ├── repairs/
│       │   │   ├── inspections/
│       │   │   ├── suppliers/
│       │   │   ├── users/
│       │   │   └── reports/
│       │   │
│       │   ├── services/
│       │   ├── hooks/
│       │   ├── contexts/
│       │   ├── routes/
│       │   ├── utils/
│       │   └── App.jsx
│       │
│       ├── package.json
│       └── vite.config.js
│
├── database/
│   ├── scripts/
│   └── seed/
│
├── docs/
│   ├── BRD/
│   ├── SRS/
│   ├── ERD/
│   ├── UseCase/
│   ├── Architecture/
│   │   └── architecture.md
│   │
│   └── SPEC/
│       ├── README.md
│       ├── project-structure.md
│       ├── architecture.md
│       ├── database.md
│       ├── backend.md
│       ├── frontend.md
│       ├── authentication.md
│       ├── business-rules.md
│       ├── api.md
│       └── features/
│
└── README.md
```

---

# 4. Backend Architecture Rules

## 4.1 API Project

`PianoBeauty.API` is the entry point of the backend.

Responsibilities:

* HTTP request handling
* Controllers
* Authentication middleware
* Authorization middleware
* Global exception handling
* Dependency Injection configuration
* API configuration
* Swagger/OpenAPI configuration

The API project MUST NOT contain core business logic.

Controllers MUST delegate business operations to the Application layer.

Example:

```text
HTTP Request
     ↓
Controller
     ↓
Application Service
     ↓
Domain
     ↓
Infrastructure
     ↓
MySQL
```

---

# 5. Application Layer

`PianoBeauty.Application` contains application use cases and orchestration logic.

Responsibilities:

* Application services
* Use-case logic
* DTOs
* Validation
* Application interfaces
* Business operation orchestration

Example services:

```text
AuthService
UserService
InstrumentService
InventoryService
PurchaseOrderService
RepairService
InspectionService
SupplierService
ReportService
```

The Application layer MUST NOT directly depend on the API project.

---

# 6. Domain Layer

`PianoBeauty.Domain` contains core business concepts and business rules.

Responsibilities:

* Entities
* Enums
* Value Objects
* Domain exceptions
* Domain interfaces

Example entities:

```text
User
Role
Instrument
InstrumentCategory
Supplier
InventoryItem
InventoryTransaction
PurchaseOrder
PurchaseOrderItem
RepairOrder
Inspection
Warehouse
```

The Domain layer MUST NOT depend on:

* React
* ASP.NET Controllers
* MySQL
* Entity Framework Core
* Infrastructure implementations

Domain logic MUST remain independent from external technologies whenever possible.

---

# 7. Infrastructure Layer

`PianoBeauty.Infrastructure` contains implementation details for external technologies.

Responsibilities:

* Entity Framework Core
* MySQL connection
* DbContext
* Database configurations
* Migrations
* Repository implementations
* Authentication implementation
* Email services
* File storage
* External services

The Infrastructure layer MUST implement interfaces defined by the Domain/Application layers where applicable.

---

# 8. Database

The primary database MUST be:

```text
MySQL
```

Entity Framework Core MUST be used as the ORM.

The DbContext MUST be located under:

```text
backend/PianoBeauty.Infrastructure/Persistence/
```

Database migrations MUST be located under:

```text
backend/PianoBeauty.Infrastructure/Persistence/Migrations/
```

Database scripts that are not EF migrations MUST be stored under:

```text
database/scripts/
```

Seed data MUST be stored under:

```text
database/seed/
```

---

# 9. Frontend Architecture

The frontend MUST use:

```text
React
```

The recommended build tool is:

```text
Vite
```

Frontend source code MUST be located under:

```text
frontend/pianobeauty-web/src/
```

Frontend pages SHOULD be organized by business feature.

Required initial feature folders:

```text
auth/
dashboard/
inventory/
instruments/
purchase-orders/
repairs/
inspections/
suppliers/
users/
reports/
```

---

# 10. Frontend Responsibilities

## components/

Reusable UI components.

Examples:

```text
Button
Modal
Table
Form
Pagination
Loading
ConfirmDialog
```

## pages/

Feature-specific pages.

Example:

```text
pages/inventory/
pages/purchase-orders/
pages/repairs/
```

## services/

Communication with the backend API.

Example:

```text
apiClient
authApi
inventoryApi
instrumentApi
purchaseOrderApi
repairApi
```

Frontend components MUST NOT directly contain raw HTTP request implementations.

API communication SHOULD go through the `services/` layer.

## hooks/

Reusable React hooks.

## contexts/

Global React state/context.

Examples:

```text
AuthContext
```

## routes/

Application routing configuration.

## utils/

Shared frontend utility functions.

---

# 11. API Communication

Frontend and backend MUST communicate through REST APIs.

Example:

```text
React
  |
  | GET /api/instruments
  v
.NET API
  |
  v
Application Service
  |
  v
Repository
  |
  v
MySQL
```

The frontend MUST NOT access MySQL directly.

The frontend MUST NOT contain database credentials.

---

# 12. Authentication

Authentication SHOULD use JWT-based authentication.

Basic flow:

```text
User
 ↓
React Login Page
 ↓
POST /api/auth/login
 ↓
.NET API
 ↓
Validate credentials
 ↓
Generate JWT
 ↓
React
 ↓
Authenticated API requests
```

Authorization MUST be handled by the backend.

Frontend role-based UI restrictions MUST NOT be treated as the actual security mechanism.

---

# 13. Dependency Direction

The backend dependency direction MUST follow:

```text
API
 ↓
Application
 ↓
Domain

Infrastructure
 ↓
Domain / Application
```

The Domain layer MUST remain at the center of the architecture.

The following dependency is prohibited:

```text
Domain → Infrastructure
Domain → API
Domain → MySQL
Domain → React
```

The following is also prohibited:

```text
React → MySQL
React → Entity Framework
```

---

# 14. Naming Convention

## Backend

Use PascalCase:

```text
InventoryService.cs
PurchaseOrderController.cs
InstrumentRepository.cs
PianoBeautyDbContext.cs
```

## Frontend

Use the existing React project convention consistently.

Components:

```text
InventoryTable.jsx
ReceivingForm.jsx
InstrumentDetail.jsx
```

API services:

```text
inventoryApi.js
instrumentApi.js
purchaseOrderApi.js
```

---

# 15. Feature Isolation

Business features SHOULD be isolated by responsibility.

Example:

```text
Inventory
├── InventoryController
├── InventoryService
├── Inventory DTOs
└── InventoryRepository

Repair
├── RepairController
├── RepairService
├── Repair DTOs
└── RepairRepository
```

A feature MUST NOT directly modify another feature's internal implementation without going through an appropriate service/interface.

---

# 16. AI Implementation Rules

When an AI agent works on this repository:

1. Read `docs/SPEC/README.md` first.
2. Read the relevant SPEC file before implementing a feature.
3. Follow the architecture defined in this specification.
4. Do not introduce Microservices.
5. Do not create unnecessary projects.
6. Do not move business logic into Controllers.
7. Do not access MySQL directly from React.
8. Do not put database credentials in frontend code.
9. Do not introduce a new library/framework without a clear requirement.
10. Do not modify existing architecture without updating the corresponding SPEC.
11. Do not create duplicate services or repositories when an existing one can be extended.
12. Preserve existing functionality when implementing a new feature.
13. If a requirement conflicts with this specification, identify the conflict before changing the architecture.
14. Prefer small, isolated changes over large uncontrolled refactoring.

---

# 17. Initial Repository Generation

When this specification is used to initialize the project, the AI MUST first create the repository skeleton.

At this stage, the AI SHOULD create:

```text
backend/
frontend/
database/
docs/
```

and all required projects/folders defined in Section 3.

The AI SHOULD NOT implement complete business functionality during the repository initialization step.

The initial objective is:

```text
Create project
      ↓
Create folder structure
      ↓
Create .NET projects
      ↓
Create React application
      ↓
Configure project references
      ↓
Configure MySQL/EF Core
      ↓
Verify build
      ↓
Verify frontend starts
```

Only after the repository skeleton is successfully created should feature implementation begin.

---

# 18. Definition of Done – Project Structure

The repository structure is considered complete when:

* [ ] `backend/PianoBeauty.sln` exists.
* [ ] All four .NET projects exist.
* [ ] Project references follow the defined dependency direction.
* [ ] React frontend exists under `frontend/pianobeauty-web`.
* [ ] Frontend can start successfully.
* [ ] Backend can build successfully.
* [ ] Backend can start successfully.
* [ ] MySQL configuration is prepared.
* [ ] EF Core DbContext exists.
* [ ] Database migration structure exists.
* [ ] `database/scripts/` exists.
* [ ] `database/seed/` exists.
* [ ] `docs/SPEC/` exists.
* [ ] No Microservice projects are created.
* [ ] No business functionality is implemented prematurely.
* [ ] Repository structure matches this specification.
