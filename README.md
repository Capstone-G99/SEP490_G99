# PianoBeauty Musical Instrument Inventory Management System (PMIMS / PIWMS)

> **PMIMS** — PianoBeauty Musical Instrument Inventory Management System  
> **PIWMS** — PianoBeauty Instrument Warehouse Management System *(used in the original architecture/feature-tree diagrams)*  
> Project code: `PMIMS`  
> Group: `SEP490-G99`  
> Application type: **Internal Web Application**  
> Status: Capstone project

> **Note on naming.** The project documentation uses two related names that refer to the same system: **PMIMS** is the official acronym from the project introduction and management plan; the source diagrams (`Diagrams.json`, Feature Tree & Architecture pages) label the system **PIWMS** and refer to it as "PianoBeauty Instrument Warehouse Management System". Throughout this document the system is referred to as **PMIMS**, with PIWMS noted only where it appears on the source diagrams.

## 1. Overview

PMIMS is a web-based warehouse management system designed for PianoBeauty, a musical-instrument business that manages new instruments, used pianos, spare parts, warehouse locations, repairs, quality inspections, and inventory movements.

The system is designed around a traceable **instrument-level inventory lifecycle**, with particular emphasis on:

- used-piano refurbishment;
- spare-part consumption during repair;
- FIFO-based inventory issuing;
- inventory aging and slow-moving stock;
- warehouse/location tracking;
- inventory adjustment and auditability;
- operational and management reporting;
- role-based access control.

The project addresses two major operational problems identified in the current warehouse process:

1. **Spare-part consumption discrepancies during repairs**, which can cause material leakage, inaccurate repair cost records, and overstated spare-part stock.
2. **Aging used-piano inventory caused by inconsistent FIFO enforcement**, which can leave older instruments in storage while newer units are issued first.

PMIMS replaces fragmented spreadsheet-based tracking with a centralized workflow covering receiving, inspection, inventory storage, repair, spare-part consumption, quality inspection, and resale readiness.

---

## 2. Business Context

PianoBeauty handles several inventory flows:

- receiving new musical instruments;
- receiving used pianos;
- inspecting received instruments;
- storing instruments in warehouse locations;
- issuing and transferring inventory;
- repairing/refurbishing used pianos;
- consuming spare parts during repair;
- performing post-repair quality inspection;
- returning repaired instruments to saleable inventory;
- conducting stocktaking and inventory reconciliation;
- monitoring inventory aging and FIFO priority;
- generating operational and management reports.

### Current-process problems

#### Spare-part consumption

The project analysis records 45 used pianos received for repair in August, of which 36 required at least one spare part. Four of those 36 repair cases showed discrepancies between expected and actual spare-part usage.

The system therefore treats spare-part consumption as a first-class inventory transaction and links actual usage directly to a specific repair order.

#### Inventory aging and FIFO

The project identifies a significant aging problem among used pianos. The proposed system calculates inventory age from receiving date, classifies aging inventory, and recommends the oldest qualifying inventory item when an outbound operation is processed.

---

## 3. Goals

PMIMS aims to:

- centralize inventory information;
- maintain a unique, traceable record for each instrument;
- enforce controlled instrument lifecycle transitions;
- track warehouse and storage-bin locations;
- make every important stock movement auditable;
- connect repair orders with actual spare-part consumption;
- detect abnormal spare-part usage;
- apply FIFO issuing logic;
- identify aging inventory automatically;
- support stocktaking and discrepancy reconciliation;
- provide role-based access control;
- provide operational dashboards and reports;
- notify authorized users about important inventory events.

---

## 4. Core Features

### F1 — Instrument Management

- Instrument receiving
- Instrument master-data management
- New/used instrument classification
- Used-instrument lifecycle management
- Instrument status management
- Instrument history

### F2 — Inventory Management

- Inventory inbound
- Inventory outbound
- Inventory transfer
- Inventory return
- Inventory transaction history
- Stock quantity monitoring
- Warehouse-location assignment

### F3 — Repair Management

- Repair-order creation
- Repair-task assignment
- Technician diagnosis
- Repair requirements
- Repair execution
- Repair status tracking
- Repair completion
- Repair history
- Quality inspection
- Repair approval/rework

### F4 — Spare-Part Management

- Spare-part master data
- SKU management
- Minimum-stock configuration
- Reorder-point configuration
- Spare-part stock monitoring
- Spare-part receiving
- Spare-part consumption
- Repair-based consumption tracking
- Abnormal-consumption detection

### F4b — Purchase & Replenishment Management

> *Present in the Use Case diagram (`Diagrams.json`, UC Diagram page) and in Report-3 §4.2.5 (FE5). Not listed as a separate feature in Report-1 §V.1. Listed here for traceability; consult Report-3 for the canonical definition.*

- Automatic replenishment recommendation when stock falls below reorder point
- View and review purchase recommendations
- Create purchase proposals from approved recommendations
- Approve / reject purchase proposals
- Purchase history and audit trail

### F5 — FIFO & Inventory Aging

- FIFO inventory management
- FIFO issuing recommendation
- Real-time inventory-age calculation
- Aging classification
- Aging alerts
- Slow-moving inventory monitoring

### F6 — Warehouse & Location Management

- Warehouse management
- Zone/aisle/rack/bin definition
- Location assignment
- Location movement tracking
- Physical inventory location visibility

### F7 — Dashboard & Reporting

- Warehouse dashboard
- Inventory overview
- Inventory reports
- Stock-movement reports
- Low-stock reports
- Inventory-aging reports
- Repair reports
- Repair-cost reports
- Repair statistics
- Inventory-discrepancy reports
- Business dashboard
- Report export

### F8 — Inventory Adjustment & Audit

- Stock adjustment
- Adjustment reason management
- Stock discrepancy review
- Adjustment approval/rejection
- Adjustment history
- Audit trail

### F9 — Account & Access Management

- Authentication
- User-account management
- Role management
- Permission management
- Access control
- User activity/audit logs
- Profile management
- Password management

### F10 — System Configuration

- Warehouse parameters
- Inventory thresholds
- Aging thresholds
- Abnormal-consumption tolerance
- System configuration
- System monitoring

---

## 5. User Roles

| Role | Main responsibilities |
|---|---|
| **Admin** | Manage user accounts, roles, permissions, authentication-related administration, system configuration, and activity monitoring. |
| **Business Owner** | Review high-level business and inventory dashboards, reports, and purchase-proposal decisions. |
| **Warehouse Manager** | Control inventory, approve adjustments, configure thresholds, assign repair work, monitor operations, and generate operational reports. |
| **Warehouse Staff** | Receive goods, inspect incoming items, conduct stocktaking, record discrepancies, and perform warehouse operations. |
| **Repair Technician** | Diagnose instruments, execute repairs, record spare-part usage, update repair status, and perform/record quality inspection activities. |

> **Note on the "User" actor.** Report-3 §4.1 describes "User" as the *base* actor from which the specialized staff roles inherit common account/profile capabilities. In the Permission Matrix (Report-3 §4.4) only the five specialized roles — **Admin, Business Owner, Warehouse Manager, Warehouse Staff, Repair Technician** — appear as columns. There is no separate "User" login in v1 beyond these five; common account abilities are inherited by every authenticated staff account.

---

## 6. Main Business Workflows

### 6.1 Goods Receipt & Inspection

```text
Receiving request
      |
      v
Receive goods
      |
      v
Inspect quantity / condition
      |
      +---- discrepancy ----> Report discrepancy
      |
      +---- acceptable ------> Record instrument
                                  |
                                  v
                           Assign location
                                  |
                                  v
                              In Stock
```

### 6.2 Used-Piano Refurbishment

```text
Used instrument received
          |
          v
Initial inspection
          |
          +---- Unrepairable ----> Reject / Scrap
          |
          v
Waiting for Repair
          |
          v
Create / assign Repair Order
          |
          v
Diagnosis + Repair Requirements
          |
          v
Under Repair
          |
          +---- Record actual spare-part consumption
          |
          v
Repair Completed
          |
          v
Quality Inspection
          |
       +--+--+
       |     |
      Fail  Pass / Conditional
       |     |
       v     v
    Rework  Ready for Resale
```

### 6.3 Inventory Issuing with FIFO

The system prioritizes the oldest qualifying instrument according to its receiving timestamp.

```text
Outbound request
      |
      v
Find qualifying inventory
      |
      v
Sort by receiving date
      |
      v
Recommend oldest unit
      |
      v
Confirm issue
      |
      v
Append inventory transaction
```

### 6.4 Stocktaking & Reconciliation

```text
Create stocktake
      |
      v
Physical count
      |
      v
Compare system vs. physical quantity
      |
      v
Review discrepancies
      |
      v
Create adjustment
      |
      v
Manager approval
      |
      v
Post adjustment transaction
      |
      v
Close stocktake
```

---

## 7. Instrument Lifecycle

Used instruments follow a controlled forward lifecycle:

```text
Received
   |
   v
Initial Inspection
   |
   v
Waiting for Repair
   |
   v
Under Repair
   |
   v
Quality Inspection
   |
   v
Ready for Resale
   |
   v
Sold
```

`Scrapped` is a terminal state for instruments that cannot continue through the normal resale lifecycle.

The design also permits a repair rework loop when quality inspection fails:

```text
Quality Inspection
        |
       Fail
        v
     Rework
        |
        v
  Under Repair
        |
        v
Quality Inspection
```

---

## 8. Key Business Rules

The system enforces the following rules:

1. Every instrument must have a unique identification/serial number.
2. Every received instrument must have a receiving date.
3. Used instruments must pass initial inspection before entering repair workflow.
4. A repair-required instrument must have a repair order.
5. Spare parts consumed during repair must be recorded against the corresponding repair order.
6. Spare-part consumption cannot exceed available stock.
7. Consumption exceeding the configured tolerance is flagged as abnormal.
8. A repaired instrument cannot become `Ready for Resale` before required quality inspection.
9. Inventory issuing should prioritize the oldest qualifying instrument according to FIFO.
10. Inventory age is calculated from receiving date to the relevant outbound/ending event.
11. Instruments exceeding the configured aging threshold are identified as aging inventory.
12. Every inventory adjustment requires a reason.
13. Only authorized roles may approve or perform inventory adjustments.
14. Every stock movement records item, quantity, transaction type, timestamp, and responsible user.
15. Users may only perform operations allowed by their roles.
16. Important inventory and repair records are protected from unauthorized deletion.

### Data-integrity rules

- Inventory transactions are **append-only**.
- Corrections are represented by compensating adjustment transactions.
- Final quality-inspection records are immutable.
- Consumed repair-part lines cannot be deleted.
- Closed stocktakes cannot be reopened.
- Historical master data is archived through `Inactive` status instead of destructive deletion.
- Warehouse location codes are unique within a warehouse.
- Specialized staff profiles have a 1:1 relationship with their base user account.

---

## 9. System Architecture

The design specifies a layered client-server architecture.

```text
┌─────────────────────────────────────────────────────────┐
│                     Client Tier                         │
│                                                         │
│ React 18 + Vite + JavaScript                           │
│ React Router | Context API | Tailwind CSS               │
│ Components | Pages | Layouts | Hooks / Utils           │
│ Axios REST client                                       │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTPS / REST JSON
                           v
┌─────────────────────────────────────────────────────────┐
│                  Application Tier                       │
│                                                         │
│ ASP.NET Core Web API / .NET 8                          │
│                                                         │
│ JWT Authentication Middleware                           │
│ Controllers / API Layer                                 │
│ Application Layer — Services & DTOs                     │
│ Domain Layer — Entities & Enums                         │
│ Infrastructure — EF Core & Repositories                 │
└──────────────────────────┬──────────────────────────────┘
                           │ SQL via EF Core
                           v
┌─────────────────────────────────────────────────────────┐
│                      Data Tier                          │
│                         MySQL                           │
└─────────────────────────────────────────────────────────┘

                           │
                           v
                    SMTP / Mail Server
```

### Architectural layers

| Layer | Responsibility |
|---|---|
| **Client** | React SPA, routing, UI components, layouts, client state, utility logic, and API communication. |
| **API** | HTTP/REST entry points, request validation, middleware, authentication, and controller orchestration. |
| **Application** | Business services, DTOs, validation, and application-level orchestration. |
| **Domain** | Core entities, enums, domain rules, and business concepts. |
| **Infrastructure** | EF Core, repositories, persistence, database mapping, migrations, and identity/security implementation. |
| **Data** | MySQL relational database. |
| **External Services** | SMTP/mail service for system notifications and transactional email. |

---

## 10. Technology Stack

### Frontend

- React 18
- Vite
- JavaScript
- React Router
- Context API
- Tailwind CSS
- Axios

### Backend

- ASP.NET Core Web API
- .NET 8
- JWT authentication
- Entity Framework Core
- Repository pattern
- Layered/Clean-style architecture

### Database

- MySQL
- Relational data model
- EF Core persistence

### External services

- SMTP / Mail Server
- REST/HTTPS integration

> The project design document contains some template text referring to other technologies and example systems. This README follows the actual PMIMS architecture diagram and package definitions: React/Vite on the client, ASP.NET Core/.NET 8 on the application tier, EF Core for persistence, and MySQL for the database.

---

## 11. Database Model

The conceptual data model contains the following major entities:

- `INSTRUMENT_TYPE`
- `BRAND`
- `SUPPLIER`
- `WAREHOUSE`
- `WAREHOUSE_LOCATION`
- `INSTRUMENT`
- `INVENTORY_TRANSACTION`
- `REPAIR_ORDER`
- `REPAIR_PART`
- `SPARE_PART`
- `QUALITY_CHECK`
- `STOCKTAKE`
- `STOCKTAKE_DETAIL`

### Staff-profile entities (1:1 with the base user account)

- `REPAIR_TECHNICIAN`
- `WAREHOUSE_MANAGER`
- `WAREHOUSE_STAFF`

These three entities are **specialized staff profiles**, each linked **1:1** to a base `User` account (Report-3 §3.2 / data business rule "1:1 Staff Profile Linkage"). They carry the role-specific attributes (assigned warehouse, approval limit, skill level, certification, etc.) referenced by `REPAIR_ORDER`, `STOCKTAKE`, and `INVENTORY_TRANSACTION`. They are **not present as separate boxes in the original ERD diagram** (`Diagrams.json`, ERD page) — there the corresponding roles appear as swim-lane actors — but they are defined in Report-3 §3.2 and are required for the permission/audit model.

### Core relationships

```text
SUPPLIER
   |
   +---- supplies ----> INSTRUMENT <---- produced by ---- BRAND
                           |
                           +---- classified by ---- INSTRUMENT_TYPE
                           |
                           +---- stored in ---- WAREHOUSE_LOCATION
                           |
                           +---- has ---- INVENTORY_TRANSACTION
                           |
                           +---- has ---- REPAIR_ORDER
                                            |
                                            +---- has ---- REPAIR_PART
                                            |                 |
                                            |                 +---- uses ---- SPARE_PART
                                            |
                                            +---- has ---- QUALITY_CHECK
                                            |
                                            +---- performed by ---- REPAIR_TECHNICIAN

WAREHOUSE
   |
   +---- contains ---- WAREHOUSE_LOCATION

WAREHOUSE_MANAGER
   |
   +---- creates/approves ---- INVENTORY_TRANSACTION

WAREHOUSE_STAFF
   |
   +---- performs ---- STOCKTAKE
                         |
                         +---- has ---- STOCKTAKE_DETAIL
```

---

## 12. Package Structure

The design defines the following major packages:

```text
pianobeauty-web/
│
├── pages/
├── components/
├── layouts/
├── hooks/
├── utils/
├── services/
└── routing / state management

PianoBeauty.API/
├── Controllers/
└── Middleware/

PianoBeauty.Application/
├── Services/
├── DTOs/
├── Interfaces/
└── Validators/

PianoBeauty.Domain/
├── Entities/
├── Enums/
└── Exceptions/

PianoBeauty.Infrastructure/
├── Repositories/
├── Persistence/
└── Identity/
```

The intended dependency direction keeps business concepts independent from infrastructure details:

```text
Frontend
   |
   v
API
   |
   v
Application
   |
   v
Domain
   ^
   |
Infrastructure
```

---

## 13. Authentication & Authorization

The system uses JWT-based authentication.

The design specifies:

- JWT access-token authentication;
- JWT validation in authentication middleware;
- protected API routes;
- role-based authorization;
- password hashing rather than plaintext password storage;
- account status checks;
- audit logging for important user actions;
- input validation;
- authenticated-session protection.

The permission model is role-based and differentiates administrative, management, warehouse, repair, and business-owner capabilities.

---

## 14. External Interfaces

### Email

The system integrates with an SMTP/mail server to send notifications such as:

- account-related notifications;
- authentication-related messages;
- inventory-aging alerts;
- abnormal spare-part consumption alerts;
- other configured system notifications.

### File / image upload

The requirements specify support for uploading relevant documents or images associated with inventory and repair records. Report-3 §5.2 lists two **Cloudinary** APIs for this purpose:

- **Cloudinary Image Upload API** — uploads piano/instrument images and returns the image URL for storage in the system.
- **Cloudinary Image Management API** — updates or deletes stored images when an instrument record is edited or removed.

Note: Cloudinary is **not** depicted in the Software Architecture diagram (`Diagrams.json`); it is listed only in Report-3 §5.2. Implementation teams should confirm the chosen storage service before integration.

### Barcode / code input

The system supports entering or scanning identification codes for instruments and spare parts during inventory operations.

### Database

The application communicates with MySQL for persistent storage of:

- users and roles;
- instruments;
- warehouses and locations;
- spare parts;
- inventory transactions;
- repair orders;
- repair parts;
- quality checks;
- stocktakes;
- audit information.

---

## 15. Background Jobs

The requirements define scheduled processing for operational maintenance and notifications.

### Unlock expired locked accounts

- Scheduled execution.
- Finds accounts whose lockout period has expired.
- Resets failed-login counters.
- Returns accounts to active status.
- Records the number of unlocked accounts.

### Audit-log cleanup

- Scheduled daily processing.
- Uses a configurable retention period.
- Defaults to 90 days when no setting is available.
- Deletes records in batches to avoid long database locks.
- Logs deleted-record and batch counts.

### Inventory notifications

The system design also identifies scheduled processing for important inventory events, including:

- aging inventory;
- abnormal spare-part consumption.

---

## 16. Non-Functional Requirements

### Usability

The requirements target:

- major functions reachable within three navigation steps;
- normal receiving transactions completable within approximately three minutes after basic training;
- search by identification code, name, or relevant attributes;
- clear validation and user feedback;
- responsive desktop/laptop usage;
- basic-operation training within approximately two hours.

### Performance

Target values include:

| Operation | Target |
|---|---:|
| Standard page load | ≤ 2 seconds |
| Normal create/update acknowledgement | ≤ 2 seconds |
| Standard inventory search | ≤ 2 seconds |
| Standard report generation | ≤ 5 seconds |
| Inventory dashboard load | ≤ 3 seconds |
| Concurrent users | Up to 50 |

### Security

The requirements specify:

- authentication for protected functions;
- role-based authorization;
- protected password storage;
- account-status enforcement;
- denial of unauthorized operations;
- protected business/inventory data;
- audit trails;
- session security;
- input validation.

### Reliability & maintainability

The system should support:

- consistent inventory quantities;
- auditability;
- periodic backup;
- database recovery;
- modern-browser compatibility;
- modular maintainability;
- future scalability;
- configurable operational parameters;
- transaction traceability;
- rollback/error recovery;
- data export;
- operational notifications.

---

## 17. Reporting

Operational and management reporting covers:

### Warehouse Manager

- inventory reports;
- receiving/issuing reports;
- spare-part consumption reports;
- discrepancy reports;
- repair reports;
- repair material-cost reports.

### Business Owner

- consolidated warehouse reports;
- aging-inventory reports;
- spare-part consumption reports;
- repair-cost reports;
- inventory-discrepancy reports;
- warehouse activity KPIs;
- high-level business dashboard.

---

## 18. Scope Exclusions

The first release intentionally does **not** attempt to replace the company's entire business system.

Excluded items include:

- full sales and CRM management;
- comprehensive accounting/general ledger;
- public e-commerce/customer portal;
- automated acoustic/mechanical piano diagnosis;
- AI-based repair-cost or spare-part estimation;
- multi-company / multi-tenant architecture;
- direct supplier ERP/API integration;
- IoT, RFID, and robotic stock detection.

The system therefore remains focused on **internal warehouse, inventory, refurbishment, repair, and operational reporting**.

---

## 19. Project Documentation

The project documentation is organized into the following main reports:

| Document | Purpose |
|---|---|
| **Report 1 — Project Introduction** | Project background, business problems, proposed solution, scope, features, and exclusions. |
| **Report 2 — Project Management Plan** | Scope, schedule, capacity, iterations, RACI, communication, configuration management, risks. |
| **Report 3 — Software Requirement Specification** | Business flows, actors, use cases, functional requirements, business rules, non-functional requirements, interfaces, jobs, and system messages. |
| **Report 4 — Software Design Specification** | Architecture, packages, database design, security/performance design, and detailed design guidance. *Currently contains template residue from prior projects — treat as a draft.* |
| **Diagrams.json** | Source diagram definitions for context, ERD, swimlane, feature tree, use cases, screen flow, software architecture, and package architecture. |

---

## 20. Diagrams

The project diagram source contains:

- Context Diagram
- Entity Relationship Diagram (ERD)
- Business-process Swimlane
- Feature Tree
- Use Case Diagram
- Screen Flow
- Software Architecture Diagram
- Package Diagram

These diagrams describe the system boundary, actors, business processes, data relationships, feature hierarchy, application architecture, and package organization.

> **Source-consistency note.** The four reports and `Diagrams.json` were authored at different stages and were not fully harmonized. Notable inconsistencies that this README resolves as follows:
>
> - **Acronym.** Report-1, Report-2, Report-3 use **PMIMS**; `Diagrams.json` (Feature Tree & Architecture pages) labels the system **PIWMS**. This README uses **PMIMS** as the official acronym.
> - **Feature numbering.** Report-1 lists F1–F8; Report-3 reorganizes into FE1–FE9 (introducing a separate Purchase & Replenishment group); the Feature Tree diagram spans F1–F10. See Section 4.
> - **Staff-profile entities.** `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `REPAIR_TECHNICIAN` are defined in Report-3 §3.2 but are not present as separate boxes in the original ERD diagram. They are 1:1 profiles linked to the base `User` account. See Section 11.
> - **Purchase & Replenishment.** Present in the Use Case diagram and in Report-3 §4.2.5 (FE5) but not as a top-level feature in Report-1 §V.1. Captured in Section 4 as F4b.
> - **External integrations.** Report-3 §5.2 lists Cloudinary APIs; the Software Architecture diagram only shows SMTP/Mail. Captured in Section 14.
> - **Template residue.** Report-4 §III still contains paragraphs copied from other projects (TalentHub, ShopEasy — e.g. JWT RS256, refresh-token cookie, Redis caching, VNPay/SePay webhooks). Those sections are **not** part of PMIMS and should not be used as a design reference.
>
> **Always cross-check this README against Report-3 (SRS) and `Diagrams.json`, which are treated as the canonical sources for features and use cases.**

---

## 21. Development Notes

Repository-specific backend setup, migration, seed data, authentication testing, and branch workflow are documented in:

- [`backend/KAN-25-JWT-LOGIN.md`](backend/KAN-25-JWT-LOGIN.md) — KAN-25 JWT login setup and API testing.
- [`backend/KAN-26-ROLE-BASED-AUTHORIZATION.md`](backend/KAN-26-ROLE-BASED-AUTHORIZATION.md) — KAN-26 role and permission authorization testing.
- [`backend/KAN-28-INSPECTION-MANAGEMENT-APIS.md`](backend/KAN-28-INSPECTION-MANAGEMENT-APIS.md) — KAN-28 inspection and inspection-item APIs.
- [`backend/KAN-29-RECORD-INSPECTION-RESULT-HISTORY.md`](backend/KAN-29-RECORD-INSPECTION-RESULT-HISTORY.md) — KAN-29 inspection completion and history APIs.
- [`backend/KAN-30-CREATE-REPAIR-ORDER-DETAIL-APIS.md`](backend/KAN-30-CREATE-REPAIR-ORDER-DETAIL-APIS.md) — KAN-30 repair order and repair detail APIs.
- [`backend/KAN-27-USER-ROLE-PERMISSION-APIS.md`](backend/KAN-27-USER-ROLE-PERMISSION-APIS.md) — KAN-27 user, role, permission and role-assignment APIs.
- [`SETUP_GUIDE.md`](SETUP_GUIDE.md) — team machine setup and local secrets.
- [`backend/API_TEST_RAW.md`](backend/API_TEST_RAW.md) — raw API testing notes for implemented endpoints.

The backend guide covers the complete local flow:

```text
Create empty MySQL database
    → Configure dotnet user-secrets
    → Apply EF Core migrations
    → Start API in Development
    → Seed local roles/users
    → Test APIs through Swagger
```

The architecture documentation establishes **React 18 + Vite** for the frontend and **ASP.NET Core Web API / .NET 8 + EF Core + MySQL** for the application and data tiers.

---

## 22. Quick Feature Map

```text
PMIMS
│
├── Instrument Management
│   ├── Receiving
│   ├── Information
│   ├── Lifecycle
│   └── Status
│
├── Inventory Management
│   ├── Inbound
│   ├── Outbound
│   ├── Transfer
│   ├── Return
│   └── Transactions
│
├── Repair Management
│   ├── Repair Orders
│   ├── Diagnosis
│   ├── Repair Execution
│   ├── Parts Usage
│   └── Quality Inspection
│
├── Spare-Part Management
│   ├── Master Data
│   ├── Stock Levels
│   ├── Consumption
│   └── Abnormal Usage Detection
│
├── Purchase & Replenishment
│   ├── Recommendations
│   ├── Proposals
│   ├── Approval / Rejection
│   └── Purchase History
│
├── FIFO & Aging
│   ├── FIFO Recommendation
│   ├── Age Calculation
│   ├── Aging Classification
│   └── Aging Alerts
│
├── Warehouse & Locations
│   ├── Warehouses
│   ├── Locations
│   ├── Assignments
│   └── Movements
│
├── Dashboard & Reporting
│   ├── Inventory
│   ├── Repair
│   ├── Aging
│   ├── Discrepancy
│   └── Business KPI
│
├── Adjustment & Audit
│   ├── Adjustments
│   ├── Approval
│   ├── History
│   └── Audit Trail
│
└── Account & System
    ├── Authentication
    ├── Users
    ├── Roles
    ├── Permissions
    └── Configuration
```

---

## 23. License

This project is developed as an academic capstone project for the PianoBeauty warehouse-management use case. No open-source license is specified in the project documentation.
