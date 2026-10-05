# Report 3 - Software Requirement Specification

# CAPSTONE PROJECT REPORT

Report 3 – Software Requirement Specification

– Hanoi, Aug 2026 –

## Table of Contents

# Change Log

# Definition and Acronyms

# I. Overall Requirements

# 1. Context Diagram

# 2. Main Business Flow

## 2.1 Goods Receipt & Inspection Management (BF-01)

## 2.2 Used Musical Instrument Order Processing & Repair (BF-02)

## 2.3 Used Musical Instrument Order Processing & Repair (BF-03)

# 3. Conceptual Data Model

## 3.1 Entity Relationship Diagram

## 3.2 Entity Descriptions

## 3.3 Data Business Rules

# 4. User Requirements

## 4.1 Actors

## 4.2 Use Cases (UC)

## 4.3 Use Case Diagrams

## 4.4 Permission Matrix

# 5. System Functionalities

## 5.1 Screen Inventory

## 5.2 External API Inventory

## 5.3 Background Job Inventory

# II. Use Case Specifications

# 1. <<Feature Name1>>

## 1.1 UC Name1

## 1.2 Login System

## 1.3 UC Name2

# 2. Xyz Feature

# III. Functional Requirements

# 1. Feature Name1

## 1.1 HomePage

# 2. User Authentication

## 2.1 User Login

## 2.2 Forgot password

# 3. System Administration

## 3.1 manage user

## 3.2 Manage Item

## 3.3 Manage Auditlog

## 3.4 Manage ticket

## 3.5 Manager Assignment

## 3.6 Statistical overview

# 4. Repair technician

## 4.1 Report item

# 5. Background Job Inventory

## 5.1 Unlock Expired Locked Accounts (JOB-01)

## 5.2 Clean Up Old Audit Log Entries (JOB-02)

# 6. External API Inventory

## 6.1 HTTP Method: URL pattern (API-ID)

## 6.2 VnPay Webhook (API-02)

## 6.3 SePay Webhook (API-03)

# IV. Non-Functional Requirements

# 1. External Interfaces

# 2. Quality Attributes

## 2.1 Usability

## 2.2 Performance

## 2.3 Security

# V. Requirement Appendix

# 1. Business Rules

# 2. System Messages

# 3. Other Requirements

# Change Log

| Date | A* | In charge | Change Description |
| --- | --- | --- | --- |

*A - Added M - Modified D - Deleted

# Definition and Acronyms

| Acronym | Definition |
| --- | --- |
| … |  |

# I. Overall Requirements

# 1. Context Diagram

# 2. Main Business Flow

# 2.1 Goods Receipt & Inspection Management (BF-01)

Trigger: Warehouse Manager initiates goods receiving.

End condition: Goods are successfully stored in the warehouse, returned to the supplier, or marked as discarded/scrapped.

# 2.2 Used Musical Instrument Order Processing & Repair (BF-02)

Trigger: Warehouse Manager receives an order for used musical instruments.

End condition: The order is accepted after successful repair/inspection or the order is rejected.

# 2.3 Used Musical Instrument Order Processing & Repair (BF-03)

Trigger: Warehouse Manager receives an order for a used musical instrument that is currently in inventory.

End condition: The used instrument is recorded in inventory and is available for processing.

# 3. Conceptual Data Model

# 3.1 Entity Relationship Diagram

# 3.2 Entity Descriptions

Entity: BRAND

| Field | Value |
| --- | --- |
| Purpose | Master data of instrument manufacturers/producers referenced by all musical instruments in the warehouse. |
| Key business attributes | Brand ID (PK), brand name, country of origin, brand description, status (Active/Inactive) |
| Business identity | Brand ID is unique across the entire system. Brand name is unique across the entire system. |
| Status / lifecycle | Active (normal) · Inactive (discontinued - preserved for historical transactions) |

Entity:WAREHOUSE

| Field | Value |
| --- | --- |
| Purpose | A physical PianoBeauty warehouse facility that contains multiple storage locations. |
| Key business attributes | Warehouse ID (PK), warehouse name, address, manager name (informational), status (Active/Inactive) |
| Business identity | Warehouse ID is unique across the entire system. Warehouse name is unique across the entire system. |
| Status / lifecycle | Active (operational) · Inactive (closed - read-only, preserved for historical records) |

Entity: WAREHOUSE_LOCATION

| Field | Value |
| --- | --- |
| Purpose | A specific bin/zone/aisle/rack storage location inside a warehouse, used to track exactly where each instrument or spare part is physically stored. |
| Key business attributes | Location ID (PK), warehouse ID (FK → WAREHOUSE), zone code, aisle code, rack code, bin code, location code (composite), capacity (units), status (Active/Inactive) |
| Business identity | Location ID is unique. (Warehouse ID, location code) is unique - no two bins share the same code within the same warehouse. |
| Status / lifecycle | Active (available for storage) · Inactive (decommissioned - cannot receive new items, historical data preserved) |

Entity: SUPPLIER

| Field | Value |
| --- | --- |
| Purpose | External vendors or individual sellers from whom PianoBeauty purchases instruments or receives used pianos for refurbishment. |
| Key business attributes | Supplier ID (PK), supplier name, contact person, phone, email, address, supplier type (New-instrument vendor / Used-instrument source), status (Active/Inactive) |
| Business identity | Supplier ID is unique across the entire system. Supplier name is unique across the entire system. |
| Status / lifecycle | Active (current business partner) · Inactive (no longer used - retained for historical receipts) |

Entity: INSTRUMENT

| Field | Value |
| --- | --- |
| Purpose | A single, physical, traceable musical instrument owned by PianoBeauty. Each unit - whether brand-new, refurbished, or used awaiting refurbishment - has its own identity, status, valuation and lifecycle. |
| Key business attributes | Instrument ID (PK), serial number, instrument type ID (FK → INSTRUMENT_TYPE), brand ID (FK → BRAND), supplier ID (FK → SUPPLIER, nullable), warehouse ID (FK → WAREHOUSE), current location ID (FK → WAREHOUSE_LOCATION, nullable), purchase cost, estimated refurbishment cost (used only), current valuation, receipt date, condition note, instrument status, lifecycle status, created at, updated at |
| Business identity | Serial number is unique across the entire system (when present). Instrument ID is unique across the entire system. (Type, brand, serial) combination is unique when serial is missing. |
| Status / lifecycle | Instrument status: Available (in stock) · Reserved (allocated to an order) · Out-for-repair · Sold · Scrapped. Lifecycle status (only meaningful for used pianos): Received → Initial Inspection → Waiting for Repair → Under Repair → Quality Inspection → Ready for Resale → Sold (terminal) · Scrapped (terminal). Lifecycle status changes are one-way. |

Entity: INVENTORY_TRANSACTION

| Field | Value |
| --- | --- |
| Purpose | A timestamped stock movement record that logs every IN/OUT/Transfer/Adjustment action performed against a single INSTRUMENT. Provides full audit trail and powers FIFO and ageing calculations. |
| Key business attributes | Transaction ID (PK), instrument ID (FK → INSTRUMENT), warehouse manager ID (FK → WAREHOUSE_MANAGER), transaction type (Receipt / Outbound / Transfer In / Transfer Out / Adjustment / Return), from location ID (FK → WAREHOUSE_LOCATION, nullable), to location ID (FK → WAREHOUSE_LOCATION, nullable), quantity (default 1), reference document number, transaction date/timestamp, remarks |
| Business identity | Transaction ID is unique. Combination of (instrument ID, transaction type, transaction date) is unique for an individual instrument. |
| Status / lifecycle | All transactions are append-only - they cannot be edited or deleted once recorded. Reversals are recorded as new compensating transactions. |

Entity: REPAIR_ORDER

| Field | Value |
| --- | --- |
| Purpose | A work order created when a used piano needs refurbishment/repair. Links the INSTRUMENT, the assigned REPAIR_TECHNICIAN, the list of required REPAIR_PART items and the final QUALITY_CHECK. |
| Key business attributes | Repair order ID (PK), repair order code, instrument ID (FK → INSTRUMENT), repair technician ID (FK → REPAIR_TECHNICIAN), required completion date, actual completion date, diagnosis summary, total estimated cost, total actual cost, repair status |
| Business identity | Repair order ID is unique. Repair order code is unique across the entire system and follows a configurable prefix (e.g., RO-YYYYMM-####). |
| Status / lifecycle | Created → Diagnosis Recorded → Parts Assigned → In Progress → Awaiting Parts → Repair Completed → Quality Inspection → Approved (terminal, instrument moves to Ready for Resale) · Rejected (rework loop) · Cancelled (terminal). Status changes are one-way except Rejected → In Progress. |

Entity: REPAIR_PART

| Field | Value |
| --- | --- |
| Purpose | A line item on a REPAIR_ORDER describing the spare-part requirement (planned) or actual consumption (used) for one spare part against that repair order. This is the bridge between REPAIR_ORDER and SPARE_PART and is the backbone of abnormal-consumption detection (FE-12). |
| Key business attributes | Repair part ID (PK), repair order ID (FK → REPAIR_ORDER), spare part ID (FK → SPARE_PART), estimated quantity, actual quantity used, estimated unit cost, actual unit cost, variance flag (boolean), variance reason |
| Business identity | Repair part ID is unique. (Repair order ID, spare part ID) is unique - one line per spare part per repair order. |
| Status / lifecycle | Planned (created with estimated quantity) → Consumed (actual quantity recorded) → Flagged for Variance (if actual exceeds tolerance). Lines cannot be deleted once Consumed is reached - only superseded by an adjustment. |

Entity: QUALITY_CHECK

| Field | Value |
| --- | --- |
| Purpose | The final technical quality inspection record produced when a REPAIR_ORDER is completed. Captures whether the repaired instrument is approved for resale or sent back for rework. |
| Key business attributes | Quality check ID (PK), repair order ID (FK → REPAIR_ORDER), instrument ID (FK → INSTRUMENT), inspector ID (FK → REPAIR_TECHNICIAN who is acting as inspector), inspection date, result (Pass / Fail / Conditional), technical notes, photos reference (link only), follow-up actions |
| Business identity | Quality check ID is unique. Repair order ID is unique - each repair order has exactly one final quality check. |
| Status / lifecycle | Pending (created when repair is submitted) → Pass (approved, instrument moves to Ready for Resale) · Fail (sent back for rework, loop to Repair Order: Rejected status) · Conditional (approved with notes). Once finalised (Pass/Fail/Conditional), records are immutable. |

Entity: SPARE_PART

| Field | Value |
| --- | --- |
| Purpose | Master data for a replacement component used during piano repair (strings, hammers, felts, screws, pedals, electronic components, etc.). Each item has its own SKU and is tracked through IN/OUT transactions. |
| Key business attributes | Spare part ID (PK), SKU code, spare part name, category, unit of measure, minimum stock level, reorder point, standard unit cost, current quantity, primary location ID (FK → WAREHOUSE_LOCATION), status (Active/Inactive) |
| Business identity | Spare part ID is unique. SKU code is unique across the entire system. |
| Status / lifecycle | Active (available for issue) · Inactive (discontinued, retained for history). Current quantity is maintained via inventory transactions; never edited directly. |

Entity: REPAIR_TECHNICIAN

| Field | Value |
| --- | --- |
| Purpose | A staff profile of a repair technician who performs technical diagnosis, repair execution and final quality inspection. Specialized from the base User account. |
| Key business attributes | Technician ID (PK), user account ID (unique link to USER - 1:1), full name, skill level (Junior / Senior / Master), specialization area, daily task capacity, employment status (Active / Suspended / Terminated) |
| Business identity | Technician ID is unique. User account link is 1:1 - a user may have at most one technician profile, and a technician profile must belong to an active user account. |
| Status / lifecycle | Active (can be assigned new repair orders) · Suspended (cannot be assigned, existing orders must be reassigned) · Terminated (read-only, retained for history). |

Entity: WAREHOUSE_MANAGER

| Field | Value |
| --- | --- |
| Purpose | A staff profile of the warehouse supervisor responsible for creating inventory transactions, approving adjustments and assigning repair tasks. Specialized from the base User account. |
| Key business attributes | Manager ID (PK), user account ID (unique link to USER - 1:1), full name, assigned warehouse ID (FK → WAREHOUSE), approval limit (max value of single adjustment they can approve), employment status (Active / Suspended / Terminated) |
| Business identity | Manager ID is unique. User account link is 1:1 - a user may have at most one manager profile, and a manager profile must belong to an active user account. |
| Status / lifecycle | Active (can create transactions and approve adjustments) · Suspended (read-only pending review) · Terminated (historical record only). |

Entity: WAREHOUSE_STAFF

| Field | Value |
| --- | --- |
| Purpose | A staff profile of a warehouse operator responsible for receiving goods, performing initial inspection and conducting stocktake. Specialized from the base User account. |
| Key business attributes | Staff ID (PK), user account ID (unique link to USER - 1:1), full name, assigned warehouse ID (FK → WAREHOUSE), certification level, employment status (Active / Suspended / Terminated) |
| Business identity | Staff ID is unique. User account link is 1:1 - a user may have at most one staff profile, and a staff profile must belong to an active user account. |
| Status / lifecycle | Active (can perform receiving and stocktake) · Suspended (read-only) · Terminated (historical record only). |

Entity: STOCKTAKE

| Field | Value |
| --- | --- |
| Purpose | A periodic or ad-hoc physical counting session performed by a WAREHOUSE_STAFF to reconcile the system's instrument quantities against actual physical counts at a specific warehouse. |
| Key business attributes | Stocktake ID (PK), stocktake code, warehouse ID (FK → WAREHOUSE), performer staff ID (FK → WAREHOUSE_STAFF), start date, end date, scope (Full warehouse / Selected location), status (Planned / In Progress / Submitted / Reconciled / Closed), total variance value |
| Business identity | Stocktake ID is unique. Stocktake code is unique across the entire system. |
| Status / lifecycle | Planned → In Progress → Submitted (awaiting manager approval) → Reconciled (adjustments posted) → Closed (terminal). A stocktake cannot be reopened once Closed. |

Entity: STOCKTAKE_DETAIL

| Field | Value |
| --- | --- |
| Purpose | A single line item inside a STOCKTAKE recording the counted quantity and variance for one specific INSTRUMENT at a specific storage location. |
| Key business attributes | Stocktake detail ID (PK), stocktake ID (FK → STOCKTAKE), instrument ID (FK → INSTRUMENT), location ID (FK → WAREHOUSE_LOCATION), system quantity (at time of count), counted quantity, variance (counted - system), remarks |
| Business identity | Stocktake detail ID is unique. (Stocktake ID, instrument ID) is unique - one row per instrument per stocktake. |
| Status / lifecycle | Open (counted, variance unresolved) → Reconciled (variance posted as ADJUSTMENT transaction) · Accepted-No-Variance. Cannot be modified once the parent stocktake reaches Reconciled status. |

# 3.3 Data Business Rules

| Rule | Description | Enforced On |
| --- | --- | --- |
| Unique Serial Number | No two instruments may share the same serial number across the entire system. When an instrument lacks a serial number, the combination of (Instrument Type, Brand, System ID) must uniquely identify it. | Instrument creation and serial number update |
| Unique Warehouse Bin Location | No two storage bins may share the same location code within the same warehouse. A location code is unique per warehouse. | Warehouse location creation and modification |
| 1:1 Staff Profile Linkage | Each user account may be linked to at most one specialized staff profile (WAREHOUSE_MANAGER, WAREHOUSE_STAFF, or REPAIR_TECHNICIAN), and every staff profile must link to exactly one active base user account. | Staff profile creation and role assignment |
| Append-Only Inventory Transactions | Inventory transactions are immutable audit records that cannot be updated or deleted once posted. Any correction must be recorded as a new compensating adjustment transaction. | Transaction creation, modification, and deletion attempts |
| Direct Stock Adjustment Approval Limit | A WAREHOUSE_MANAGER can only approve stock adjustments up to their pre-assigned monetary approval limit. Discrepancies exceeding this value require higher-level escalation or business owner approval. | Stock adjustment approval |
| Lifecycle Progression Irreversibility | An instrument's lifecycle status transitions follow a one-way path (Received -> Initial Inspection -> Waiting for Repair -> Under Repair -> Quality Inspection -> Ready for Resale). Terminal states (Sold, Scrapped) can never be reopened. | Instrument lifecycle status update |
| Repair Rework Exception Loop | A REPAIR_ORDER follows forward-only status transitions except when a QUALITY_CHECK fails, which permits transitioning the order from Quality Inspection back to In Progress / Rejected for rework. | Quality check submission and repair order status update |
| Immutable Quality Inspection | Once a QUALITY_CHECK record has been submitted with a final verdict (Pass, Fail, or Conditional), it becomes permanent and read-only to maintain inspection integrity. | Quality check submission |
| Consumed Parts Immutability | Once spare parts on a REPAIR_ORDER are flagged as Consumed, the line item cannot be deleted. Any discrepancy or variance must be recorded with a documented variance reason. | Repair part update and deletion attempts |
| Permanent Stocktake Closure | Once a STOCKTAKE session transitions to Closed status and its associated discrepancy adjustments are posted, it cannot be reopened, edited, or deleted. | Stocktake status update and record editing |
| Archival Over Deletion | Master data entities (BRAND, SUPPLIER, WAREHOUSE, SPARE_PART) cannot be deleted if referenced by historical transactions or instruments; they must be transitioned to Inactive status instead. | Master data deletion attempts |

# 4. User Requirements

# 4.1 Actors

| # | Actor | Description |
| --- | --- | --- |
| 1 | User | General base actor representing any authenticated staff member with common account access, profile viewing, and basic instrument search/viewing rights. Specialized roles inherit from this actor |
| 2 | Warehouse Staff | Warehouse operational staff responsible for physically receiving shipments, performing initial goods inspection, running inventory stocktaking, and reporting discrepancies or damages |
| 3 | Warehouse Manager | Warehouse supervisor responsible for inventory control, setting thresholds, approving adjustments, assigning repair tasks, monitoring workflow, and generating purchase recommendations |
| 4 | Repair Technician | Technical staff responsible for inspecting damaged/returned instruments, diagnosing faults, performing repairs, logging parts/materials used, and updating maintenance statuses. |
| 5 | Business Owner | Executive stakeholder who oversees high-level business analytics, reviews overall inventory and repair performance, and approves or rejects inventory purchase proposals. |
| 6 | Admin | System administrator responsible for user account management, role assignments, password resets, system configuration, and monitoring system activities. |

# 4.2 Use Cases (UC)

## 4.2.1 FE1 — Instrument Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-01 | View Instrument List | FE1.1 Instrument Information Management | Display the list of instruments currently managed in the warehouse. |
| UC-02 | Search Instrument | FE1.1 Instrument Information Management | Search instruments by name, model, serial number, or other supported keywords. |
| UC-03 | Filter Instruments | FE1.1 Instrument Information Management | Filter instruments by category, condition, status, or warehouse location. |
| UC-04 | View Instrument Detail | FE1.1 Instrument Information Management | Display detailed information of a selected instrument. |
| UC-05 | Edit Instrument Information | FE1.1 Instrument Information Management | Update editable information of an existing instrument. |
| UC-06 | View Instrument History | FE1.2 Instrument History Management | Display the receiving, repair, adjustment, and status history of an instrument. |
| UC-07 | View Instrument Status | FE1.3 Instrument Status Management | Display the current operational and inventory status of an instrument. |
| UC-08 | View Instrument Repair Status | FE1.3 Instrument Status Management | Display the current repair progress of an instrument. |
| UC-09 | Update Instrument Status | FE1.3 Instrument Status Management | Change an instrument's status according to an authorized workflow transition. |

## 4.2.2 FE2 — Inventory Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-10 | View Inventory List | FE2.1 Inventory Management | Display current inventory records by warehouse or storage location. |
| UC-11 | Search Inventory | FE2.1 Inventory Management | Search inventory records using supported keywords and identifiers. |
| UC-12 | Filter Inventory | FE2.1 Inventory Management | Filter inventory by category, condition, status, or location. |
| UC-13 | View Inventory Detail | FE2.1 Inventory Management | Display detailed stock information for a selected inventory item. |
| UC-14 | View Warehouse Location | FE2.2 Warehouse Location Management | Display the warehouse location assigned to an inventory item. |
| UC-15 | Assign Warehouse Location | FE2.2 Warehouse Location Management | Assign an instrument or inventory item to a warehouse location. |
| UC-16 | Change Warehouse Location | FE2.2 Warehouse Location Management | Move an inventory item from one warehouse location to another. |
| UC-17 | View Stock Quantity | FE2.3 Stock Monitoring | Display the current quantity of inventory items. |
| UC-18 | Monitor Stock Level | FE2.3 Stock Monitoring | Compare current stock quantities against configured inventory thresholds. |

## 4.2.3 FE3 — Repair Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-19 | View Repair Order List | FE3.1 Repair Order Management | Display repair orders currently registered in the system. |
| UC-20 | View Repair Order Detail | FE3.1 Repair Order Management | Display detailed information of a selected repair order. |
| UC-21 | Create Repair Order | FE3.1 Repair Order Management | Create a repair order for an instrument requiring repair. |
| UC-22 | Assign Repair Task | FE3.1 Repair Order Management | Assign a repair task to a specific Repair Technician. |
| UC-23 | View Assigned Repair Tasks | FE3.1 Repair Order Management | Display repair tasks assigned to the logged-in technician. |
| UC-24 | Record Diagnosis | FE3.2 Repair Inspection Management | Record the technician's diagnosis and identified faults. |
| UC-25 | Record Repair Requirements | FE3.2 Repair Inspection Management | Record the technical requirements and operations required for repair. |
| UC-26 | Report Unrepairable Instrument | FE3.2 Repair Inspection Management | Report that an instrument cannot be economically or technically repaired. |
| UC-27 | Start Repair | FE3.3 Repair Process Management | Start execution of an assigned repair task. |
| UC-28 | Record Repair Details | FE3.3 Repair Process Management | Record technical operations and maintenance activities performed during repair. |
| UC-29 | Record Parts Used | FE3.4 Spare-Part Consumption Management | Record spare parts and materials consumed during repair. |
| UC-30 | Update Repair Status | FE3.3 Repair Process Management | Update the current status of an ongoing repair task. |
| UC-31 | Complete Repair | FE3.3 Repair Process Management | Mark the repair work as completed and submit the instrument for inspection. |
| UC-32 | View Repair Status | FE3.3 Repair Process Management | View the current status and progress of a repair order. |
| UC-33 | View Repair History | FE3.5 Repair History Management | Display historical repair records of an instrument. |
| UC-34 | Approve Repair Completion | FE3.6 Quality Inspection Management | Approve a completed repair after successful quality inspection. |
| UC-35 | Reject Repair Completion | FE3.6 Quality Inspection Management | Reject a completed repair when the instrument does not satisfy quality requirements. |
| UC-36 | Record Quality Inspection Result | FE3.6 Quality Inspection Management | Record the result of quality inspection after repair. |

## 4.2.4 FE4 — Spare-Part Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-37 | View Spare-Part List | View Spare-Part List | Display spare parts currently available in inventory. |
| UC-38 | Search Spare Part | View Spare-Part List | Search spare parts by name, code, category, or other supported criteria. |
| UC-39 | View Spare-Part Detail | View Spare-Part List | Display detailed information of a selected spare part. |
| UC-30 | Create Spare-Part Record | View Spare-Part List | Register a new spare part in the inventory. |
| UC-41 | Edit Spare-Part Information | View Spare-Part List | Update information of an existing spare part. |
| UC-42 | Set Minimum Stock Level | FE4.2 Spare-Part Inventory Management | Configure the minimum stock level for a spare part. |
| UC-43 | Set Reorder Point | FE4.2 Spare-Part Inventory Management | Configure the stock level that triggers replenishment recommendation. |
| UC-44 | View Spare-Part Stock Level | FE4.2 Spare-Part Inventory Management | Display current quantity and stock status of spare parts. |
| UC-45 | Record Spare-Part Receipt | FE4.3 Spare-Part Transaction Management | Record newly received spare parts into inventory. |
| UC-46 | Record Spare-Part Consumption | FE4.3 Spare-Part Transaction Management | Record spare parts consumed during repair activities. |
| UC-47 | View Spare-Part Consumption History | FE4.3 Spare-Part Transaction Management | Display historical consumption records of spare parts. |

## 4.2.5 FE5 — Purchase & Replenishment Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-48 | Generate Purchase Recommendation | FE5.1 Purchase Recommendation | Generate replenishment recommendations when stock reaches configured reorder conditions. |
| UC-49 | View Purchase Recommendations | FE5.1 Purchase Recommendation | Display generated purchase recommendations. |
| UC-50 | Review Purchase Recommendation | FE5.1 Purchase Recommendation | Review the items, quantities, and reasons included in a purchase recommendation. |
| UC-51 | Create Purchase Proposal | FE5.2 Purchase Proposal Management | Create a purchase proposal based on approved replenishment needs. |
| UC-52 | View Purchase Proposal | FE5.2 Purchase Proposal Management | Display details of a submitted purchase proposal. |
| UC-53 | Approve Purchase Proposal | FE5.3 Purchase Approval | Approve a purchase proposal for execution. |
| UC-54 | Reject Purchase Proposal | FE5.3 Purchase Approval | Reject a purchase proposal and record the rejection decision. |
| UC-55 | View Purchase History | FE5.4 Purchase History | Display historical purchase and replenishment records. |

## 4.2.6 FE6 — Receiving & Stock Adjustment Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-56 | View Receiving Records | FE6.1 Instrument Receiving | Display previous and current instrument receiving records. |
| UC-57 | Create Receiving Record | FE6.1 Instrument Receiving | Create a receiving record for an incoming instrument shipment. |
| UC-58 | Record Received Instrument | FE6.1 Instrument Receiving | Record individual instruments included in a receiving transaction. |
| UC-59 | Inspect Received Goods | FE6.2 Goods Inspection | Record the result of quantity and condition inspection for received goods. |
| UC-60 | Report Receiving Discrepancy | FE6.2 Goods Inspection | Report quantity, condition, or specification discrepancies discovered during receiving. |
| UC-61 | Conduct Stocktaking | FE6.3 Inventory Stocktaking | Record physical stock counts during inventory stocktaking. |
| UC-62 | Record Damaged Instrument | FE6.4 Stock Adjustment | Record instruments identified as damaged during stocktaking or inspection. |
| UC-63 | Record Lost Instrument | FE6.4 Stock Adjustment | Record instruments identified as missing from physical inventory. |
| UC-64 | Create Stock Adjustment | FE6.4 Stock Adjustment | Create an adjustment record to reconcile inventory discrepancies. |
| UC-65 | Review Inventory Discrepancy | FE6.5 Discrepancy Management | Review discrepancies identified during stocktaking. |
| UC-66 | Approve Stock Adjustment | FE6.5 Discrepancy Management | Approve an inventory adjustment submitted for reconciliation. |
| UC-67 | Reject Stock Adjustment | FE6.5 Discrepancy Management | Reject an inventory adjustment that does not satisfy validation requirements. |

## 4.2.7 FE7 — Dashboard & Reporting

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-68 | View Warehouse Dashboard | FE7.1 Inventory Dashboard | Display operational inventory and warehouse metrics. |
| UC-69 | View Inventory Overview | FE7.1 Inventory Dashboard | Display summarized inventory quantities, values, and distribution. |
| UC-70 | View Inventory Report | FE7.2 Inventory Reports | Display detailed inventory reports. |
| UC-71 | View Stock Movement Report | FE7.2 Inventory Reports | Display historical inventory receiving, movement, and adjustment activities. |
| UC-72 | View Low Stock Report | FE7.2 Inventory Reports | Display inventory items below configured stock thresholds. |
| UC-73 | View Repair Report | FE7.3 Repair Reports | Display aggregated repair activity and repair performance information. |
| UC-74 | View Repair Cost Report | FE7.3 Repair Reports | Display aggregated repair cost information. |
| UC-75 | View Repair Statistics | FE7.3 Repair Reports | Display repair throughput, turnaround time, and technician performance statistics. |
| UC-76 | View Business Dashboard | FE7.4 Business Dashboard | Display high-level business and inventory indicators for authorized management users. |
| UC-77 | Export Report | FE7.4 Business Dashboard | Export generated reports into supported external formats. |

## 4.2.8 FE8 — User, Role & Audit Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-78 | View User Accounts | FE8.1 User Account Management | Display registered system users and their account statuses. |
| UC-79 | Search User Account | FE8.1 User Account Management | Search user accounts using supported criteria. |
| UC-80 | Create User Account | FE8.1 User Account Management | Create a new user account for an authorized staff member. |
| UC-81 | Edit User Account | FE8.1 User Account Management | Update user profile and organizational information. |
| UC-82 | Reset User Password | FE8.1 User Account Management | Reset the password of an authorized user account. |
| UC-83 | Deactivate User Account | FE8.1 User Account Management | Deactivate an existing user account. |
| UC-84 | View Roles | FE8.2 Role Management | Display available system roles and their permission scopes. |
| UC-85 | Assign Role | FE8.2 Role Management | Assign an authorized role to a user account. |
| UC-86 | Update Role Permissions | FE8.2 Role Management | Configure permissions associated with an authorized role. |
| UC-87 | View User Activity | FE8.3 Audit Trail | Display user activity and security-related audit events. |
| UC-88 | Search Audit Log | FE8.3 Audit Trail | Search audit records using user, action, date, or event criteria. |

## 4.2.9 FE9 — Authentication & System Management

| ID | Use Case | Feature | Use Case Description |
| --- | --- | --- | --- |
| UC-89 | Login | FE9.1 Authentication Management | Authenticate a user using valid credentials. |
| UC-90 | Logout | FE9.1 Authentication Management | Terminate the current authenticated session. |
| UC-91 | View Profile | FE9.2 Personal Account Management | Display the authenticated user's profile information. |
| UC-92 | Change Password | FE9.2 Personal Account Management | Allow the authenticated user to change their password. |
| UC-93 | Configure Warehouse Parameters | FE9.3 System Configuration | Configure system parameters related to warehouse operations. |
| UC-94 | Configure Inventory Parameters | FE9.3 System Configuration | Configure system parameters related to inventory thresholds and policies. |
| UC-95 | View System Configuration | FE9.3 System Configuration | Display currently configured system parameters. |
| UC-96 | Monitor System Health | FE9.4 System Monitoring | Monitor application health, database connectivity, and system availability. |
| UC-97 | View System Error Logs | FE9.4 System Monitoring | Display system errors and technical events for authorized administrators. |
| UC-98 | Monitor System Performance | FE9.4 System Monitoring | Monitor system performance indicators such as response time and resource usage. |

# 4.3 Use Case Diagrams

## 4.3.1 UCs for FE1 — Instrument Management

## 4.3.2 UCs for FE2 — Inventory Management

## 4.3.3 UCs for FE3 — Repair Management

## 4.3.4 UCs for FE4 — Spare-Part Management

## 4.3.5 UCs for FE5 — Purchase & Replenishment Management

## 4.3.6 UCs for FE6 — Receiving & Stock Adjustment Management

## 4.3.7 UCs for FE7 — Dashboard & Reporting

## 4.3.8 UCs for FE8 — User, Role & Audit Management

## 4.3.9 UCs for FE9 — Authentication & System Management

# 4.4 Permission Matrix

Full = unrestricted  ·  Restricted = conditions apply (see footnotes)  ·  No = denied

| Entity | Action | Admin | Business Owner | Warehouse Manager | Warehouse Staff | Repair Technician |
| --- | --- | --- | --- | --- | --- | --- |
| User account | Create / Update / Deactivate | Full | No | No | No | No |
| User account | Assign Role / Reset Password | Full | No | No | No | No |
| User account | View Own Profile / Change Password | Full | Full | Full | Full | Full |
| System | Configuration & Monitoring | Full | No | No | No | No |
| System | View User Audit Activity | Full | No | No | No | No |
| Instrument Catalog | Search & View List/Details | Full | Full | Full | Full | Full |
| Instrument Inbound | Receive & Inspect Goods | No | No | Full | Full | No |
| Stocktaking | Conduct Audit & Report Adjustment | No | No | Full | Full | No |
| Stock Discrepancy | Approve Stock Adjustment | No | No | Full | No | No |
| Stock Thresholds | Set Minimum & Reorder Points | No | No | Full | No | No |
| Repair Tasks | Assign & Monitor Workflow | No | No | Full | No | No |
| Repair Execution | Diagnose, Log Parts & Update Status | No | No | No | No | Full |
| Repair Completion | Approve Repair Sign-off | No | No | Full | No | No |
| Purchase Proposal | Generate Recommendation | No | No | Full | No | No |
| Purchase Proposal | Approve / Reject Proposal | No | Full | No | No | No |
| Reports | View Operational Reports | No | Full | Full | No | No |
| Reports | View Business Dashboards & Overview | No | Full | No | No | No |
| Reports | Export Reports | No | Full | Full | No | No |

# 5. System Functionalities

[Provide functionality overview of software system]

# 5.1 Screen Inventory

## a. Screen Flow

[This part shows the system screens and the relationship among screens – see sample below]

## ScreenFlow

## b. Screen List

[Fill details of each screen into the table with the columns and sample data as below]

| # | Screen Name | Feature | Description |
| --- | --- | --- | --- |
| 1 | Sign In | Authentication | Allows any user to authenticate and reach their role-specific area of the system |
| 2 | Home Page | System Entry | Introduces the system and directs users to the login area. |
| 3 | Technician Dashboard | Repair Management | Allows technicians to view piano assignments, track repair progress, and report parts that need to be repaired or replaced. |
| 4 | Repair Parts Report | Repair Reporting | Allows technicians to record defective parts, priority level, quantity, notes, and save repair reports for each piano. |
| 5 | Repair Assignment | Task Assignment | Allows managers to select a piano, assign a technician, describe the repair task, set a deadline, and confirm the assignment. |
| 6 | Inventory Management | Asset Management | Allows managers to search and filter pianos, track their status, and select pianos for repair assignments. |
| 7 | Staff Management | Staff Management | Allows managers to view employee profiles, roles, areas of expertise, work status, and the number of pianos currently assigned to each employee. |
| 8 | Overview Dashboard | Management Analytics | Displays revenue, profit, expenses, inventory value, piano performance, and operational alerts. |
| 9 |  |  |  |

# 5.2 External API Inventory

[Fill details of each external API into the table with the columns and sample data as below]

| # | API Name | Calling Path | Description |
| --- | --- | --- | --- |
| 1 | Cloudinary Image Upload API | Piano Inventory System → Cloudinary | Allows the system to upload and store piano images on Cloudinary and return the image URL for storing in the system |
| 2 | Cloudinary Image Management API | Piano Inventory System → Cloudinary | Allows the system to manage stored piano images, including updating or deleting images when necessary |

# 5.3 Background Job Inventory

[Fill details of each background job into the table with the columns and sample data as below]

| # | Job Name | Group | Description |
| --- | --- | --- | --- |
| 1 | Send inventory notifications | Scheduled | Periodically sends notifications to authorized users about important inventory events such as aging inventory and abnormal spare-part consumption |
| 2 | Check Aging Inventory | Scheduled | Periodically checks piano inventory and identifies pianos that exceed the configured inventory aging threshold |

# II. Use Case Specifications

[Provide specifications for the use cases (UCs) those are covered in the system. The UCs are grouped by the system features and even sub features. You just need to provide UC specifications for UCs involving in the main workflows (business processes) or the complex ones. Other UCs (i.e CRUD or data-viewing UCs) are simple, and you just need to refer the descriptions in the Functional Requirement (part III) below)]

# 1. <<Feature Name1>>

# 1.1 UC Name1

| Primary Actors |  | Secondary Actors |  |
| --- | --- | --- | --- |
| Description |  |  |  |
| Preconditions |  |  |  |
| Normal Flow |  |  |  |
| Alternative Flows |  |  |  |
| Postconditions |  |  |  |

# Primary and Secondary Actors

An actor is a person or other entity external to the software system being specified who interacts with the system and performs use cases to accomplish tasks. Name the primary actor that will be initiating this UC and any other secondary actors who will participate in completing execution of the UC.

# Description

Provide a brief description of the reason for and outcome of this use case, or a high-level description of the sequence of actions and the outcome of executing the use case. The description can be in the form of a user story (As a <type of user>, I want <some goal> so that <some reasons>)

# Preconditions

List any activities that must take place, or any conditions that must be true, before the use case can be started.

# Normal Flow

Provide a description of the user actions and corresponding system responses that will take place during execution of the use case under normal, expected conditions.

# Alternative Flows

Describe below two information if any:

- Other successful usage scenarios that can take place within this use case. State the alternative flow, and describe any differences in the sequence of steps that take place.
- Any anticipated error conditions that could occur during execution of the use case and how the system is to respond to those conditions.
# Postconditions

- Describe the state of the system at the successful conclusion of the use case execution.
# 1.2 Login System

| Primary Actors | Customer | Secondary Actors | None |
| --- | --- | --- | --- |
| Description | As a user, I want to be able to log into the system so that I can use the system’s authenticated features and access my personalized account. |  |  |
| Preconditions | User account has been created & authorized |  |  |
| Normal Flow | Login SystemUser clicks Login button from the page header or accesses an authenticated feature (from a link or type the page URL directly into the address bar)System show the User Login screenUser types in the login details (email, password)User clicks the Login buttonSystem validates the login details (GBR-04, GBR-05)System allows user to accessSystem tracks user’s success login to the Activity LogSystem directs user to the Home Page (or the previous calling page if any) |  |  |
| Alternative Flows | Step 2.1_Google LoginUser clicks Google Login button to login system using Google accountSystem redirects the user to the Google’s Login screenUser types in the Google account details and chooses to loginGoogle validates user’s login information successfully and redirect him/her back to the systemReturn to step 5 of normal flow.Step 4_System can’t authenticate the userUser can’t be authenticated & get relevant error message in one of below casesHe/she leaves the Email and/or Password field blank (MSG10)Input Email or Password are incorrect (MSG09)Input Email/Password are correct but email has not been verified (MSG11)The user account is blocked / inactive (MSG12)If user inputs wrong logging-in details 5 times continuously, system will lock his/her account in 30 minutes (with relevant warning message - MSG13) |  |  |
| Postconditions | User logs in the system successfullyThe system tracked successful login into the Activity Log |  |  |

# 1.3 UC Name2

…

# 2. Xyz Feature

…

# III. Functional Requirements

[Provide descriptions about the system’s functions/screens. The screens are grouped by the system features, and even sub-features if needed, and you need to provide the screen layouts (mock-up screens) and relevant specifications if needed. Other functions (background jobs, external APIs) are provided in the last two sections (Background Job Inventory, External API Inventory)]

# 1. Feature Name1

# 1.1 HomePage

# 2. User Authentication

# 2.1 User Login

…

# 2.2 Forgot password

# 3. System Administration

# 3.1 manage user

This screen allows the Administrator to:

- View Setting List: view list of current master data.
- Filter Setting List: filter master data by data types, statuses
- Search Settings: enter keyword(s) to search master data by their names or values
- Sort Setting List: sort mater data list (ascending, descending) by clicking column headers
# On the screen, s/he can also

- Activate/Deactivate Setting: change status of a specific inactive/active master data
- Choose to go to the Setting Details screens for adding new or updating an existing master data by clicking the New Setting or Edit link.
# Field Description

| Field Name | Description |
| --- | --- |
| (1) | Initial values: all the active setting names with null or blank typeHover the mouse to show the field name: “Setting Type” |
| (2) | Initial values: All Statuses, Active, Inactive (default value “All Status”)Hover the mouse to show the field name: “Setting Status” |
| (3) | The change-status action is Activate or Deactivate depending on the current status of the relevant setting (Inactive or Active, respectively). |

# 3.2 Manage Item

# 3.3 Manage Auditlog

# 3.4 Manage ticket

# 3.5 Manager Assignment

# 3.6 Statistical overview

# 4. Repair technician

# 4.1 Report item

…

# 5. Background Job Inventory

# 5.1 Unlock Expired Locked Accounts (JOB-01)

Trigger: Scheduled — every 15 minutes

Purpose: Automatically unlocks accounts that were locked after failed sign-in attempts, once the lockout duration has elapsed

Processing steps:

- Find all accounts with status = Locked where the lockout timestamp is more than 10 minutes ago.
- For each account found: reset the failed sign-in count to zero, set status back to Active.
- Log the number of accounts unlocked in this run.
Failure behavior:

| Scenario | System behavior |
| --- | --- |
| Database unreachable | Job retries up to 3 times with 30-second intervals. If still failing, logs a critical error. Accounts remain locked until the next successful run. |
| No locked accounts found | Job completes immediately with no action — this is normal and expected. |

# 5.2 Clean Up Old Audit Log Entries (JOB-02)

Trigger: Scheduled — daily at 2:00 AM

Purpose: Removes audit log entries older than the configured retention period to prevent unbounded database growth.

Processing steps:

- Determine the configured log retention period (default: 90 days).
- Find all audit log entries with a timestamp older than the retention threshold.
- Delete the old entries in batches of up to 5,000 records per run — to avoid locking the database for an extended period.
- If records remain after one batch, schedule the next batch to run 5 minutes later rather than deleting everything at once.
- Log the total number of entries deleted and the number of batches processed.
Failure behavior:

| Scenario | System behavior |
| --- | --- |
| Database timeout during delete | Current batch rolled back. Job logs a warning. Tries again at the next scheduled time. No data corruption. |
| Retention period not configured | Job uses default of 90 days and logs a warning that the setting was not found. |

# 6. External API Inventory

# 6.1 HTTP Method: URL pattern (API-ID)

| URL | HTTP method: URL pattern |
| --- | --- |
| Purpose | Purpose in one plain-language sentence |
| Caller | Who the caller is (which external system) |
| Auth | Authentication requirement (yes/no + type) |

# 6.2 VnPay Webhook (API-02)

| URL | POST: /api/v1/commerce/payment/webhook/vnpay |
| --- | --- |
| Purpose | Receives payment confirmation (IPN) from VNPay; triggers access grant creation |
| Caller | VNPay payment gateway |
| Auth | HMAC-SHA512 signature validation |

# 6.3 SePay Webhook (API-03)

| URL | POST: /api/v1/commerce/payment/webhook/sepay |
| --- | --- |
| Purpose | Receives payment confirmation from SePay; triggers access grant creation |
| Caller | SePay payment gateway |
| Auth | HMAC signature validation |

# IV. Non-Functional Requirements

# 1. External Interfaces

The system shall provide interfaces for interaction with warehouse staff, warehouse managers, repair technicians, business owners, and external services required by the system.

| Interface | Description |
| --- | --- |
| Web User Interface | The system shall provide a web-based interface for users to perform warehouse, repair, inventory, reporting, and management operations according to their roles. |
| Email Service | The system shall be able to send email notifications for relevant system events, such as account-related notifications, inventory alerts, or other configured notifications. |
| File Upload Interface | The system shall allow authorized users to upload relevant documents or images associated with inventory items and repair records, where required. |
| Barcode/Code Input | The system shall support entering or scanning an instrument or spare-part identification code when recording inventory transactions. |
| Database Interface | The system shall communicate with the application database to store and retrieve user, instrument, spare-part, repair, inventory transaction, and audit information. |

# 2. Quality Attributes

# 2.1 Usability

| Requirement | Target | Condition |
| --- | --- | --- |
| Page navigation | Users can reach any major function within 3 navigation steps | Normal system operation |
| Common task completion | Warehouse staff can complete a normal receiving transaction within 3 minutes after basic training | Valid input and normal network conditions |
| Search | Users can search for an instrument or spare part using identification code, name, or relevant attributes | Database contains the requested record |
| Form validation | Required fields and invalid values are clearly indicated before submission | All data-entry forms |
| User feedback | Successful operations display a confirmation message and failed operations display an understandable error message | All create/update/delete transactions |
| Responsive interface | The interface shall remain usable on desktop and laptop screens commonly used by warehouse staff | Supported modern web browsers |
| Training | A normal user should be able to perform basic warehouse operations after no more than 2 hours of initial training | Basic system functions |

# 2.2 Performance

| Requirement | Target | Condition |
| --- | --- | --- |
| Page load time | Any standard page loads within 2 seconds | Up to 50 concurrent users |
| Form submission response | System acknowledges a normal create/update transaction within 2 seconds | Up to 50 concurrent users |
| Search response | Standard inventory searches return results within 2 seconds | Normal database load |
| Report generation | Standard inventory reports are generated within 5 seconds | Dataset within the expected project scope |
| Dashboard loading | Inventory dashboard loads within 3 seconds | Normal database load |
| Maximum simultaneous users | System remains functional for up to 50 simultaneous users | Single-server deployment |

# 2.3 Security

| Requirement | Description |
| --- | --- |
| Authentication required | All protected functions require the user to be authenticated before access. |
| Role-based access | Users may only access functions and data permitted by their assigned role. |
| Password protection | User passwords must not be stored in a readable form. |
| Account status | A deactivated account must not be allowed to access the system. |
| Unauthorized access | Users attempting to access functions outside their permissions must be denied access. |
| Data protection | Inventory, repair, spare-part, and business information shall only be accessible to authorized users. |
| Audit trail | Important inventory adjustments, stock movements, approvals, and relevant user actions shall be recorded for traceability. |
| Session security | An authenticated session shall expire after a defined period of inactivity. |
| Input validation | User-provided input shall be validated to prevent invalid or malicious data from being processed. |

# V. Requirement Appendix

# 1. Business Rules

| GBR-ID | Rule Statement | Applies To | Rationale | Enforced By |
| --- | --- | --- | --- | --- |
| GB-01 | Each instrument must have a unique identification/serial number within the system. | Instrument Management | Prevents duplicate instrument records and enables individual tracking. | System automatically when creating/updating an instrument |
| GB-02 | Every received instrument must have a recorded receiving date before it becomes part of inventory. | Instrument Receiving | Provides the basis for inventory tracking and FIFO. | System automatically during receiving |
| GB-03 | A used instrument must undergo initial inspection before entering the repair/refurbishment workflow. | Used Instrument Lifecycle | Ensures the instrument's condition is assessed before repair. | System automatically based on status transition |
| GB-04 | A used instrument requiring repair must have a repair order before entering the repair process. | Repair Management | Ensures every repair activity is traceable to a specific instrument. | System automatically |
| GB-05 | Spare parts used during repair must be recorded against the corresponding repair order. | Spare-Part Consumption | Prevents untracked spare-part consumption and inventory discrepancies. | System automatically when recording consumption |
| GB-06 | Actual spare-part consumption must not exceed available inventory quantity. | Spare-Part Inventory | Prevents negative stock quantities. | System automatically when issuing spare parts |
| GB-07 | Actual spare-part consumption that exceeds the configured tolerance against the estimated requirement must be flagged as abnormal. | Repair & Spare-Part Management | Helps identify unusual consumption and potential inventory leakage. | System automatically |
| GB-08 | A repaired instrument cannot become Ready for Resale until it passes the required quality inspection. | Used Instrument Lifecycle | Prevents unfinished or defective instruments from returning to saleable inventory. | System automatically through status transition |
| GB-09 | Inventory issuance should prioritize the oldest qualifying instrument according to FIFO. | Instrument Outbound | Prevents older instruments from remaining in inventory for excessive periods. | System automatically |
| GB-10 | Inventory age is calculated from the instrument's receiving date until the relevant outbound/ending event. | Inventory Aging | Enables accurate aging monitoring. | System automatically |
| GB-11 | Instruments exceeding the configured aging threshold must be identified and displayed as aging inventory. | Aging Monitoring | Helps management identify slow-moving inventory. | System automatically |
| GB-12 | Every inventory adjustment must have a valid reason recorded. | Inventory Adjustment | Ensures accountability and prevents unexplained stock changes. | System automatically |
| GB-13 | Only authorized users may approve or perform inventory adjustments according to their roles. | Inventory Adjustment | Protects inventory data integrity. | System automatically |
| GB-14 | Every stock movement must record the relevant item, quantity, transaction type, timestamp, and responsible user. | Inventory Transactions | Provides complete inventory traceability. | System automatically |
| GB-15 | A user may only perform operations permitted by their assigned role. | All Protected Functions | Prevents unauthorized business operations. | System automatically |
| GB-16 | Important inventory and repair transaction records must not be deleted without following the authorized business process. | Inventory & Repair Records | Preserves historical traceability. | System automatically |

# 2. System Messages

| # | Message Code | Message Type | Context | Content |
| --- | --- | --- | --- | --- |
| 1 | MSG01 | In line | No search result | No search results. |
| 2 | MSG02 | In red, under the text box | Required field is empty | The {field_name} field is required. |
| 3 | MSG03 | Toast | Instrument added successfully | Instrument added successfully. |
| 4 | MSG04 | Toast | Instrument information updated | Instrument information updated successfully. |
| 5 | MSG05 | Toast | Instrument received successfully | Instrument received successfully. |
| 6 | MSG06 | Toast | Inventory transaction completed | Inventory transaction completed successfully. |
| 7 | MSG07 | Toast | Repair order created | Repair order created successfully. |
| 8 | MSG08 | Toast | Spare-part consumption recorded | Spare-part consumption recorded successfully. |
| 9 | MSG09 | In red / Toast | Insufficient spare-part quantity | Insufficient spare-part quantity. |
| 10 | MSG10 | In red / Toast | Duplicate serial number | This serial number already exists. |
| 11 | MSG11 | In red / Toast | Invalid status transition | This status transition is not allowed. |
| 12 | MSG12 | Warning | Abnormal spare-part consumption | Actual spare-part consumption exceeds the allowed tolerance. |
| 13 | MSG13 | Warning | Aging inventory | This instrument has exceeded the configured inventory aging threshold. |
| 14 | MSG14 | Toast | Quality inspection passed | Quality inspection completed successfully. |
| 15 | MSG15 | In red / Toast | Quality inspection failed | Quality inspection failed. The instrument cannot be marked as Ready for Resale. |
| 16 | MSG16 | Toast | Inventory adjustment completed | Inventory adjustment completed successfully. |
| 17 | MSG17 | In red / Toast | Unauthorized action | You do not have permission to perform this action. |
| 18 | MSG18 | In red, under the text box | Input exceeds maximum length | Exceeds the maximum length of {max_length} characters. |
| 19 | MSG19 | In red / Toast | Invalid quantity | Quantity must be greater than zero. |
| 20 | MSG20 | Confirmation dialog | Delete/remove record | Are you sure you want to perform this action? |

# 3. Other Requirements

| Requirement ID | Requirement | Description |
| --- | --- | --- |
| OR-01 | Data consistency | Inventory quantities must remain consistent with recorded receiving, issuing, transfer, adjustment, and spare-part consumption transactions. |
| OR-02 | Auditability | The system shall maintain sufficient transaction history to identify who performed an important operation and when it occurred. |
| OR-03 | Backup | The system data shall be backed up periodically to reduce the risk of permanent data loss. |
| OR-04 | Data recovery | The system shall support restoring the database from a valid backup when data recovery is required. |
| OR-05 | Browser compatibility | The system shall support the latest stable versions of commonly used modern web browsers such as Google Chrome and Microsoft Edge. |
| OR-06 | Maintainability | The system shall be structured so that future developers can modify or extend individual business functions without requiring major changes to unrelated functions. |
| OR-07 | Scalability | The system should allow the number of instruments, spare parts, repair orders, and inventory transactions to increase without requiring fundamental changes to the business workflow. |
| OR-08 | Configurability | Configurable values such as inventory aging thresholds and abnormal consumption tolerance should be manageable by authorized users. |
| OR-09 | Transaction traceability | Each important inventory transaction shall be traceable to the responsible user, transaction type, affected item, quantity, and timestamp. |
| OR-10 | Error recovery | When a transaction fails, the system shall not leave partially updated inventory data. |
| OR-11 | Data export | Authorized users should be able to export selected inventory and reporting data into a commonly usable format such as CSV or Excel. |
| OR-12 | Notification | The system should notify authorized users about important events such as aging inventory and abnormal spare-part consumption. |
