# Report 1 - Project Introduction

# CAPSTONE PROJECT REPORT

Report 1 – Project Introduction

– Hanoi, Aug 2026 –

## Table of Contents

# I. Record of Changes

# II. Definition and Acronyms

# III. Project Introduction

# 1. Overview

## 1.1 Project Information

## 1.2 Project Purpose

## 1.3 Project Stakeholders

# 2. Product Background

# 3. Existing Solutions

## 3.1  [Solution Name 1]

## 3.2 Example - Workable (Enterprise ATS)

## 3.3  [Solution Name 3]

## 3.4 Example - Google Sheets + Google Forms

## 3.5 Section Summary

# 4. Proposed Solution

# 5. Project Scope & Limitations

## 5.1 Major Features

## 5.2 Limitations & Exclusions

# Change Log

| Date | A* | In charge | Change Description |
| --- | --- | --- | --- |
| 17/09/2026 | A |  |  |

*A - Added M - Modified D - Deleted

# Definition and Acronyms

| Acronym | Definition |
| --- | --- |
| PMIMS | PianoBeauty Musical Instrument Inventory Management System |

# I. Project Overview

# 1. Project Information

- English name: PianoBeauty Musical Instrument Inventory
- Vietnamese name: Hệ thống Quản lý Kho Nhạc cụ PianoBeauty
- Project code: PMIMS
- Group name: SEP490-G99
- Software type: Website
# 2. Project Purpose

The purpose of this project is to develop the PianoBeauty Musical Instrument Inventory Management System (PMIMS). PMIMS is designed as a web-based warehouse management system that centralizes the management of instruments and spare parts, while supporting the refurbishment lifecycle of used pianos from receiving and inspection to repair, quality inspection, and resale. The system also provides spare-part consumption tracking, FIFO-based inventory management, inventory aging monitoring, and reporting to improve inventory visibility and operational control. This document is intended to serve as a guideline for defining the project scope, major features, and intended goals for the implementation of the system.

# 3. Project Stakeholders

| Full Name | Role | Email | Mobile |
| --- | --- | --- | --- |
| Nguyen Thanh Tam | Lecturer | tamnt122@fe.edu.vn | 0337182784 |
| Nguyen Sy Hung | Leader | ngnsyhung@gmail.com | 0825455668 |
| Tran Cong Dinh | Member | trancongdinh094@gmail.com | 0328989421 |
| Dang Van Thai Anh | Member | anhdvthe186053@fpt.edu.vn | 0394240904 |
| Do Huy Hoang | Member | hoangdo171004@gmail.com | 0394855685 |
| Nguyen Van Nghia | Member | nvna2004@gmail.com | 0982312326 |

# II. Product Background

PianoBeauty is a musical instrument business specializing in piano and related musical instruments. In addition to purchasing and selling new instruments, PianoBeauty also receives used pianos from customers or other sources. These used instruments may require inspection, repair, replacement of components, cleaning, tuning, and refurbishment before being returned to inventory and sold again.

The current warehouse operation combines several different inventory flows:

- New instruments are received into the warehouse.
- Old instruments are received into the warehouse.
- Spare parts are taken from inventory and used during repair.
- Used instruments are refurbished and repaired for resale upon receipt of an order.
- Instruments and spare parts are issued from inventory for business operations.
The current process creates two major business problems:

Problem 1 – Revenue & Cost Leakage Caused by Inaccurate Spare-Part Consumption During Repairs

(sheet ChiPhiSuaChua, dòng 08/2026 — không đổi so với trước)

- Inflow & Refurbishment Volume: 45 đàn cũ nhận sửa chữa trong tháng 8; 36 đàn (80%) cần thay ít nhất 1 phụ tùng; trung bình ~3,94 phụ tùng/lần sửa.
- Discrepancy Frequency & Material Leakage: 4/36 đơn (11,1%) có chênh lệch giữa số phụ tùng dự kiến và ghi nhận thực tế; giá trị chênh lệch trung bình ~369.197 VNĐ/đơn.
- Direct Financial Loss: 4 × 369.197 ≈ 1.476.787 VNĐ/tháng.
- Financial & Accounting Implications: giá vốn sửa chữa bị ghi thấp hơn thực tế (lợi nhuận gộp bị thổi phồng trên sổ sách), đồng thời tồn kho phụ tùng "ảo" cao hơn thực tế trên kệ, gây thiếu hụt đột xuất khi vào cao điểm sửa chữa.
Problem 2 – Old Inventory Remains in Stock Because FIFO Is Not Systematically Enforced

(sheet TuoiTonKho, chốt 13/09/2026)

- Portfolio Breakdown (250 units): Hàng mới 110 đơn vị (44,0%), tồn kho trung bình ~49 ngày. Đàn cũ 140 đơn vị (56,0%), tồn kho trung bình ~131 ngày.
- Aging Distribution (140 đàn cũ):
- 0–60 ngày: 52 đơn vị (37,1%) — luân chuyển tốt
- 61–120 ngày: 32 đơn vị (22,9%) — chu kỳ chuẩn
- 121–180 ngày: 18 đơn vị (12,9%) — ngưỡng chậm luân chuyển
- > 180 ngày: 38 đơn vị (27,1%) — vượt ngưỡng mục tiêu (≤180 ngày)
- Capital Lockup & Aging Extremes: Đàn cũ tồn kho lâu nhất — Yamaha U3H, Serial #2109435, nhập kho 29/08/2025, đã tồn 380 ngày.
- Demonstration of FIFO Failure (Piano A vs. Piano B):
- Piano A (Yamaha U1M – Serial #3049182): nhập kho 20/02/2026, tồn 205 ngày, vị trí Bay A-02.
- Piano B (Yamaha U1M – Serial #3218744): nhập kho 06/07/2026, tồn 69 ngày, vị trí Bay A-02 (gần lối ra, khu trưng bày).
A FIFO-based inventory process can prioritize products that entered the warehouse earlier. This is also a standard inventory-management mechanism supported by established systems such as Odoo.

# III. Existing Solutions

# 1.  Google Sheets

Google Sheets is a cloud-based spreadsheet application commonly utilized by small businesses and warehouse teams as a lightweight, ad-hoc tracking tool. In this project, it is currently being used to record musical instrument inventory, stock in/out activities, and part replacements across multiple shared spreadsheets.

| Website / Link | https://sheets.google.com |
| --- | --- |
| Target Users | Warehouse keepers, repair technicians, and small business owners seeking low-cost, flexible data entry. |
| Core Features | Real-time multi-user editing, custom tabular data entry, basic formulas/calculations, and rudimentary filtering and sorting. |
| Strengths | Zero licensing cost, intuitive interface requiring minimal technical training, flexible schema (can add columns/rows instantly), and accessibility across any device. |
| Weaknesses | Data is fragmented and scattered across multiple files/tabs; lacks real-time relational data integrity; no automated audit trails; high risk of accidental data overwrite or deletion; lacks role-based access control (RBAC); does not natively support strict state transitions (e.g., from inspection to refurbishment). |
| GAP for this project | Google Sheets treats every record as static text rather than a unique physical instrument with a stateful lifecycle. As the inventory grows, managing complex refurbishment stages, tracking which specific spare parts are consumed for which individual piano, and maintaining an accurate FIFO queue becomes unmanageable and prone to human error. |

# 2. Odoo

Odoo is an open-source, modular ERP platform that provides mature warehouse management capabilities along with a dedicated Repairs application. It allows businesses to track stock movements using removal strategies like FIFO and manage repair orders by logging consumed, removed, or recycled spare parts.

| Website / Link | https://www.odoo.com |
| --- | --- |
| Target Users | Small-to-medium enterprises (SMEs) with dedicated warehouse managers, repair technicians, and administrative teams needing integrated supply chain tracking. |
| Core Features | Product and multi-location inventory management, stock receiving/issuing, lot/serial-number tracking, automated FIFO removal strategies, repair order management with spare-part consumption logging, and stock reporting. |
| Strengths | Highly mature and proven inventory mechanisms; robust FIFO stock rotation; seamless integration between spare parts consumption and stock balance; extensible modular architecture. |
| Weaknesses | High setup and maintenance complexity; expensive licensing and hosting costs for full-featured deployments; steep learning curve for non-technical warehouse workers; generic repair workflows that separate standard inventory items from repair orders rather than treating them as an end-to-end refurbishment lifecycle. |
| GAP for this project | Odoo is designed as a broad, generic ERP suite rather than a purpose-built system for used-piano refurbishment. It lacks a streamlined, single-flow pipeline covering Receiving -> Inspection -> Repair & Spare-Part Consumption -> Quality Inspection -> Refurbished Inventory -> Resale. Deploying Odoo introduces unnecessary functional bloat and configuration overhead without natively supporting each instrument as a continuously tracked, value-added asset throughout its transformation. |

# 3. Section Summary

Current spreadsheet-based management (Google Sheets) provides flexibility at zero cost but fails completely due to fragmented data, lack of role-based permissions, and high vulnerability to operational errors. On the other hand, comprehensive ERP platforms such as Odoo provide powerful inventory and FIFO logic, but they are overly complex, costly, and lack the specialized asset refurbishment lifecycle required by PianoBeauty. Neither solution delivers an affordable, streamlined, and dedicated workflow that combines instrument-level status tracking with precise spare-part consumption—which is the exact gap this proposed system is designed to bridge.

# IV. Proposed Solution

The PianoBeauty Instrument Warehouse Management System is a specialized, web-based internal management platform designed to replace the current fragmented, spreadsheet-based tracking process. It bridges the critical operational divide by tightly integrating standard inventory warehousing with a dedicated used-instrument refurbishment lifecycle and repair-part tracking mechanism. The solution directly closes the gaps identified in current alternatives: unlike rigid generic ERPs (such as Odoo) that require costly setup and treat repairs in isolation, and unlike Google Sheets which lacks data integrity, role-based security, and strict lifecycle states, this system establishes complete traceability from used-piano intake, inspection, and repair-part deduction through to quality inspection and FIFO-prioritized resale.

Every key stakeholder gains immediate, tangible benefits from this unified workflow. Warehouse Managers gain 100% centralized inventory visibility across aging thresholds, storage locations, and item conditions, eliminating manual data consolidation. Repair Technicians receive clear work orders and record material usage directly against specific instruments, eliminating paperwork and informal requests. Management gains actionable audit trails and variance reports that prevent cost leakage from untracked spare-part consumption and systematically flag abnormal part usage.

Building a dedicated internal web application is the right approach at the right time. PianoBeauty's growing inventory volume and aging stock (with over a quarter of used instruments exceeding 180 days) mean that human-dependent spreadsheets have reached their breaking point. Developing a focused internal system avoids recurring third-party ERP licensing fees, fits PianoBeauty’s exact refurbishment stages without software bloat, and provides the necessary operational foundation before inventory inaccuracies cause irreversible financial losses.

# V. Project Scope & Limitations

# 1. Major Features

Figure II-2 Feature Tree for PianoBeauty Musical Instrument Inventory Management Syste

| ID | Feature Name | Description | Addressed Gaps |
| --- | --- | --- | --- |
| F1.1 | Instrument Receiving | Allows warehouse staff to record incoming instruments, distinguish new vs. used/refurbishment units, capture receipt dates, serial numbers, source, condition, and initial valuation. | P1, P2 |
| F2 | Instrument Information & Status Management | Enables creating and managing comprehensive instrument master profiles, including category, model, specifications, and real-time operational status. | P1, P2 |
| F3 | Used-Instrument Lifecycle Management | Tracks used pianos through the lifecycle: Received -> Initial Inspection -> Condition Assessment -> Inspection Report -> In Stock -> Order Received -> Repair Assignment -> Under Repair -> Quality Inspection -> Ready for Resale -> Sold. Non-repairable instruments may be rejected during the initial assessment. | P1, P2 |
| F4 | Inventory Outbound & Transfer Management | Manages outbound issuing for sales or external servicing and tracks internal warehouse/bin transfers, ensuring accurate movement records. | P2 |
| F5 | Inventory Return & Transaction Tracking | Handles customer/repair inventory returns and logs every stock movement with timestamped audit trails to prevent unaccounted stock leakage. | P1, P2 |
| F6 | Repair Order Management | Generates and manages repair orders linked directly to specific used piano serial numbers, detailing required refurbishment work and assigned technicians. | P1 |
| F7 | Repair Process & Material Requirement Management | Manages end-to-end repair workflows and defines the Bill of Materials (BOM) / estimated spare parts (hammers, felts, strings, pedals) needed per repair order. | P1 |
| F8 | Repair & Quality Inspection Management | Manages multi-stage quality checkpoints before and after repair, verifying technical restoration quality prior to returning the unit to available sale stock. | P1 |
| F9 | Spare-Part Information & Inventory Management | Maintains master data for replacement components (specifications, minimum stock levels, unit costs) and monitors real-time spare-part inventory counts. | P1 |
| FE-10 | Spare-Part Consumption Management | Enforces systematic checkout and deduction of spare parts from inventory only against an approved repair requisition or repair task. | P1 |
| FE-11 | Repair-Based Consumption Tracking | Directly binds actual parts consumed to specific repair order transactions, recalculating accurate piano refurbishment costs and closing inventory discrepancies. | P1 |
| FE-12 | Abnormal Consumption Detection | Automatically flags discrepancies between estimated/standard spare parts and actual technician usage exceeding defined tolerance thresholds (e.g., >12% variances). | P1 |
| FE-13 | FIFO Inventory Management | Implements First-In, First-Out valuation and tracking logic across all stocked instruments based on warehouse receipt timestamp. | P2 |
| FE-14 | FIFO Issuing Recommendation | Automatically prioritizes and suggests the oldest qualifying instrument in stock when processing sales picks or dispatch orders to prevent inventory stagnation. | P2 |
| FE-15 | Inventory Age Calculation & Aging Classification | Calculates total days in warehouse per unit in real time and classifies instruments into aging buckets (e.g., <90 days, 90–180 days, >180 days). | P2 |
| FE-16 | Aging Alert & Monitoring | Generates automated notifications and alerts for items exceeding the target storage period (e.g., used pianos exceeding 180 days) to trigger marketing or promotional rotation. | P2 |
| FE-17 | Warehouse & Storage Location Management | Defines warehouse layouts, zones, aisles, racks, and specific bin storage locations for both instruments and delicate spare parts. | P1, P2 |
| FE-18 | Inventory Location Assignment & Movement Tracking | Directs items to designated storage locations upon intake and tracks physical relocations to ensure fast retrieval of older stock. | P2 |
| FE-19 | Inventory & Aging Dashboard | Provides real-time visual dashboards displaying stock levels, turnover velocity, aging distributions, and high-risk aging units. | P2 |
| FE-20 | Inventory & Stock Discrepancy Reports | Compiles periodic stock balance reports and variance analysis between system records and physical cycle counts. | P1, P2 |
| FE-21 | Repair & Spare-Part Reports | Produces analytical reports on spare-part consumption rates, unrecorded material loss trends, technician usage variance, and total repair restoration costs. | P1 |
| FE-22 | Inventory Adjustment & Reason Management | Facilitates authorized manual stock adjustments, write-offs, or reconciliations, requiring mandatory reason codes (e.g., damaged, lost, repair variance). | P1, P2 |
| FE-23 | Adjustment History & Audit Trail | Maintains an immutable log of all inventory adjustments, user actions, approvals, and system state transitions for auditing and accountability. | P1, P2 |

# 2. Limitations & Exclusions

| ID | Excluded Item | Reason |
| --- | --- | --- |
| LI-01 | Full Sales & CRM Management | The system focuses strictly on warehouse operations and status tracking (Ready for Sale, Reserved, Sold). Customer quotes, pipelines, invoices, and sales commissions are deferred to external CRM/sales tools. |
| LI-02 | Comprehensive Accounting & General Ledger | v1 records inventory values and repair material costs but does not replace full accounting software. Accounts payable, tax reporting, and general ledger workflows are outside the system boundary. |
| LI-03 | E-commerce Customer Portal | The solution is strictly an internal operational tool. Public-facing online catalogs and direct retail purchasing features are excluded from this release. |
| LI-04 | Automated Acoustic/Mechanical Piano Diagnosis | Technical assessment of piano conditions requires expert human evaluation. The system captures technician notes and diagnoses rather than automating acoustic/structural analysis. |
| LI-05 | AI-Based Repair Cost & Part Estimation | Cost calculations in v1 are determined directly from entered part lists and recorded labor/parts data. AI-assisted automated estimation is deferred until sufficient historical repair data is collected. |
| LI-06 | Multi-Company & Multi-Tenant Architecture | The system is custom-built specifically for PianoBeauty's single-business operational structure. Complex multi-subsidiary and conglomerate support is out of scope. |
| LI-07 | Direct Supplier ERP / API Integration | Vendor purchase orders and inbound shipment details will be entered manually by warehouse staff rather than via automated B2B API integrations in v1. |
| LI-08 | IoT, RFID, and Robotic Stock Detection | Stock tracking relies on barcode/web data entry by warehouse personnel. Hardware-heavy automation (RFID tunnels, automated picking robots) is excluded due to upfront cost and facility constraints. |
