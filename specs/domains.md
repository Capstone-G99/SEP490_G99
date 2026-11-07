# Domains — PMIMS

> Canonical sources: `README.md` §11 (Database Model), `doc_raw/Report-3_Software Requirement Specification.md` §3.2 (Entity Descriptions), `doc_raw/Diagrams.json` (ERD page).

This document defines the **bounded contexts / sub-domains** of PMIMS and the **entities** that belong to each. Numbers in parentheses refer to Report-3 §3.2 entries; entity names match the canonical SRS naming.

## 1. Domain map (bounded contexts)

```
┌──────────────────────────────────────────────────────────────────────┐
│                          PMIMS (Catalog & Operations)                │
│                                                                      │
│   ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐   │
│   │ 1. Master    │    │ 2. Inventory │    │ 3. Repair & Quality  │   │
│   │    Data      │◀──▶│              │◀──▶│                      │   │
│   └──────────────┘    └──────────────┘    └──────────────────────┘   │
│          ▲                  ▲                       ▲                │
│          │                  │                       │                │
│   ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐   │
│   │ 4. Spare-    │    │ 5. Stocktake │    │ 6. Identity &        │   │
│   │    Part      │◀──▶│              │    │    Access            │   │
│   └──────────────┘    └──────────────┘    └──────────────────────┘   │
│          ▲                  ▲                       ▲                │
│          └──────────────────┴───────────────────────┘                │
│                                  │                                    │
│                        ┌─────────┴─────────┐                          │
│                        │ 7. Audit &        │                          │
│                        │    Cross-cutting  │                          │
│                        └───────────────────┘                          │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Domain 1 — Master Data

Defines the **catalog** of items the warehouse deals with.

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `BRAND` | Master data of instrument manufacturers. | Brand ID (PK), brand name, country of origin, description, status. | Active / Inactive |
| `INSTRUMENT_TYPE` | Categorisation of instruments (grand piano, upright, keyboard, etc.). | Type ID (PK), type name, category. | Active / Inactive |
| `SUPPLIER` | Vendors and used-piano sources. | Supplier ID (PK), name, contact, phone, email, address, supplier type (New-instrument / Used-instrument). | Active / Inactive |
| `WAREHOUSE` | A physical PianoBeauty warehouse. | Warehouse ID (PK), name, address, manager name, status. | Active / Inactive |
| `WAREHOUSE_LOCATION` | Bin / zone / aisle / rack storage location inside a warehouse. | Location ID (PK), Warehouse ID (FK), zone, aisle, rack, bin, composite location code, capacity, status. | Active / Inactive |

**Invariants**

- Brand name is unique across the system.
- Supplier name is unique across the system.
- Warehouse name is unique across the system.
- `(Warehouse ID, location code)` is unique — no two bins share the same code within the same warehouse.
- Master data is never deleted when referenced historically; it is moved to `Inactive` (Report-3 rule "Archival Over Deletion").

## 3. Domain 2 — Inventory (Instrument Catalog & Movements)

The **core** of the system: every physical instrument has a unique identity and a complete movement history.

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `INSTRUMENT` | A single, physical, traceable musical instrument owned by PianoBeauty. | Instrument ID (PK), serial number, Instrument Type ID, Brand ID, Supplier ID (nullable), Warehouse ID, current Location ID, purchase cost, estimated refurbishment cost, current valuation, receipt date, condition note, **instrument status**, **lifecycle status**, created at, updated at. | Instrument status: Available · Reserved · Out-for-repair · Sold · Scrapped. Lifecycle status (used pianos): Received → Initial Inspection → Waiting for Repair → Under Repair → Quality Inspection → Ready for Resale → Sold (terminal) · Scrapped (terminal). Lifecycle status is **one-way**. |
| `INVENTORY_TRANSACTION` | Timestamped stock movement record (Receipt / Outbound / Transfer / Adjustment / Return). | Transaction ID (PK), Instrument ID, Warehouse Manager ID, transaction type, from Location ID (nullable), to Location ID (nullable), quantity (default 1), reference doc, timestamp, remarks. | **Append-only** — never edited or deleted. Corrections are new compensating transactions. |

### Receiving warehouse-placement model (UC-58A — implemented)

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `WAREHOUSE_PLACEMENT_TASK` | Server-backed work order created after a Business Owner finishes assigning target cells for one receiving record. | Placement Task ID (PK), task code (unique, `WPT-yyyyMMdd-NNNN`), Receiving Record ID (FK), assigned Staff User ID (FK), created by User ID (FK), status, notes, started at, completed at, created at, updated at. | Assigned → InProgress → Completed. |
| `WAREHOUSE_PLACEMENT_TASK_ITEM` | One received instrument that the assigned staff member must physically place in its snapshotted target cell. | Placement Task Item ID (PK), Placement Task ID (FK), Receiving Instrument ID (FK), Target Location ID (FK), serial number / brand name / model name snapshots, completion flag/status, completed by User ID (nullable), completed at (nullable), note. | Pending → Completed. |

Entities: `backend/PianoBeauty.Domain/Entities/WarehousePlacementTask.cs` and
`WarehousePlacementTaskItem.cs`. EF configurations:
`backend/PianoBeauty.Infrastructure/Persistence/Configurations/WarehousePlacementTaskConfiguration.cs`
and `WarehousePlacementTaskItemConfiguration.cs`.

**Invariants**

- One placement task belongs to exactly one receiving record; one task contains one item per receiving-instrument line at creation time.
- A task cannot be created when any receiving instrument lacks an active target `INSTRUMENT` location.
- At most one non-completed placement task may exist for a receiving record.
- The assigned user must be active and have role `WAREHOUSE_STAFF` or legacy `STAFF`. The check is performed server-side against the database, not from a client-supplied role claim.
- Target locations are snapshots for task execution. A later implementation must explicitly decide whether location edits are locked while a task is active or produce a replacement task.
- Completing a task requires every item to be completed and is idempotent.
- Task start, item completion and task completion are restricted to the assigned staff member. `Status` is the EF Core concurrency token on both the task and the item, so concurrent double-start / double-complete requests cannot corrupt state.
- Placement-task completion is operational evidence only. It does not mutate `ReceivingRecord`, materialise `Instrument`, or append `InventoryTransaction` until the open receiving-finalisation decision is resolved.

**Invariants**

- Serial number is unique across the system (when present); otherwise `(Type, Brand, System ID)` is unique.
- `(Instrument ID, transaction type, transaction date)` is unique.
- A warehouse location of type `INSTRUMENT` holds at most one active instrument. Moving an instrument to another such location is rejected when the target is already occupied.
- An instrument location change and its paired `TransferOut` / `TransferIn` records are committed atomically; a failed move leaves the original location unchanged.
- Smart arrangement treats `WarehouseLocation.Zone` as the New/Used condition area and `WarehouseLocation.Aisle` as the Brand aisle. It partitions reusable active locations into exact-size contiguous Brand blocks, groups surplus empty cells in a dedicated reserve area, moves mismatched instruments through empty buffer cells, and does not change physical `LocationCode` identity. Category and grid-position markers in `Description` must match the final block.
- A smart-arrangement preview is non-mutating and state-bound by `planId`. Apply must rebuild the plan under location locks and reject stale warehouse state before writing.
- Smart-arrangement metadata updates, all instrument moves, and their paired append-only transactions form one atomic unit.
- Inventory transactions are append-only; lifecycle status transitions are one-way except the **Repair Rework Exception Loop** (Quality Inspection → In Progress / Rejected when quality check fails).

## 4. Domain 3 — Repair & Quality Inspection

Used-piano refurbishment workflow.

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `REPAIR_ORDER` | A work order for refurbishment / repair of a used piano. | Repair Order ID (PK), code (e.g. RO-YYYYMM-####), Instrument ID, Repair Technician ID, required completion date, actual completion date, diagnosis summary, total estimated cost, total actual cost, repair status. | Created → Diagnosis Recorded → Parts Assigned → In Progress → Awaiting Parts → Repair Completed → Quality Inspection → **Approved** (terminal) · **Rejected** (rework loop) · **Cancelled** (terminal). Status changes are one-way **except** Rejected → In Progress. |
| `REPAIR_PART` | Line item on a repair order (planned vs. actual). | Repair Part ID (PK), Repair Order ID, Spare Part ID, estimated qty, actual qty used, estimated unit cost, actual unit cost, variance flag, variance reason. | Planned → Consumed → Flagged for Variance. Cannot be deleted once Consumed. |
| `QUALITY_CHECK` | Final quality inspection for a completed repair. | Quality Check ID (PK), Repair Order ID, Instrument ID, Inspector ID, inspection date, result (Pass / Fail / Conditional), technical notes, photo reference, follow-up actions. | Pending → Pass (Approved) · Fail (Rejected → In Progress) · Conditional. **Immutable** once finalised. |

**Invariants**

- Each repair order has **exactly one** final quality check.
- A failed quality check triggers a rework loop (Quality Inspection → In Progress / Rejected).
- Repair part lines cannot be deleted once `Consumed`.
- Quality check records are immutable once finalised.

## 5. Domain 4 — Spare-Part (Inventory of components)

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `SPARE_PART` | Master data for replacement components (strings, hammers, felts, screws, pedals, electronic parts, etc.). | Spare Part ID (PK), SKU code, name, category, UoM, minimum stock level, reorder point, standard unit cost, current quantity, primary Location ID, status. | Active · Inactive. **Current quantity is maintained via inventory transactions only; never edited directly.** |

**Invariants**

- SKU code is unique across the system.
- Current quantity must remain consistent with the related `INVENTORY_TRANSACTION` stream.

## 6. Domain 5 — Stocktake & Adjustment

Physical-counting and discrepancy reconciliation.

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `STOCKTAKE` | A periodic or ad-hoc physical counting session at a warehouse. | Stocktake ID (PK), code, Warehouse ID, Performer Staff ID, start date, end date, scope (Full warehouse / Selected location), status, total variance value. | Planned → In Progress → Submitted → Reconciled → Closed (terminal). **Cannot be reopened** once Closed. |
| `STOCKTAKE_DETAIL` | A single line inside a stocktake (one instrument at one location). | Detail ID (PK), Stocktake ID, Instrument ID, Location ID, system quantity (at time of count), counted quantity, variance, remarks. | Open → Reconciled · Accepted-No-Variance. Cannot be modified once the parent stocktake reaches Reconciled. |
| `STOCK_ADJUSTMENT` | A one-off stock adjustment filed **outside** a stocktake for a damaged or lost instrument (UC-62, UC-63, UC-64). Distinct from `STOCKTAKE_DETAIL`, which represents a counted line. | Stock Adjustment ID (PK), code (`ADJ-yyyyMMdd-NNNN`, unique), Instrument ID (FK), adjustment type (`Damaged` · `Lost`), quantity (always 1 in v1), reason (mandatory), status, created by / at, reviewed by / at, rejection reason, reference transaction ID (FK → `INVENTORY_TRANSACTION`, set on approval). | Pending → Approved · Rejected (both terminal). |

**Invariants**

- `(Stocktake ID, Instrument ID)` is unique — one row per instrument per stocktake.
- Closed stocktakes are permanent (cannot be reopened, edited or deleted).
- At most one `STOCK_ADJUSTMENT` per instrument may be `Pending` at a time.
- An adjustment has **no** stock side effect until it is `Approved`. Approval appends exactly one append-only `INVENTORY_TRANSACTION(Adjustment)`; rejection appends nothing.
- `quantity` is fixed at 1 because `INVENTORY_TRANSACTION` has no quantity column — one adjustment line equals one instrument movement.
- A `Lost` adjustment that is approved moves the instrument to the terminal `Scrapped` status. A `Damaged` adjustment leaves the status unchanged and records the reason in `Instrument.Notes`.
- `INVENTORY_TRANSACTION` is **append-only**: only `Add` is ever called. Correcting a wrong movement means appending a compensating row, never editing or deleting history. Every read path (`GET /api/v1/inventory/transactions`, `GET /api/v1/instruments/{id}/history`) is a pure projection.
- The `TransactionType` values actually written by the code are `Receipt` (Receiving), `TransferOut` / `TransferIn` (paired on one transfer), `Adjustment` (approved stock adjustment) and `Return`. Search filters on `type` match the stored string exactly and are **not** whitelisted, so historical rows stay findable after the value set grows.

> **TODO — `docs/SPEC/database.md` §30 lists the wrong `transaction_type` values.** The spec table says `RECEIVE / TRANSFER / ADJUST / RETURN / DISPOSAL`, but the shipped code writes `Receipt / TransferOut / TransferIn / Adjustment`. Following `AGENT.md` §1 ("SRS nói khác code → code đang đúng"), the code is authoritative and the read endpoints follow it; the two concrete consequences to resolve before the doc is trusted are (a) `docs/SPEC/database.md` §30 should be rewritten to the real values, and (b) `DISPOSAL` / `Return` have no writer yet — `Return` is listed in `specs/api-contracts.md` §4.7 but that endpoint is not implemented, and scrapping is recorded as an `Adjustment` with a `Lost` type instead of a `Disposal`. No migration is needed either way: the column is `VARCHAR(50)`.

> **TODO — per-manager approval limit.** Report-3 §3.2 rule "Direct Stock Adjustment Approval Limit" and MSG17 require a `WAREHOUSE_MANAGER` profile carrying an `approvalLimit` field, with adjustments above that value escalating to the Business Owner. v1 has **no** staff-profile entity (`User` → `Role` is 1-N; see `AGENT.md` §1), so `POST /api/v1/inventory/adjustments/{id}/approve` is gated by the `inventory.adjustment.approve` permission (Warehouse Manager + Admin) only. Implementing the monetary limit needs either a `WAREHOUSE_MANAGER` entity — which would contradict the v1 decision and require a superseding ADR — or a configuration-based cap.

## 7. Domain 6 — Identity & Access

Base authentication plus three specialised **staff profiles** linked **1:1** to a base user account.

| Entity | Purpose | Key attributes | Lifecycle |
|---|---|---|---|
| `USER` (implied) | Base authenticated account with login credentials and profile. | ID, username, password hash, full name, email, status. | Active / Locked / Inactive. |
| `WAREHOUSE_MANAGER` | Supervisor profile: creates inventory transactions, approves adjustments, assigns repair tasks. | Manager ID (PK), User ID (FK, 1:1), full name, Warehouse ID, approval limit (max single-adjustment value), employment status. | Active · Suspended · Terminated. |
| `WAREHOUSE_STAFF` | Operator profile: receiving, initial inspection, stocktake. | Staff ID (PK), User ID (FK, 1:1), full name, Warehouse ID, certification level, employment status. | Active · Suspended · Terminated. |
| `REPAIR_TECHNICIAN` | Technician profile: diagnosis, repair execution, quality inspection. | Technician ID (PK), User ID (FK, 1:1), full name, skill level (Junior / Senior / Master), specialization area, daily task capacity, employment status. | Active · Suspended · Terminated. |

> **Note.** `USER` is referenced as the base entity. The three profile entities (`WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `REPAIR_TECHNICIAN`) are **not** separate boxes in the original ERD diagram (`Diagrams.json`, ERD page) — there the corresponding roles appear as swim-lane actors — but they are defined in Report-3 §3.2 and are required for the permission / audit model. See `README.md` §11 for the rationale.

**Invariants**

- Each user account may have **at most one** specialised staff profile (`WAREHOUSE_MANAGER` xor `WAREHOUSE_STAFF` xor `REPAIR_TECHNICIAN`).
- Every staff profile must link to an **active** user account.

## 8. Domain 7 — Audit & Cross-cutting

| Concern | How it is captured |
|---|---|
| Activity / audit logs | Background job `JOB-02` (Clean Up Old Audit Log Entries, default 90-day retention). |
| Authentication events | Login success / failure tracking; account lockout after 5 consecutive failures, 30-minute lockout. |
| Transaction traceability | Every `INVENTORY_TRANSACTION` records the responsible user, item, quantity, transaction type, timestamp. |
| Notifications | Background jobs: `JOB-03` Send Inventory Notifications, `JOB-04` Check Aging Inventory. |

## 9. Entity relationship summary

```
SUPPLIER ── supplies ──▶ INSTRUMENT ◀── produced by ── BRAND
                              │
                              ├── classified by ──▶ INSTRUMENT_TYPE
                              ├── stored in    ──▶ WAREHOUSE_LOCATION ── belongs to ──▶ WAREHOUSE
                              ├── has          ──▶ INVENTORY_TRANSACTION ── created by ──▶ WAREHOUSE_MANAGER
                              ├── has          ──▶ REPAIR_ORDER ── performed by ──▶ REPAIR_TECHNICIAN
                              │                  │
                              │                  ├── has ──▶ REPAIR_PART ── uses ──▶ SPARE_PART
                              │                  │
                              │                  └── has ──▶ QUALITY_CHECK
                              │
WAREHOUSE        ── contains ──▶ WAREHOUSE_LOCATION
WAREHOUSE_MANAGER ── creates/approves ──▶ INVENTORY_TRANSACTION
WAREHOUSE_STAFF   ── performs        ──▶ STOCKTAKE ── has ──▶ STOCKTAKE_DETAIL
USER              ── 1:1 ──▶ WAREHOUSE_MANAGER | WAREHOUSE_STAFF | REPAIR_TECHNICIAN
```

## 10. Domain ownership hints (for code organisation)

| Bounded context | Likely C# namespace root | Database schema |
|---|---|---|
| Master Data | `PianoBeauty.Domain.Entities` (Brand, InstrumentType, Warehouse, WarehouseLocation, Supplier) | `master` |
| Inventory | `PianoBeauty.Domain.Entities` (Instrument, InventoryTransaction) | `inventory` |
| Repair & Quality | `PianoBeauty.Domain.Entities` (RepairOrder, RepairPart, QualityCheck) | `repair` |
| Spare Part | `PianoBeauty.Domain.Entities` (SparePart) | `inventory` (shared) |
| Stocktake | `PianoBeauty.Domain.Entities` (Stocktake, StocktakeDetail) | `inventory` (shared) |
| Identity & Access | `PianoBeauty.Domain.Entities` (User, WarehouseManager, WarehouseStaff, RepairTechnician) | `identity` |
| Audit & Cross-cutting | (Background jobs, audit log entries — read-only across contexts) | `audit` |

> Final namespace / module boundaries are decisions for the implementation team. The above is a starting point consistent with the existing folder layout (`backend/PianoBeauty.Domain/Entities/`).
