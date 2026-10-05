# Product Vision — PMIMS (PianoBeauty Musical Instrument Inventory Management System)

> Canonical sources: `README.md`, `doc_raw/Report-1_Project Introduction.md`, `doc_raw/Report-3_Software Requirement Specification.md`, `doc_raw/Diagrams.json`.

## 1. Product name

| Field | Value |
|---|---|
| English name | PianoBeauty Musical Instrument Inventory Management System |
| Vietnamese name | Hệ thống Quản lý Kho Nhạc cụ PianoBeauty |
| Acronym (official) | **PMIMS** |
| Acronym (in source diagrams) | **PIWMS** (used in `Diagrams.json` Feature Tree / Architecture pages) |
| Project code | `PMIMS` |
| Group | `SEP490-G99` |
| Application type | Internal Web Application |
| Status | Capstone project |

> The two acronyms refer to the **same** system. This document uses **PMIMS** as the official name; **PIWMS** is mentioned only when referencing source diagrams.

## 2. Vision statement

Provide PianoBeauty with a **centralized, traceable, instrument-level warehouse management system** that replaces fragmented spreadsheet-based tracking with a single source of truth for new instruments, used pianos, spare parts, repairs, and quality inspections.

The system is designed around a **traceable instrument-level inventory lifecycle**, with particular emphasis on:

- used-piano refurbishment;
- spare-part consumption during repair;
- FIFO-based inventory issuing;
- inventory aging and slow-moving stock;
- warehouse / location tracking;
- inventory adjustment and auditability;
- operational and management reporting;
- role-based access control.

## 3. Business problems the system addresses

### 3.1 Problem 1 — Revenue & cost leakage from inaccurate spare-part consumption during repairs

Source: sheet `ChiPhiSuaChua` (snapshot 08/2026, unchanged).

| Metric | Value |
|---|---|
| Used pianos received for repair in August | 45 units |
| Required at least one spare part | 36 units (80 %) |
| Average spare parts per repair | ~3.94 |
| Repairs with discrepancy between expected and actual spare-part usage | 4 / 36 (11.1 %) |
| Average discrepancy value | ~369,197 VND / repair |
| Estimated monthly loss | ~1,476,787 VND |
| Additional impact | Repair cost-of-goods is understated, phantom spare-part stock is overstated, causing surprise stock-outs during peak repair periods. |

**System response.** Spare-part consumption is treated as a first-class inventory transaction that is bound directly to a specific repair order, with planned vs. actual comparison and tolerance-based abnormal-consumption detection (FE-12).

### 3.2 Problem 2 — Old inventory remains in stock because FIFO is not systematically enforced

Source: sheet `TuoiTonKho` (cut-off 13/09/2026).

| Bucket | Units | Share |
|---|---:|---:|
| New instruments (avg. 49 days in stock) | 110 | 44.0 % |
| Used pianos (avg. 131 days in stock) | 140 | 56.0 % |

| Used-piano aging bucket | Units | Share |
|---|---:|---:|
| 0 – 60 days (healthy rotation) | 52 | 37.1 % |
| 61 – 120 days (normal cycle) | 32 | 22.9 % |
| 121 – 180 days (slow-moving threshold) | 18 | 12.9 % |
| > 180 days (over threshold, target ≤ 180) | 38 | 27.1 % |

| Metric | Value |
|---|---|
| Capital locked in over-threshold units (~7,900,000 VND / unit, 38 units) | ~300,400,000 VND |
| Share of total inventory value | ~16.6 % |
| Oldest unit | Yamaha U3H, serial #2109435, received 29/08/2025, 380 days in stock |
| FIFO failure example | Piano A (Yamaha U1M #3049182, 205 days, Bay A-02) is consistently bypassed in favor of Piano B (Yamaha U1M #3218744, 69 days, Bay A-02) because Piano B is closer to the exit; staff pick whichever is closer. |

**System response.** FIFO recommendation at outbound (F5.2), automatic inventory-age calculation (F5.3), aging classification (F5.4), and aging alerts (F5.5) force oldest-qualifying-first issuing.

## 4. Target users

| Role | High-level responsibility |
|---|---|
| Admin | System administration: user accounts, roles, permissions, configuration, monitoring. |
| Business Owner | High-level dashboards, reports, purchase-proposal approval. |
| Warehouse Manager | Inventory control, adjustment approval, thresholds, repair assignment, operational reports. |
| Warehouse Staff | Receiving, inspection, stocktaking, discrepancy reporting. |
| Repair Technician | Diagnosis, repair execution, spare-part usage, status updates, quality inspection. |

Detailed responsibilities are in `specs/user-roles.md`.

## 5. In-scope inventory flows

- receiving new musical instruments;
- receiving used pianos;
- inspecting received instruments;
- storing instruments in warehouse locations;
- issuing and transferring inventory;
- repairing / refurbishing used pianos;
- consuming spare parts during repair;
- performing post-repair quality inspection;
- returning repaired instruments to saleable inventory;
- conducting stocktaking and inventory reconciliation;
- monitoring inventory aging and FIFO priority;
- generating operational and management reports.

## 6. Replacement / scope exclusions (v1)

The first release **does not** replace PianoBeauty's entire business system. Excluded from v1:

- full sales and CRM management;
- comprehensive accounting / general ledger;
- public e-commerce / customer portal;
- automated acoustic / mechanical piano diagnosis;
- AI-based repair-cost or spare-part estimation;
- multi-company / multi-tenant architecture;
- direct supplier ERP / API integration;
- IoT, RFID and robotic stock detection.

## 7. Success criteria (project objectives, from `Report-2_Project Management Plan.md`)

| # | Metric | Unit | Target |
|---|---|---|---|
| 1 | Effort usage | person-day | ≤ 240 |
| 2 | Review defects | defects | 0 critical defects open at each baseline |
| 3 | Unit-test defects | defects | 0 critical defects open at iteration exit |
| 4 | Integration-test defects | defects | 0 critical defects open at iteration exit |
| 5 | System-test defects | defects | 0 critical defects open at release |
| 6 | Acceptance-test defects | defects | 0 critical defects open at final acceptance |
| 7 | Timeliness | % | ≥ 90 % on-time deliverables |
| 8 | Requirement completeness | % | 100 % of approved requirements traced and tested |
| 9 | Critical NFR coverage | % | 100 % of critical performance and security NFRs verified |

## 8. Quality / NFR targets (from `Report-3` §IV)

| Operation | Target |
|---|---:|
| Standard page load | ≤ 2 s |
| Normal create / update acknowledgement | ≤ 2 s |
| Standard inventory search | ≤ 2 s |
| Standard report generation | ≤ 5 s |
| Inventory dashboard load | ≤ 3 s |
| Concurrent users | up to 50 |

| Usability metric | Target |
|---|---|
| Page navigation | ≤ 3 steps to any major function |
| Receiving transaction | ≤ 3 minutes after basic training |
| Basic training | ≤ 2 hours |

## 9. Constraints

- Schedule: 14 weeks (Stage 1 → Stage 6, three implementation iterations).
- Team: 5 student members + 1 supervisor (lecturer not counted in development capacity).
- Capacity: 80 % effective (20 % buffer for meetings, reviews, unplanned work).
- Browser: latest stable Chrome, Edge, and other modern browsers; desktop / laptop first.
- Hardware: barcode scanner allowed; RFID / robotic automation excluded.

## 10. Reference index

| Source | Used for |
|---|---|
| `README.md` | Project overview, goals, features, roles, architecture, NFR. |
| `doc_raw/Report-1_Project Introduction.md` | Business problems, proposed solution, scope, exclusions. |
| `doc_raw/Report-2_Project Management Plan.md` | Schedule, iterations, capacity, project objectives. |
| `doc_raw/Report-3_Software Requirement Specification.md` | Actors, use cases, permissions, business rules, system messages, NFR, background jobs, external APIs. |
| `doc_raw/Report-4_Software Design Specification.md` | Architecture components, package descriptions, design intent (template residue excluded). |
| `doc_raw/Diagrams.json` | Context, ERD, swimlane, feature tree, UC, screen flow, software architecture, package diagrams. |