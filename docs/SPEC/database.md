# PianoBeauty Database Design Specification

**Version:** 4.0
**System:** PianoBeauty Inventory Management System
**Database:** MySQL
**ORM:** Entity Framework Core
**Backend:** ASP.NET Core Web API
**Frontend:** React

---

# 1. Purpose

This document defines the database design specification for the PianoBeauty Inventory Management System.

The system is designed for managing the inventory and warehouse operations of PianoBeauty, with a focus on musical instruments such as pianos.

The system manages:

* New musical instruments.
* Used musical instruments.
* Individual instrument records.
* Instrument batches/lots.
* Brands and models.
* Serial numbers.
* Purchase prices.
* Repair-related costs for used instruments.
* Current inventory cost.
* Warehouse and storage locations.
* Inventory movements.
* Quality inspections.
* Repair processes.
* Repair parts and their costs.
* Inventory lifecycle history.
* Users, roles, and permissions.

The system does **NOT** manage sales operations.

---

# 2. Scope

## 2.1 Included

The database MUST support:

```text
Instrument Management
Batch Management
Supplier Management
Warehouse Management
Inventory Management
Inventory Movement
Used Instrument Inspection
Repair Management
Repair Part Management
Inventory Cost Management
User Management
Role and Permission Management
```

## 2.2 Excluded

The following are explicitly outside the system scope:

```text
Sales Order Management
Customer Management
Selling Price Management
Actual Sale Amount
Payment Management
Invoice Management
Revenue Management
```

The database MUST NOT contain sales-specific entities unless the project scope is explicitly changed.

---

# 3. Core Inventory Principle

PianoBeauty manages physical musical instruments individually.

Each physical instrument MUST have its own inventory record.

For example:

```text
YAMAHA U2H
│
├── Inventory #5114
│   └── Serial 2278357
│
├── Inventory #5272
│   └── Serial 2025624
│
└── Inventory #5341
    └── Serial 2728151
```

The system MUST NOT represent individual instruments only through a quantity field.

Each instrument has:

```text
instrument_id
inventory_number
```

and SHOULD have:

```text
serial_number
```

when available.

---

# 4. New vs Used Instruments

PianoBeauty manages two major inventory categories:

```text
NEW
USED
```

The distinction MUST be represented by the instrument's `condition`.

```text
condition = NEW
condition = USED
```

The cost calculation depends on this condition.

---

# 5. Inventory Cost Model

## 5.1 New Instrument

For a new instrument:

```text
Current Cost
= Purchase Price
```

Example:

```text
Purchase Price = 10,000,000 VND

Current Cost = 10,000,000 VND
```

No repair-part cost is added unless the business process explicitly requires it.

---

## 5.2 Used Instrument

For a used instrument:

```text
Current Cost
= Purchase Price
+ Total Repair Parts Cost
```

Example:

```text
Purchase Price             = 15,000,000
Repair Part A              =    500,000
Repair Part B              =    300,000
───────────────────────────────────────
Current Cost               = 15,800,000
```

The database MUST preserve both:

```text
purchase_price
current_cost_price
```

so the original acquisition cost is not lost.

---

# 6. Cost Fields

The `instruments` table MUST contain:

```text
purchase_price
current_cost_price
```

### `purchase_price`

The original price paid to acquire the instrument.

### `current_cost_price`

The current inventory cost after applicable repair-part costs have been added.

For a new instrument:

```text
current_cost_price = purchase_price
```

For a used instrument:

```text
current_cost_price
= purchase_price + repair parts cost
```

The system MUST NOT store selling price.

---

# 7. Cost Calculation Source of Truth

The authoritative components of inventory cost are:

```text
purchase_price
+
repair_parts.unit_cost × repair_parts.quantity
```

Therefore:

```text
current_cost_price
=
purchase_price
+
SUM(repair_parts.quantity × repair_parts.unit_cost)
```

for applicable completed repair work.

The application SHOULD calculate `current_cost_price` whenever repair-part costs affecting inventory cost are added, modified, or removed.

The system MUST NOT rely on manually entered totals when the detailed repair-part records are available.

---

# 8. Repair Cost Scope

The current business rule defines the post-repair cost as:

```text
Purchase Price
+
Cost of Parts Used for Repair
```

Therefore, the current inventory cost calculation does NOT include:

```text
Labor Cost
Technician Salary
Service Fee
Transportation Fee
Selling Cost
```

unless the business rules are explicitly expanded.

The database MAY later support additional cost components, but they MUST NOT be silently introduced.

---

# 9. Entity Overview

```text
Authentication
├── users
├── roles
└── permissions

Instrument Master Data
├── instrument_types
├── brands
└── instrument_models

Procurement / Receiving
├── suppliers
└── batches

Inventory
├── instruments
├── warehouses
├── warehouse_locations
└── inventory_transactions

Used Instrument Processing
├── inspections
├── inspection_items
├── repair_orders
├── repair_details
└── repair_parts
```

---

# 10. Entity Relationship Overview

```text
                     ┌──────────────────┐
                     │ instrument_types │
                     └────────┬─────────┘
                              │
                              │ 1:N
                              ▼
┌──────────────┐       ┌──────────────────┐
│    brands    │ 1:N ─►│ instrument_models│
└──────────────┘       └────────┬─────────┘
                                │
                                │ 1:N
                                ▼
                       ┌─────────────────┐
                       │   instruments   │
                       └────────┬────────┘
                                │
                ┌───────────────┼────────────────┐
                │               │                │
                ▼               ▼                ▼
        ┌────────────┐  ┌──────────────┐  ┌─────────────────────┐
        │ inspections│  │repair_orders │  │inventory_transactions│
        └─────┬──────┘  └──────┬───────┘  └─────────────────────┘
              │                │
              ▼                ▼
      inspection_items   repair_details
                                │
                                ▼
                          repair_parts


┌─────────────┐
│   batches   │
└──────┬──────┘
       │ 1:N
       ▼
┌─────────────┐
│ instruments │
└─────────────┘


┌─────────────┐
│  suppliers  │
└──────┬──────┘
       │ 1:N
       ▼
┌─────────────┐
│   batches   │
└─────────────┘


┌──────────────┐
│  warehouses  │
└──────┬───────┘
       │ 1:N
       ▼
┌────────────────────┐
│ warehouse_locations│
└─────────┬──────────┘
          │ 1:N
          ▼
     instruments
```

---

# 11. Table: users

Stores system users.

| Column          | Type         | Constraints      | Description    |
| --------------- | ------------ | ---------------- | -------------- |
| `user_id`       | BIGINT       | PK               | User ID        |
| `username`      | VARCHAR(100) | UNIQUE, NOT NULL | Login username |
| `email`         | VARCHAR(255) | UNIQUE           | Email          |
| `password_hash` | VARCHAR(255) | NOT NULL         | Password hash  |
| `full_name`     | VARCHAR(255) | NOT NULL         | Full name      |
| `phone`         | VARCHAR(30)  | NULL             | Phone          |
| `role_id`       | BIGINT       | FK, NOT NULL     | Role           |
| `is_active`     | BOOLEAN      | NOT NULL         | Account status |
| `created_at`    | DATETIME     | NOT NULL         | Creation time  |
| `updated_at`    | DATETIME     | NOT NULL         | Update time    |

---

# 12. Table: roles

Stores system roles.

Initial roles:

```text
ADMIN
WAREHOUSE_STAFF
WAREHOUSE_MANAGER
REPAIR_TECHNICIAN
BUSINESS_OWNER
```

| Column        | Type         | Constraints      |
| ------------- | ------------ | ---------------- |
| `role_id`     | BIGINT       | PK               |
| `role_code`   | VARCHAR(50)  | UNIQUE, NOT NULL |
| `role_name`   | VARCHAR(100) | UNIQUE, NOT NULL |
| `description` | VARCHAR(500) | NULL             |

---

# 13. Table: permissions

Stores fine-grained permissions.

Examples:

```text
inventory.view
inventory.receive
inventory.transfer
inventory.adjust

inspection.view
inspection.create
inspection.update

repair.view
repair.create
repair.update
repair.complete

user.manage
report.view
```

| Column            | Type         | Constraints      |
| ----------------- | ------------ | ---------------- |
| `permission_id`   | BIGINT       | PK               |
| `permission_code` | VARCHAR(100) | UNIQUE, NOT NULL |
| `permission_name` | VARCHAR(150) | NOT NULL         |
| `description`     | VARCHAR(500) | NULL             |

---

# 14. Table: instrument_types

Stores instrument classifications.

Examples:

```text
Piano điện cũ
Piano Upright cũ
Electone
```

| Column               | Type         | Constraints      |
| -------------------- | ------------ | ---------------- |
| `instrument_type_id` | BIGINT       | PK               |
| `type_code`          | VARCHAR(50)  | UNIQUE           |
| `type_name`          | VARCHAR(150) | UNIQUE, NOT NULL |
| `description`        | TEXT         | NULL             |
| `is_active`          | BOOLEAN      | NOT NULL         |
| `created_at`         | DATETIME     | NOT NULL         |
| `updated_at`         | DATETIME     | NOT NULL         |

---

# 15. Table: brands

Stores manufacturers/brands.

Examples:

```text
YAMAHA
KORG
KAWAI
ATLAS
ETERNA
VICTOR
STEINMEYER
BALLINDAMM
BERNSTEIN
```

| Column        | Type         | Constraints      |
| ------------- | ------------ | ---------------- |
| `brand_id`    | BIGINT       | PK               |
| `brand_code`  | VARCHAR(50)  | UNIQUE           |
| `brand_name`  | VARCHAR(150) | UNIQUE, NOT NULL |
| `description` | TEXT         | NULL             |
| `is_active`   | BOOLEAN      | NOT NULL         |
| `created_at`  | DATETIME     | NOT NULL         |
| `updated_at`  | DATETIME     | NOT NULL         |

---

# 16. Table: instrument_models

Stores instrument models.

| Column               | Type         | Constraints  |
| -------------------- | ------------ | ------------ |
| `model_id`           | BIGINT       | PK           |
| `brand_id`           | BIGINT       | FK, NOT NULL |
| `instrument_type_id` | BIGINT       | FK, NOT NULL |
| `model_name`         | VARCHAR(150) | NOT NULL     |
| `description`        | TEXT         | NULL         |
| `is_active`          | BOOLEAN      | NOT NULL     |
| `created_at`         | DATETIME     | NOT NULL     |
| `updated_at`         | DATETIME     | NOT NULL     |

Recommended unique constraint:

```text
(brand_id, model_name)
```

---

# 17. Table: suppliers

Stores suppliers or external sources of inventory.

| Column          | Type         | Constraints |
| --------------- | ------------ | ----------- |
| `supplier_id`   | BIGINT       | PK          |
| `supplier_code` | VARCHAR(50)  | UNIQUE      |
| `supplier_name` | VARCHAR(255) | NOT NULL    |
| `phone`         | VARCHAR(30)  | NULL        |
| `email`         | VARCHAR(255) | NULL        |
| `address`       | VARCHAR(500) | NULL        |
| `status`        | VARCHAR(30)  | NOT NULL    |
| `created_at`    | DATETIME     | NOT NULL    |
| `updated_at`    | DATETIME     | NOT NULL    |

Supplier records SHOULD be deactivated rather than physically deleted when referenced by historical records.

---

# 18. Table: batches

Represents an incoming inventory lot.

Examples:

```text
Ep 17
Ep 18
Ep 23
Ep 27
Ep 28
Ep 29
Ep 32
Ep 36

Takato 1
Takato 4
Takato 5
Takato 6
Takato 7

Hmn3
ĐN T5
```

| Column          | Type         | Constraints      | Description           |
| --------------- | ------------ | ---------------- | --------------------- |
| `batch_id`      | BIGINT       | PK               | Batch ID              |
| `batch_code`    | VARCHAR(100) | UNIQUE, NOT NULL | Lô hàng               |
| `source`        | VARCHAR(100) | NULL             | Source classification |
| `supplier_id`   | BIGINT       | FK, NULL         | Supplier              |
| `received_date` | DATETIME     | NULL             | Receiving date        |
| `notes`         | TEXT         | NULL             | Notes                 |
| `created_at`    | DATETIME     | NOT NULL         | Creation time         |
| `updated_at`    | DATETIME     | NOT NULL         | Update time           |

Current values such as:

```text
Epco
Takato
Hamana
ĐN
```

are initially represented through `source`.

If confirmed to be suppliers, they SHOULD be normalized through `supplier_id`.

---

# 19. Table: instruments

This is the central inventory entity.

Each record represents one physical instrument.

| Column               | Type          | Constraints      | Description               |
| -------------------- | ------------- | ---------------- | ------------------------- |
| `instrument_id`      | BIGINT        | PK               | Technical ID              |
| `inventory_number`   | VARCHAR(50)   | UNIQUE, NOT NULL | Internal inventory number |
| `batch_id`           | BIGINT        | FK, NULL         | Incoming batch            |
| `instrument_type_id` | BIGINT        | FK, NOT NULL     | Instrument type           |
| `model_id`           | BIGINT        | FK, NOT NULL     | Model                     |
| `serial_number`      | VARCHAR(100)  | UNIQUE, NULL     | Manufacturer serial       |
| `color`              | VARCHAR(100)  | NULL             | Color                     |
| `size`               | VARCHAR(50)   | NULL             | Size                      |
| `condition`          | VARCHAR(50)   | NOT NULL         | NEW / USED                |
| `purchase_price`     | DECIMAL(18,2) | NOT NULL         | Original purchase price   |
| `current_cost_price` | DECIMAL(18,2) | NOT NULL         | Current inventory cost    |
| `status`             | VARCHAR(50)   | NOT NULL         | Lifecycle status          |
| `warehouse_id`       | BIGINT        | FK, NULL         | Current warehouse         |
| `location_id`        | BIGINT        | FK, NULL         | Current location          |
| `notes`              | TEXT          | NULL             | Additional notes          |
| `created_at`         | DATETIME      | NOT NULL         | Creation time             |
| `updated_at`         | DATETIME      | NOT NULL         | Update time               |

The table MUST NOT contain:

```text
selling_price
actual_sale_amount
customer_id
payment_status
```

---

# 20. Purchase Price

`purchase_price` represents the original acquisition cost.

For example:

```text
Purchase Price = 15,000,000 VND
```

The value MUST remain unchanged after repair.

It represents the original acquisition event.

---

# 21. Current Cost Price

`current_cost_price` represents the current inventory cost.

For a new instrument:

```text
current_cost_price
=
purchase_price
```

For a used instrument:

```text
current_cost_price
=
purchase_price
+
total repair parts cost
```

Example:

```text
Purchase Price             15,000,000
Repair Parts Cost              800,000
──────────────────────────────────────
Current Cost Price          15,800,000
```

---

# 22. Repair Parts Cost

Repair-part costs MUST be stored as detailed records.

The system MUST NOT store only:

```text
repair_cost = 800000
```

without knowing how that amount was generated.

Instead:

```text
Repair Order
     │
     ▼
Repair Detail
     │
     ├── Part A × 2 × 100,000
     │
     ├── Part B × 1 × 300,000
     │
     └── Part C × 1 × 200,000
```

This provides traceability.

---

# 23. Table: repair_orders

Stores repair processes for used instruments.

Repair is part of the used-instrument inventory lifecycle.

| Column            | Type        | Constraints  |
| ----------------- | ----------- | ------------ |
| `repair_order_id` | BIGINT      | PK           |
| `instrument_id`   | BIGINT      | FK, NOT NULL |
| `technician_id`   | BIGINT      | FK, NOT NULL |
| `status`          | VARCHAR(50) | NOT NULL     |
| `start_date`      | DATETIME    | NULL         |
| `completion_date` | DATETIME    | NULL         |
| `notes`           | TEXT        | NULL         |
| `created_at`      | DATETIME    | NOT NULL     |
| `updated_at`      | DATETIME    | NOT NULL     |

Initial statuses:

```text
PENDING
IN_PROGRESS
COMPLETED
CANCELLED
```

---

# 24. Table: repair_details

Stores individual repair tasks.

| Column             | Type         | Constraints  |
| ------------------ | ------------ | ------------ |
| `repair_detail_id` | BIGINT       | PK           |
| `repair_order_id`  | BIGINT       | FK, NOT NULL |
| `repair_type`      | VARCHAR(100) | NULL         |
| `description`      | TEXT         | NOT NULL     |
| `status`           | VARCHAR(50)  | NOT NULL     |
| `notes`            | TEXT         | NULL         |
| `created_at`       | DATETIME     | NOT NULL     |
| `updated_at`       | DATETIME     | NOT NULL     |

Example:

```text
Repair Order
│
├── Repair keyboard
├── Repair pedal
├── Clean instrument
└── Tune instrument
```

---

# 25. Table: repair_parts

Stores parts/materials used during repair.

This table is required to calculate the additional cost of repairing used instruments.

| Column             | Type          | Constraints  | Description          |
| ------------------ | ------------- | ------------ | -------------------- |
| `repair_part_id`   | BIGINT        | PK           | Repair part ID       |
| `repair_detail_id` | BIGINT        | FK, NOT NULL | Repair detail        |
| `part_name`        | VARCHAR(255)  | NOT NULL     | Part name            |
| `quantity`         | DECIMAL(18,3) | NOT NULL     | Quantity used        |
| `unit_cost`        | DECIMAL(18,2) | NOT NULL     | Cost per unit        |
| `total_cost`       | DECIMAL(18,2) | NOT NULL     | Quantity × unit cost |
| `notes`            | TEXT          | NULL         | Notes                |
| `created_at`       | DATETIME      | NOT NULL     | Creation time        |
| `updated_at`       | DATETIME      | NOT NULL     | Update time          |

Formula:

```text
total_cost
=
quantity × unit_cost
```

The application MUST validate that the stored total is consistent with the quantity and unit cost.

---

# 26. Repair Part Cost Calculation

For a repair order:

```text
Repair Parts Cost
=
SUM(repair_parts.total_cost)
```

For an instrument:

```text
Total Repair Parts Cost
=
SUM(all applicable repair_parts.total_cost)
```

Then:

```text
Current Cost Price
=
Purchase Price
+
Total Repair Parts Cost
```

Example:

```text
Purchase Price
= 20,000,000

Repair #1
├── Part A = 500,000
└── Part B = 300,000

Repair #2
└── Part C = 200,000

Total Repair Parts Cost
= 1,000,000

Current Cost Price
= 21,000,000
```

---

# 27. Repair Cost and New Instruments

A new instrument normally does not require repair-part cost.

Therefore:

```text
condition = NEW
```

normally results in:

```text
current_cost_price = purchase_price
```

If repair records are created for a new instrument, the application MUST validate whether this is allowed by the business rules.

The AI MUST NOT automatically assume that all instruments can enter the repair workflow.

---

# 28. Table: warehouses

Stores physical warehouses.

| Column           | Type         | Constraints      |
| ---------------- | ------------ | ---------------- |
| `warehouse_id`   | BIGINT       | PK               |
| `warehouse_code` | VARCHAR(50)  | UNIQUE, NOT NULL |
| `warehouse_name` | VARCHAR(150) | NOT NULL         |
| `address`        | VARCHAR(500) | NULL             |
| `status`         | VARCHAR(30)  | NOT NULL         |
| `created_at`     | DATETIME     | NOT NULL         |
| `updated_at`     | DATETIME     | NOT NULL         |

---

# 29. Table: warehouse_locations

Stores physical locations inside warehouses.

| Column          | Type         | Constraints  |
| --------------- | ------------ | ------------ |
| `location_id`   | BIGINT       | PK           |
| `warehouse_id`  | BIGINT       | FK, NOT NULL |
| `location_code` | VARCHAR(50)  | NOT NULL     |
| `location_name` | VARCHAR(150) | NULL         |
| `description`   | VARCHAR(500) | NULL         |
| `is_active`     | BOOLEAN      | NOT NULL     |

Recommended unique constraint:

```text
(warehouse_id, location_code)
```

---

# 30. Table: inventory_transactions

Stores inventory movements.

| Column                     | Type        | Constraints  |
| -------------------------- | ----------- | ------------ |
| `inventory_transaction_id` | BIGINT      | PK           |
| `instrument_id`            | BIGINT      | FK, NOT NULL |
| `transaction_type`         | VARCHAR(50) | NOT NULL     |
| `from_warehouse_id`        | BIGINT      | FK, NULL     |
| `from_location_id`         | BIGINT      | FK, NULL     |
| `to_warehouse_id`          | BIGINT      | FK, NULL     |
| `to_location_id`           | BIGINT      | FK, NULL     |
| `reference_type`           | VARCHAR(50) | NULL         |
| `reference_id`             | BIGINT      | NULL         |
| `performed_by`             | BIGINT      | FK, NOT NULL |
| `transaction_date`         | DATETIME    | NOT NULL     |
| `notes`                    | TEXT        | NULL         |

Initial transaction types:

```text
RECEIVE
TRANSFER
ADJUST
RETURN
DISPOSAL
```

Sales transactions are outside the current scope.

---

# 31. Table: inspections

Stores quality inspection records.

| Column            | Type        | Constraints  |
| ----------------- | ----------- | ------------ |
| `inspection_id`   | BIGINT      | PK           |
| `instrument_id`   | BIGINT      | FK, NOT NULL |
| `inspector_id`    | BIGINT      | FK, NOT NULL |
| `inspection_type` | VARCHAR(50) | NOT NULL     |
| `result`          | VARCHAR(30) | NOT NULL     |
| `inspection_date` | DATETIME    | NOT NULL     |
| `notes`           | TEXT        | NULL         |
| `created_at`      | DATETIME    | NOT NULL     |

Possible results:

```text
PASSED
FAILED
```

---

# 32. Table: inspection_items

Stores detailed inspection criteria.

| Column               | Type         | Constraints  |
| -------------------- | ------------ | ------------ |
| `inspection_item_id` | BIGINT       | PK           |
| `inspection_id`      | BIGINT       | FK, NOT NULL |
| `criterion`          | VARCHAR(255) | NOT NULL     |
| `result`             | VARCHAR(30)  | NOT NULL     |
| `notes`              | TEXT         | NULL         |

Example:

```text
Inspection
│
├── Keyboard → PASSED
├── Speaker → PASSED
├── Pedal → FAILED
├── Exterior → PASSED
└── Power → PASSED
```

---

# 33. Used Instrument Lifecycle

The database MUST support:

```text
Used Instrument Received
          │
          ▼
Inspection Required
          │
          ▼
Inspection
      ┌───┴───┐
      │       │
   PASSED   FAILED
      │       │
      │       ▼
      │     Repair
      │       │
      │       ▼
      │  Repair Completed
      │       │
      │       ▼
      │  Re-inspection
      │       │
      └───┬───┘
          ▼
   Ready for Stock
          │
          ▼
       In Stock
```

---

# 34. Cost Update During Used Instrument Lifecycle

When repair is completed:

```text
Repair Parts
     │
     ▼
Calculate Total Parts Cost
     │
     ▼
Recalculate Current Cost Price
     │
     ▼
Update Instrument
```

Example:

```text
Purchase Price
= 12,000,000

Before Repair:
Current Cost
= 12,000,000

Repair Parts:
= 1,500,000

After Repair:
Current Cost
= 13,500,000
```

The original `purchase_price` remains:

```text
12,000,000
```

---

# 35. Multiple Repairs

An instrument MAY have multiple repair orders.

Example:

```text
Instrument
│
├── Repair Order #1
│   ├── Part A = 500,000
│   └── Part B = 300,000
│
└── Repair Order #2
    └── Part C = 200,000
```

Total repair-part cost:

```text
500,000
+ 300,000
+ 200,000
= 1,000,000
```

Current cost:

```text
purchase_price + 1,000,000
```

All repair history MUST remain available.

---

# 36. Current State vs Historical Data

Current state:

```text
instruments.status
instruments.warehouse_id
instruments.location_id
instruments.current_cost_price
```

Historical records:

```text
inventory_transactions
inspections
repair_orders
repair_details
repair_parts
```

The current cost MUST represent the current calculated inventory cost, while repair-part records provide the historical basis for that cost.

---

# 37. Existing Spreadsheet Mapping

The existing inventory spreadsheet contains:

```text
Ư
Loại
STT
Lô hàng
MAKER
MODEL
SERIAL
Màu
Giá Bán
Size
Tình trạng
Giá Vốn
Tiền bán
Khách hàng
Trạng thái
```

Mapping:

| Spreadsheet  | Database                                       | Action                                 |
| ------------ | ---------------------------------------------- | -------------------------------------- |
| `Ư`          | `batches.source`                               | Keep                                   |
| `Loại`       | `instrument_types`                             | Keep                                   |
| `STT`        | `instruments.inventory_number`                 | Keep                                   |
| `Lô hàng`    | `batches.batch_code`                           | Keep                                   |
| `MAKER`      | `brands`                                       | Keep                                   |
| `MODEL`      | `instrument_models`                            | Keep                                   |
| `SERIAL`     | `instruments.serial_number`                    | Keep                                   |
| `Màu`        | `instruments.color`                            | Keep                                   |
| `Giá Bán`    | —                                              | **Exclude**                            |
| `Size`       | `instruments.size`                             | Keep                                   |
| `Tình trạng` | —                                              | **Exclude if it means payment status** |
| `Giá Vốn`    | `instruments.purchase_price`                   | Keep                                   |
| `Tiền bán`   | —                                              | **Exclude**                            |
| `Khách hàng` | —                                              | **Exclude**                            |
| `Trạng thái` | `instruments.status` / separate business field | Keep after validation                  |

---

# 38. Existing `Giá Vốn` Interpretation

The spreadsheet's:

```text
Giá Vốn
```

represents the initial acquisition/purchase cost.

It SHOULD be mapped to:

```text
purchase_price
```

The system then calculates:

```text
current_cost_price
```

for used instruments after repair parts have been recorded.

The original purchase price MUST NOT be overwritten by repair costs.

---

# 39. Existing `Tình trạng` Field

The existing spreadsheet contains values such as:

```text
Đã thu tiền
```

This is not a physical instrument condition.

Therefore, this field MUST NOT be mapped to:

```text
instruments.condition
```

If the source value represents payment status, it MUST remain outside the PianoBeauty inventory database.

Physical condition is represented by:

```text
NEW
USED
```

unless the business defines additional condition categories.

---

# 40. Existing `Trạng thái` Field

The existing spreadsheet contains values such as:

```text
Nguyên Kiện
nguyên kiện
```

The exact business meaning MUST be confirmed before creating a dedicated enum.

The system MUST NOT automatically interpret it as:

```text
IN_STOCK
USED
NEW
REPAIR_REQUIRED
```

without business confirmation.

---

# 41. NULL Handling

Missing information MUST be stored as `NULL`.

Examples:

```text
serial_number = NULL
color = NULL
size = NULL
```

The system MUST NOT replace missing values with:

```text
0
N/A
Unknown
-
```

unless explicitly required.

---

# 42. Monetary Data

All monetary values MUST use:

```text
DECIMAL(18,2)
```

Applicable fields:

```text
instruments.purchase_price
instruments.current_cost_price
repair_parts.unit_cost
repair_parts.total_cost
```

The database MUST NOT use `FLOAT` or `DOUBLE` for monetary values.

Currency:

```text
VND
```

unless multi-currency support is introduced.

---

# 43. Quantity Data

Repair-part quantities SHOULD use:

```text
DECIMAL(18,3)
```

instead of integer-only quantities because some materials may potentially be measured in fractional units.

For parts that are always discrete pieces, the application MAY restrict quantity to whole numbers.

---

# 44. Character Encoding

The database MUST support Vietnamese text.

Recommended MySQL configuration:

```text
utf8mb4
```

Examples:

```text
Âm nhạc Đô thăng
Piano điện cũ
Piano Upright cũ
Nguyên kiện
```

MUST be stored correctly.

---

# 45. Indexing

The following fields SHOULD be indexed:

```text
instruments.inventory_number
instruments.serial_number
instruments.status
instruments.condition
instruments.model_id
instruments.batch_id
instruments.instrument_type_id
instruments.warehouse_id
instruments.location_id

instrument_models.brand_id
instrument_models.instrument_type_id

batches.batch_code
batches.supplier_id

inventory_transactions.instrument_id
inventory_transactions.transaction_date
inventory_transactions.transaction_type

inspections.instrument_id
inspections.inspection_date

repair_orders.instrument_id
repair_orders.status

repair_details.repair_order_id

repair_parts.repair_detail_id
```

---

# 46. Foreign Key Relationships

```text
users.role_id
    → roles.role_id

instrument_models.brand_id
    → brands.brand_id

instrument_models.instrument_type_id
    → instrument_types.instrument_type_id

batches.supplier_id
    → suppliers.supplier_id

instruments.batch_id
    → batches.batch_id

instruments.model_id
    → instrument_models.model_id

instruments.instrument_type_id
    → instrument_types.instrument_type_id

instruments.warehouse_id
    → warehouses.warehouse_id

instruments.location_id
    → warehouse_locations.location_id

warehouse_locations.warehouse_id
    → warehouses.warehouse_id

inventory_transactions.instrument_id
    → instruments.instrument_id

inventory_transactions.performed_by
    → users.user_id

inspections.instrument_id
    → instruments.instrument_id

inspections.inspector_id
    → users.user_id

inspection_items.inspection_id
    → inspections.inspection_id

repair_orders.instrument_id
    → instruments.instrument_id

repair_orders.technician_id
    → users.user_id

repair_details.repair_order_id
    → repair_orders.repair_order_id

repair_parts.repair_detail_id
    → repair_details.repair_detail_id
```

---

# 47. Delete Rules

Historical data MUST NOT be physically deleted.

The following records MUST be preserved:

```text
inventory_transactions
inspections
inspection_items
repair_orders
repair_details
repair_parts
```

Master data SHOULD use `is_active` instead of physical deletion when historical references exist.

The AI MUST NOT automatically configure cascading deletion that can remove historical inventory information.

---

# 48. Database Transactions

Operations affecting multiple related records MUST use transactions.

## Receiving

```text
BEGIN TRANSACTION

Create Instrument
       ↓
Set Initial Status
       ↓
Create Inventory Transaction

COMMIT
```

## Completing Repair

```text
BEGIN TRANSACTION

Update Repair Order
       ↓
Calculate Repair Parts Cost
       ↓
Update Current Cost Price
       ↓
Update Instrument Status

COMMIT
```

If any required operation fails:

```text
ROLLBACK
```

---

# 49. EF Core Structure

Database implementation MUST be located at:

```text
backend/PianoBeauty.Infrastructure/Persistence/
```

Recommended:

```text
Persistence/
│
├── PianoBeautyDbContext.cs
│
├── Configurations/
│   ├── UserConfiguration.cs
│   ├── RoleConfiguration.cs
│   ├── PermissionConfiguration.cs
│   ├── InstrumentTypeConfiguration.cs
│   ├── BrandConfiguration.cs
│   ├── InstrumentModelConfiguration.cs
│   ├── SupplierConfiguration.cs
│   ├── BatchConfiguration.cs
│   ├── InstrumentConfiguration.cs
│   ├── WarehouseConfiguration.cs
│   ├── WarehouseLocationConfiguration.cs
│   ├── InventoryTransactionConfiguration.cs
│   ├── InspectionConfiguration.cs
│   ├── InspectionItemConfiguration.cs
│   ├── RepairOrderConfiguration.cs
│   ├── RepairDetailConfiguration.cs
│   └── RepairPartConfiguration.cs
│
└── Migrations/
```

Each entity SHOULD have a dedicated:

```csharp
IEntityTypeConfiguration<TEntity>
```

implementation.

---

# 50. Migration Rules

All schema changes MUST use EF Core migrations.

Already-applied migrations MUST NOT be modified.

Correct workflow:

```text
Existing Migration
       ↓
Modify Entity
       ↓
Create New Migration
       ↓
Review Migration
       ↓
Apply Migration
```

Example:

```text
InitialCreate
AddInventoryEntities
AddInspectionWorkflow
AddRepairWorkflow
AddRepairParts
AddWarehouseLocations
```

---

# 51. Seed Data

Initial reference data SHOULD include:

## Roles

```text
ADMIN
WAREHOUSE_STAFF
WAREHOUSE_MANAGER
REPAIR_TECHNICIAN
BUSINESS_OWNER
```

## Instrument Types

```text
Piano điện cũ
Piano Upright cũ
Electone
```

## Brands

```text
YAMAHA
KORG
KAWAI
ATLAS
ETERNA
VICTOR
STEINMEYER
BALLINDAMM
BERNSTEIN
```

Seed data MUST NOT contain production passwords or secrets.

---

# 52. Data Import

The existing Excel data MAY be imported.

Recommended process:

```text
Excel
  │
  ▼
Validate Data
  │
  ▼
Normalize Instrument Type
  │
  ▼
Normalize Brand
  │
  ▼
Normalize Model
  │
  ▼
Create Batch
  │
  ▼
Create Instrument
  │
  ▼
Create Initial Inventory Transaction
```

Sales-related fields MUST NOT be imported:

```text
Giá Bán
Tiền bán
Khách hàng
Tình trạng = Đã thu tiền
```

---

# 53. Data Normalization

Repeated master data SHOULD be normalized.

Example:

```text
YAMAHA
YAMAHA
KORG
KORG
KAWAI
```

becomes:

```text
brands
├── YAMAHA
├── KORG
└── KAWAI
```

Models reference the appropriate brand.

Similarly, repeated batch and supplier information SHOULD be normalized.

---

# 54. Important Domain Distinctions

The implementation MUST preserve:

```text
Brand
≠ Model

Model
≠ Individual Instrument

Inventory Number
≠ Serial Number

Condition
≠ Lifecycle Status

Purchase Price
≠ Current Cost Price

Batch
≠ Supplier

Repair Order
≠ Repair Detail

Repair Detail
≠ Repair Part

Current State
≠ Historical Record
```

The system MUST NOT introduce:

```text
Selling Price
Actual Sale Amount
Customer
Payment
Invoice
Revenue
```

into the inventory domain.

---

# 55. Example: New Instrument

```text
Instrument
────────────────────────────
Condition:
NEW

Purchase Price:
10,000,000

Repair Parts:
0

Current Cost:
10,000,000
```

Formula:

```text
current_cost_price
=
purchase_price
```

---

# 56. Example: Used Instrument

```text
Instrument
────────────────────────────
Condition:
USED

Purchase Price:
15,000,000
```

Repair:

```text
Part A
Quantity: 2
Unit Cost: 200,000
Total: 400,000

Part B
Quantity: 1
Unit Cost: 500,000
Total: 500,000
```

Total repair parts cost:

```text
900,000
```

Current cost:

```text
15,000,000
+
900,000
=
15,900,000
```

Database state:

```text
purchase_price      = 15,000,000
current_cost_price  = 15,900,000
```

---

# 57. AI Database Development Rules

When implementing or modifying the database, the AI MUST:

1. Read `docs/SPEC/README.md`.
2. Read `docs/SPEC/database.md`.
3. Check existing entities before creating new entities.
4. Preserve individual instrument tracking.
5. Preserve original purchase price.
6. Preserve repair-part cost details.
7. Calculate current cost according to the defined business rule.
8. Never overwrite `purchase_price` with repair costs.
9. Use `DECIMAL(18,2)` for monetary values.
10. Use `VARCHAR` for serial numbers.
11. Preserve NULL values when information is unavailable.
12. Preserve inspection history.
13. Preserve repair history.
14. Preserve inventory movement history.
15. Avoid unnecessary cascade deletion.
16. Use EF Core migrations for schema changes.
17. Never modify an already-applied migration.
18. Never introduce sales entities without an explicit scope change.
19. Never add selling price, customer, payment, or revenue fields to the inventory domain.
20. Do not add labor costs to inventory cost unless the business rules explicitly change.
21. Update this SPEC when the database architecture intentionally changes.
22. Identify conflicts between new requirements and this SPEC before modifying the schema.

---

# 59. Definition of Done

A database feature is complete when:

* [ ] Entity is defined.
* [ ] Primary key is defined.
* [ ] Foreign keys are defined.
* [ ] Relationships are defined.
* [ ] Required constraints are defined.
* [ ] Delete behavior is defined.
* [ ] Required indexes are added.
* [ ] EF Core configuration is implemented.
* [ ] Migration is created.
* [ ] Migration applies successfully.
* [ ] Existing data is preserved.
* [ ] Historical records are preserved.
* [ ] Inventory cost calculation is correct.
* [ ] Purchase price is preserved.
* [ ] Repair-part costs are traceable.
* [ ] Existing functionality is not broken.
* [ ] Seed data is updated where required.
* [ ] This SPEC is updated when the schema changes.
* [ ] No out-of-scope sales functionality is introduced.

---

# 60. Source of Truth

For database structure and database design decisions:

```text
docs/SPEC/database.md
```

is the primary source of truth.

Related specifications:

```text
docs/SPEC/project-structure.md
docs/SPEC/architecture.md
docs/SPEC/backend.md
docs/SPEC/api.md
docs/SPEC/business-rules.md
docs/SPEC/features/*.md
```

must remain consistent with this document.

If the database requirement changes, this specification MUST be updated together with the implementation.

The AI MUST NOT silently change the database schema without updating the corresponding specification.
