# API Contracts — PMIMS

> Canonical sources: `README.md` §9-§10 (architecture), `doc_raw/Report-3_Software Requirement Specification.md` §4.2 (UCs), `doc_raw/Report-4_Software Design Specification.md` (architecture / package intent), `doc_raw/Diagrams.json` (architecture / package diagrams).
>
> PMIMS does not ship a formal OpenAPI document in the project materials. The contracts below are a **recommended REST contract** derived from the use cases, entity model and business rules. They are intended as the starting point for backend implementation; route shapes, response codes and pagination conventions must be confirmed before implementation freezes the API.

## 1. Conventions

| Aspect | Convention |
|---|---|
| Base URL | `/api/v1` |
| Transport | HTTPS / REST JSON |
| Authentication | JWT bearer token in `Authorization: Bearer <token>` header. |
| Content-Type | `application/json; charset=utf-8` (request and response). |
| ID format | Integer IDs in path (e.g. `/instruments/{id}`); UUIDs for entity codes are not used in the SRS. |
| Pagination | `?page=1&pageSize=20` query params; response includes `total`, `page`, `pageSize`. |
| Sorting | `?sort=<field>,<asc|desc>` (e.g. `?sort=createdAt,desc`). |
| Filtering | Domain-specific query params (e.g. `?status=Active`). |
| Timestamps | ISO 8601 UTC, e.g. `2026-09-26T10:30:00Z`. |
| Error envelope | `{ "error": { "code": "STRING", "message": "STRING", "details": { ... } } }`. |
| HTTP codes | `200` OK · `201` Created · `204` No Content · `400` Validation · `401` Unauthenticated · `403` Forbidden · `404` Not Found · `409` Conflict / business rule · `422` Unprocessable · `500` Server error. |
| Standard error codes | See Report-3 §V.2 system messages (`MSG01`…`MSG20`). |
| Idempotency | `POST` operations that create state-changing resources accept an `Idempotency-Key` header. |
| Audit | Every write endpoint emits an `ActivityLog` entry (handled by middleware, not by the endpoint). |

## 2. Authentication & identity

### 2.1 `POST /api/v1/auth/login`

Authenticates a user and returns JWT access + refresh tokens.

| Request | Type | Notes |
|---|---|---|
| `email` | string | required |
| `password` | string | required, plaintext over TLS |

```json
{
  "email": "user@example.com",
  "password": "string"
}
```

Response `200`:

```json
{
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "eyJhbGciOi...",
  "expiresIn": 900,
  "tokenType": "Bearer",
  "user": {
    "id": 1,
    "username": "anhdvthe",
    "fullName": "Đặng Văn Thái Anh",
    "email": "anhdvthe186053@fpt.edu.vn",
    "roles": ["WAREHOUSE_STAFF"]
  }
}
```

Errors: `400` validation (`MSG10`), `401` invalid credentials (`MSG09`), `403` inactive account (`MSG12`), `429` account locked (`MSG13`).

### 2.2 `POST /api/v1/auth/logout`

Terminates the current session. Idempotent. Response `204`.

### 2.3 `POST /api/v1/auth/refresh`

Exchanges a refresh token for a new access token. Response `200` with the same shape as login.

### 2.4 `POST /api/v1/auth/forgot-password` / `POST /api/v1/auth/reset-password`

Initiates and completes the password-reset flow (Report-3 §III.2.2). Reset token delivered by email (`MSG-XX`).

### 2.5 `GET /api/v1/me`

Returns the authenticated user's profile and active roles.

### 2.6 `POST /api/v1/me/change-password`

Changes the authenticated user's own password (`MSG17` on policy violation).

### 2.7 Protected endpoints and permissions (KAN-26)

All API endpoints require a valid JWT bearer token by default. The following endpoints are anonymous:

- `POST /api/v1/auth/login`
- `GET /health`

The implemented permission policies are:

| Endpoint group | HTTP methods | Permission |
|---|---|---|
| Master data (`brands`, `instrument-types`, `instrument-models`, `suppliers`, `batches`, `warehouses`, `warehouse-locations`) | `GET` | `master-data.read` |
| Master data (`brands`, `instrument-types`, `instrument-models`, `suppliers`, `batches`, `warehouses`, `warehouse-locations`) | `POST`, `PUT`, `DELETE` | `master-data.write` |
| Instruments | `GET` | `inventory.read` |
| Instruments | `POST`, `PUT`, `PATCH`, `DELETE` | `inventory.write` |

Unauthenticated requests return `401`. Authenticated users without the required permission return `403`. Permissions are resolved from the user's role through the `RolePermissions` table.

### 2.8 User, role and permission management (KAN-27)

The following administrative endpoints are implemented and require the listed permission:

| Endpoint | Methods | Permission |
|---|---|---|
| `/api/v1/users` | `GET`, `POST` | `user.manage` |
| `/api/v1/users/{id}` | `GET`, `PUT`, `DELETE` | `user.manage` |
| `/api/v1/users/{id}/roles` | `POST` | `user.manage` |
| `/api/v1/roles` | `GET`, `POST` | `role.manage` |
| `/api/v1/roles/{id}` | `GET`, `PUT`, `DELETE` | `role.manage` |
| `/api/v1/roles/{id}/permissions` | `PATCH` | `role.manage` |
| `/api/v1/permissions` | `GET`, `POST` | `permission.manage` |
| `/api/v1/permissions/{id}` | `GET`, `PUT`, `DELETE` | `permission.manage` |

`DELETE /api/v1/users/{id}` deactivates the account by setting `isActive=false`. A user has one role through `roleId`; assigning another role replaces the current role. Role and permission deletion returns `409` when the record is still referenced.

## 3. FE1 — Instrument Management

### 3.1 `GET /api/v1/instruments`

List + paginate. Filters: `typeId`, `brandId`, `warehouseId`, `status`, `lifecycleStatus`, `locationId`, `q` (search).

```json
{
  "items": [
    {
      "instrumentId": 1,
      "inventoryNumber": "INS-20261001-0001",
      "serialNumber": "3049182",
      "instrumentTypeId": 2,
      "instrumentTypeName": "Upright Piano",
      "modelId": 3,
      "brandName": "Yamaha",
      "modelName": "U3",
      "locationId": 2,
      "locationCode": "A-02",
      "locationName": "Cell A-02",
      "condition": "New",
      "status": "Available",
      "receivedDate": "2026-02-20T00:00:00Z"
    }
  ],
  "total": 250,
  "page": 1,
  "pageSize": 20
}
```

`brandName` and `modelName` are server-resolved display fields. The warehouse-location map uses their trimmed concatenation as the primary label for an occupied instrument cell. `instrumentId` and `inventoryNumber` remain identifiers and must not be used as that cell label.

### 3.2 `GET /api/v1/instruments/{id}`

Returns instrument detail including current warehouse, location, lifecycle and links to history.

### 3.3 `POST /api/v1/instruments` (Admin / Manager)

Creates a new instrument master record. Enforces unique serial number (`MSG11`).

### 3.4 `PATCH /api/v1/instruments/{id}` (Admin / Manager)

Updates editable fields. Rejected when lifecycle status is terminal (`MSG12`).

### 3.5 `GET /api/v1/instruments/{id}/history`

Returns the chronological list of `InventoryTransaction`s, `RepairOrder`s, adjustments and status transitions for the instrument.

Implemented scope: **`InventoryTransaction` movements only** (`GET /api/v1/instruments/{id}/history`, permission `inventory.read`). Repair orders, inspections and status transitions are not merged into this timeline yet — they are tracked separately. The endpoint is read-only and never appends, updates or deletes (`specs/domains.md` §3 append-only rule).

Ordered by `occurredAt` **ascending** (oldest first) because the FE renders a vertical timeline, unlike the movement grid in §4.4 which is newest-first. Not paged: one instrument's history is short and the FE needs the full ordering to draw the track.

An instrument that has never moved returns `200` with an empty array — "no history yet" is a valid state, not a `404`.

Response `200`:

```json
[
  {
    "inventoryTransactionId": 40,
    "transactionType": "Receipt",
    "fromLocation": null,
    "toLocation": "Main Warehouse / A-02",
    "performedByUsername": "wh.manager",
    "occurredAt": "2026-09-26T09:00:00Z",
    "notes": "Received against PO-2026-0042",
    "referenceType": "ReceivingRecord",
    "referenceId": 7
  },
  {
    "inventoryTransactionId": 41,
    "transactionType": "TransferOut",
    "fromLocation": "Main Warehouse / A-02",
    "toLocation": null,
    "performedByUsername": "wh.manager",
    "occurredAt": "2026-09-26T10:30:00Z",
    "notes": "Move to service floor",
    "referenceType": null,
    "referenceId": null
  }
]
```

`fromLocation` / `toLocation` merge the warehouse name and the location code into a single display label (`"<Warehouse> / <LocationCode>"`) and are `null` when that side of the movement is absent.

| Status | Condition |
|---|---|
| `400` | `id` is not a positive number. |
| `401` | Missing or invalid token. |
| `403` | Token without `inventory.read`. |
| `404` | Instrument not found. |

### 3.6 `GET /api/v1/instruments/{id}/status` / `GET /api/v1/instruments/{id}/repair-status`

Lightweight status endpoints for UI polling.

### 3.7 `PATCH /api/v1/instruments/{id}/status`

Transitions the instrument's status / lifecycle status according to the rules in `domains.md` §3. Enforces:

- one-way lifecycle (`Received → ... → Sold | Scrapped`);
- "Ready for Resale" requires a passed quality check (`MSG15`);
- terminal states cannot be reopened.

## 4. FE2 — Inventory Management

### 4.1 `GET /api/v1/inventory` (Manager / Staff)

List inventory records (joined instrument + location + status). Filters: `warehouseId`, `locationId`, `status`, `q`.

### 4.2 `GET /api/v1/inventory/{instrumentId}` / `GET /api/v1/inventory/{instrumentId}/stock`

Per-instrument stock view + level-monitor result (`UC-18`).

### 4.3 `POST /api/v1/inventory/transactions`

Creates a new `InventoryTransaction` (`Receipt / Outbound / Transfer / Adjustment / Return`). Append-only. Triggers FIFO recommendation for outbound operations.

Request:

```json
{
  "instrumentId": 1,
  "transactionType": "Outbound",
  "fromLocationId": "A-02",
  "toLocationId": null,
  "quantity": 1,
  "referenceDocument": "SO-202609-0001",
  "remarks": "Issued against sales order"
}
```

### 4.4 `GET /api/v1/inventory/transactions?instrumentId=&from=&to=&type=`

Search the append-only transaction log. Read-only: the log is never updated or deleted (`specs/domains.md` §3 append-only rule). Permission: `inventory.read`.

Filters (combined with AND):

| Param | Type | Notes |
|---|---|---|
| `instrumentId` | long | Exact match. |
| `type` | string | Exact match on `TransactionType`. |
| `from` | datetime | Inclusive lower bound on `transactionDate`. |
| `to` | datetime | Inclusive upper bound on `transactionDate`. |
| `warehouseId` | long | Matches the **origin or destination** warehouse. |
| `performedBy` | long | Exact user id. |
| `page` | int | 1-based. `< 1` clamps to `1`. |
| `pageSize` | int | `< 1` falls back to `20`; `> 100` clamps to `100`. |

Ordered by `transactionDate` descending, tie-broken by `inventoryTransactionId` descending so paging is stable when several movements share a timestamp.

`type` is **not** validated against a whitelist. The values currently written by the code are `Receipt`, `TransferOut`, `TransferIn` and `Adjustment`; an unrecognised value is a valid search that simply matches nothing (HTTP `200` with an empty page), which keeps any historical row findable after the value set grows.

> **Spec mismatch (open)**: `docs/SPEC/database.md` §30 still lists `RECEIVE / TRANSFER / ADJUST / RETURN / DISPOSAL`. The shipped code writes the PascalCase values above. Queries follow the code; `docs/SPEC/database.md` §30 has not been rewritten yet.

Response `200`:

```json
{
  "items": [
    {
      "inventoryTransactionId": 41,
      "instrumentId": 1,
      "inventoryNumber": "INS-20260926-0001",
      "transactionType": "TransferOut",
      "fromWarehouseId": 1,
      "fromWarehouseName": "Main Warehouse",
      "fromLocationId": 2,
      "fromLocationCode": "A-02",
      "toWarehouseId": null,
      "toWarehouseName": null,
      "toLocationId": null,
      "toLocationCode": null,
      "referenceType": null,
      "referenceId": null,
      "performedBy": 7,
      "performedByUsername": "wh.manager",
      "transactionDate": "2026-09-26T10:30:00Z",
      "notes": "Move to service floor"
    }
  ],
  "total": 250,
  "page": 1,
  "pageSize": 20
}
```

Warehouse names, location codes and the actor username are resolved server-side so the FE never has to join.

| Status | Condition |
|---|---|
| `400` | Malformed query parameters. |
| `401` | Missing or invalid token. |
| `403` | Token without `inventory.read`. |

### 4.5 `POST /api/v1/inventory/transfer`

Moves one instrument to another warehouse location (`UC-16`, `UC-16A`) and creates a paired `TransferOut` + `TransferIn` transaction. Both writes plus the instrument location update run in a single database transaction. The manual drag-and-drop arrangement mode reuses this endpoint; it does not introduce a separate movement API.

Permission: `inventory.write`.

Request:

```json
{
  "instrumentId": 1,
  "toLocationId": 3,
  "notes": "Manual warehouse arrangement: A-01 -> A-02"
}
```

Response `201`:

```json
{
  "instrumentId": 1,
  "inventoryNumber": "INS-20260926-0001",
  "fromLocationId": 2,
  "toLocationId": 3,
  "transferOutTransactionId": 41,
  "transferInTransactionId": 42,
  "transferredAt": "2026-09-26T10:30:00Z"
}
```

| Status | Condition |
|---|---|
| `400` | Target location equals the instrument's current location. |
| `404` | Instrument or target location not found. |
| `409` | Instrument is `Sold` or `Scrapped` (terminal), or the target location is inactive, archived, not an instrument location, or already occupied. |

The server is authoritative for target availability and must recheck it within the transfer transaction to prevent two concurrent manual moves from occupying the same instrument cell.

### 4.5A `GET /api/v1/inventory/smart-arrangement/preview`

Builds a read-only `UC-16B` proposal from the current active instrument-location map. It separates New/Used areas, partitions reusable cells into exact-size contiguous Brand aisles, groups all surplus cells into the reserve aisle, proposes cross-Brand moves through empty buffer cells, and synchronizes category/grid metadata. This call performs no database mutation.

Permission: `inventory.read`.

Response `200` (abbreviated):

```json
{
  "planId": "64_CHARACTER_SHA256_STATE_HASH",
  "generatedAt": "2026-11-01T09:30:00Z",
  "hasChanges": true,
  "eligibleInstrumentCount": 10,
  "moveCount": 1,
  "locationUpdateCount": 4,
  "zones": [
    { "zone": "Khu vực Đàn Mới", "instrumentCount": 6, "aisleCount": 2 },
    { "zone": "Khu vực Đàn Cũ", "instrumentCount": 4, "aisleCount": 2 }
  ],
  "locationUpdates": [
    {
      "locationId": 5,
      "locationCode": "YAMAHA-05",
      "fromZone": "Khu chung",
      "fromAisle": "Dãy chung",
      "fromDescription": "Đàn Mới [cat:USED] [grid:4,1]",
      "toZone": "Khu vực Đàn Mới",
      "toAisle": "Dãy Yamaha",
      "toDescription": "Đàn Mới [cat:NEW] [grid:2,0]",
      "reason": "Phân ô vào Khu vực Đàn Mới, Dãy Yamaha."
    }
  ],
  "moves": [
    {
      "instrumentId": 10,
      "inventoryNumber": "INS-20261101-0010",
      "instrumentName": "Yamaha U1",
      "conditionGroup": "Khu vực Đàn Mới",
      "brandName": "Yamaha",
      "fromLocationId": 10,
      "fromLocationCode": "YAMAHA-10",
      "toLocationId": 5,
      "toLocationCode": "YAMAHA-05",
      "aisle": "Dãy Yamaha",
      "reason": "Lấp ô trống YAMAHA-05 bằng đàn ở vị trí cao nhất YAMAHA-10."
    }
  ],
  "warnings": []
}
```

The `planId` is a deterministic hash of relevant locations and placed instruments. `generatedAt` is informational and is not part of the hash.

`moves` is an ordered sequence. The first cross-Brand destination is empty in the warehouse snapshot; later destinations may be cells vacated by earlier entries in the same sequence. A move may temporarily place an instrument in `"Dãy Ô Trống"` to break a cycle. Each destination is empty when its move is executed, direct instrument-to-instrument swaps are never emitted, and the reserve aisle is empty again when the sequence finishes.

### 4.5B `POST /api/v1/inventory/smart-arrangement/apply`

Applies exactly one current preview. It does not accept client-authored moves; the server rebuilds the proposal under row locks and compares the submitted `planId` before mutation.

Permission: `inventory.write`.

Request:

```json
{
  "planId": "64_CHARACTER_SHA256_STATE_HASH"
}
```

Response `200`:

```json
{
  "planId": "64_CHARACTER_SHA256_STATE_HASH",
  "appliedAt": "2026-11-01T09:31:00Z",
  "movedInstrumentCount": 1,
  "updatedLocationCount": 4
}
```

| Status | Meaning |
|---|---|
| `400` | Missing or malformed `planId`. |
| `401` | Caller is not authenticated. |
| `403` | Caller lacks `inventory.write`. |
| `409` | Warehouse state changed after preview; preview again before applying. |

Every proposed move appends `TransferOut` + `TransferIn` with `ReferenceType = SmartInventoryArrangement`. Location metadata, instrument location changes, and all transaction rows commit atomically.

### 4.6 `POST /api/v1/inventory/assign-location`

Assigns / changes the warehouse location for an instrument (`UC-15`, `UC-16`).

### 4.7 `POST /api/v1/inventory/return`

Records a customer / repair return (`Return` transaction type).

### 4.8 `GET /api/v1/inventory/fifo-recommendation`

Returns the FIFO-recommended outbound candidate(s) given a filter (`warehouseId`, `typeId`, `brandId`, `condition`).

## 5. FE3 — Repair Management

### 5.1 `GET /api/v1/repair-orders`

Paginated list. Filters: `status`, `technicianId`, `instrumentId`, `from`, `to`.

### 5.2 `POST /api/v1/repair-orders` (Manager)

Creates a repair order. Auto-generates `repairOrderCode` (e.g. `RO-202609-0001`).

### 5.3 `GET /api/v1/repair-orders/{id}` / `GET /api/v1/repair-orders/{id}/parts`

Detail and part-line list.

### 5.4 `PATCH /api/v1/repair-orders/{id}/assign` (Manager)

Assigns a repair technician.

### 5.5 `GET /api/v1/repair-orders/my`

Returns tasks assigned to the logged-in technician.

### 5.6 `POST /api/v1/repair-orders/{id}/diagnosis` (Technician)

Records diagnosis.

### 5.7 `POST /api/v1/repair-orders/{id}/requirements` (Technician)

Records required operations / parts (BOM).

### 5.8 `POST /api/v1/repair-orders/{id}/parts` (Technician)

Records actual parts consumed. Triggers:

- stock decrement (`SPARE_PART.current_quantity`);
- abnormal-consumption detection (variance vs. estimate, `MSG13` if exceeded);
- audit-log entry.

```json
{
  "sparePartId": 12,
  "actualQuantityUsed": 3,
  "actualUnitCost": 120000,
  "varianceReason": null
}
```

### 5.9 `POST /api/v1/repair-orders/{id}/start` / `POST .../complete`

State transitions. `Complete` requires all `REPAIR_PART` lines to have `actualQuantityUsed` filled in.

### 5.10 `POST /api/v1/repair-orders/{id}/report-unrepairable`

Records the technician's verdict that the instrument cannot be repaired; routes the order to `Cancelled` (or a manager-defined terminal).

### 5.11 `GET /api/v1/repair-orders/{id}/history`

Returns the order's full status / part / quality timeline.

### 5.12 `POST /api/v1/repair-orders/{id}/quality-check` (Manager)

Records a `QUALITY_CHECK` result. Once submitted (`Pass | Fail | Conditional`) the record is **immutable** (`MSG15` on failure).

### 5.13 `POST /api/v1/repair-orders/{id}/approve` / `POST .../reject`

Wrapper endpoints for `Approve Repair Completion` and `Reject Repair Completion`. Reject triggers a rework loop (status `Quality Inspection` → `In Progress / Rejected`).

## 6. FE4 — Spare-Part Management

### 6.1 `GET /api/v1/spare-parts`

Paginated. Filters: `category`, `status`, `belowThreshold=true`, `q`.

- `belowThreshold=true` → chỉ trả Items có `StockQuantity < MinStockThreshold` (cho phép Manager cảnh báo tồn kho thấp).
- Các filter khác tùy chọn; kết hợp bằng AND.

### 6.2 `GET /api/v1/spare-parts/{id}`

### 6.3 `POST /api/v1/spare-parts` (Manager)

Creates a new spare part. Enforces unique SKU code (`MSG11`).

### 6.4 `PATCH /api/v1/spare-parts/{id}` (Manager)

Updates editable fields. **Never** updates `currentQuantity` directly; only via inventory transactions (`MSG09`).

### 6.5 `PATCH /api/v1/spare-parts/{id}/thresholds` (Manager)

Sets `minimumStockLevel` and `reorderPoint`.

### 6.6 `POST /api/v1/spare-parts/{id}/receipt` (Manager / Staff)

Records a spare-part receipt (creates an `INVENTORY_TRANSACTION` of type `Receipt`).

### 6.7 `POST /api/v1/spare-parts/{id}/consume` (Technician)

Records consumption; requires `repairOrderId`. Triggers abnormal-consumption detection.

### 6.8 `GET /api/v1/spare-parts/{id}/consumption-history`

Paginated list of `REPAIR_PART` lines for this spare part.

### 6.9 `GET /api/v1/spare-part-notes` (Manager)

List notes đề xuất mua Linh kiện. Filter: `status` (Draft | Converted | Archived).

### 6.10 `GET /api/v1/spare-part-notes/{id}` (Manager)

Chi tiết một Note.

### 6.11 `POST /api/v1/spare-part-notes` (Manager)

Tạo Note mới. Payload:

```json
{
  "title": "Note mua hàng Q4/2026",
  "description": "Mô tả (optional)",
  "warehouseId": 1,
  "preferredSupplierId": 2,
  "items": [
    {
      "sparePartId": 10,
      "recommendedQuantity": 5,
      "estimatedUnitPrice": 1500000,
      "note": "Ghi chú (optional)"
    }
  ]
}
```

- Tự động snapshot `PartNameSnapshot`, `UnitSnapshot` từ SparePart tại thời điểm tạo.
- Status ban đầu = "Draft".

### 6.12 `PUT /api/v1/spare-part-notes/{id}` (Manager)

Cập nhật Note. Với `status=Draft` cho thay items; với `status=Converted/Archived` chỉ sửa Title/Description.

### 6.13 `DELETE /api/v1/spare-part-notes/{id}` (Manager)

Xóa Note. **Chỉ cho phép xóa Note ở `Draft` hoặc `Archived`**; trả 409 nếu `Converted` (giữ audit trail).

### 6.14 `POST /api/v1/spare-part-notes/{id}/convert` (Manager)

Chuyển Note thành Purchase Proposal. Hành vi:

- Yêu cầu Note ở `Draft`; 409 nếu Converted/Archived.
- Tạo PurchaseProposal với `Status=PendingApproval`, `sparePartItems[]` map từ Note items.
- Snapshot từ `SparePartNoteItem` → `PurchaseProposalSparePartItem` (PartName/Unit/Quantity/Price).
- Sau convert: `SparePartNote.Status=Converted`, `ConvertedToProposalId`, `ConvertedAt`.
- Trả 201 + PurchaseProposalDto.

## 7. FE5 — Purchase & Replenishment Management

### 7.1 `POST /api/v1/purchase/recommendations/generate` (Manager)

Generates replenishment recommendations based on configured reorder rules.

### 7.2 `GET /api/v1/purchase/recommendations`

List pending recommendations.

### 7.3 `POST /api/v1/purchase/proposals` (Manager)

Creates a proposal from one or more recommendations.

### 7.4 `GET /api/v1/purchase/proposals` / `GET /api/v1/purchase/proposals/{id}`

### 7.5 `POST /api/v1/purchase/proposals/{id}/approve` / `POST .../reject` (Business Owner)

Decision endpoints.

### 7.6 `GET /api/v1/purchase/history`

Historical purchase / replenishment records.

## 8. FE6 — Receiving & Stock Adjustment Management

### 8.1 `POST /api/v1/receiving/records` (Manager / Staff)

Creates a receiving record header. Supports batch receiving.

### 8.2 `POST /api/v1/receiving/records/{id}/instruments` (Manager / Staff)

Adds an individual instrument to the receiving record (`UC-58`).

### 8.3 `POST /api/v1/receiving/records/{id}/inspect` (Manager / Staff)

Records the result of quantity / condition inspection.

### 8.4 `POST /api/v1/receiving/records/{id}/discrepancy` (Manager / Staff)

Reports a receiving discrepancy (`UC-60`).

### 8.4a Receiving endpoints as implemented (KAN-NEW)

The four endpoints above are shipped by `ReceivingController` (route `api/v1/receiving/records`),
together with two read endpoints. Permissions reuse the inventory codes because receiving
materialises `Instrument` rows and `InventoryTransaction(Receipt)` entries (AGENT.md §3, §4).

| Endpoint | Methods | Permission | Purpose |
|---|---|---|---|
| `/api/v1/receiving/records` | `GET` | `inventory.read` | Paged, filterable list (`supplierId`, `warehouseId`, `status`, `search`, `page`, `pageSize`). |
| `/api/v1/receiving/records` | `POST` | `inventory.write` | Creates the receiving record header (`UC-57`). |
| `/api/v1/receiving/records/{id}` | `GET` | `inventory.read` | Full aggregate: header, supplier/batch/warehouse names, all lines, latest inspection. |
| `/api/v1/receiving/records/{id}/instruments` | `POST` | `inventory.write` | Adds one instrument line (`UC-58`). The record must still be `Draft`. |
| `/api/v1/receiving/records/{id}/discrepancy` | `POST` | `inventory.write` | Flags one line as failed (`UC-60`); the line is identified by `receivingInstrumentId` in the body. |
| `/api/v1/receiving/records/{id}/inspect` | `POST` | `inventory.write` | Finalises inspection (`UC-59`), materialising instruments atomically. |

Workflow status: `Draft` → `Completed` when every line passes, `Discrepancy` when at least one
line fails, `Cancelled` is reserved for the terminal cancel flow. Lines are immutable once the
record leaves `Draft`, so both `/instruments` and `/discrepancy` return `409 Conflict` afterwards.
`/inspect` materialises one `Instrument` per passing line with a server-generated
`InventoryNumber` (`INS-yyyyMMdd-NNNN`) and one append-only `InventoryTransaction`
(`TransactionType = Receipt`, `ReferenceType = ReceivingRecord`); the whole operation is
atomic, so a failure leaves the record in `Draft`.

### 8.4b Warehouse-placement task endpoints (implemented)

These contracts are implemented by `WarehousePlacementTasksController`
(`backend/PianoBeauty.API/Controllers/WarehousePlacementTasksController.cs`), backed by
`warehouse_placement_tasks` / `warehouse_placement_task_items` tables, the
`CreateWarehousePlacementTask` / `StartWarehousePlacementTask` /
`CompleteWarehousePlacementTaskItem` / `CompleteWarehousePlacementTask` commands, the
`GetWarehousePlacementTasks` / `GetWarehousePlacementTaskById` queries, and the frontend
service `frontend/pianobeauty-web/src/api/placementTaskService.js`.

| Endpoint | Method | Permission / actor | Purpose |
|---|---|---|---|
| `/api/v1/receiving/placement-tasks` | `GET` | `inventory.read` | Lists placement tasks; filters are `receivingRecordId`, `assignedToUserId`, `status`, `search`, `page`, and `pageSize`. Warehouse Staff sees only tasks assigned to the current user; Business Owner may view all tasks. |
| `/api/v1/receiving/placement-tasks/{id}` | `GET` | `inventory.read` | Returns the task header and every instrument/location placement item. |
| `/api/v1/receiving/records/{receivingRecordId}/placement-tasks` | `POST` | Business Owner + `inventory.write` | Creates and assigns a task after every received instrument has a valid target location. Items are generated server-side from the receiving aggregate. |
| `/api/v1/receiving/placement-tasks/{id}/start` | `POST` | Assigned Warehouse Staff + `inventory.write` | Transitions `Assigned` → `InProgress`; repeated start is idempotent. |
| `/api/v1/receiving/placement-tasks/{id}/items/{itemId}/complete` | `PUT` | Assigned Warehouse Staff + `inventory.write` | Confirms one instrument was placed in the snapshotted target location; repeated completion is idempotent. |
| `/api/v1/receiving/placement-tasks/{id}/complete` | `POST` | Assigned Warehouse Staff + `inventory.write` | Transitions `InProgress` → `Completed` only when every item is complete. |

Create request:

```json
{
  "assignedToUserId": 12,
  "notes": "Xếp toàn bộ đàn của phiếu nhập vào các ô đã chọn."
}
```

Response shape:

```json
{
  "placementTaskId": 42,
  "taskCode": "WPT-20261104-0001",
  "receivingRecordId": 15,
  "receivingCode": "RCV-20261104-0001",
  "assignedToUserId": 12,
  "assignedToName": "Local Warehouse Staff",
  "status": "Assigned",
  "notes": "Xếp toàn bộ đàn của phiếu nhập vào các ô đã chọn.",
  "items": [
    {
      "placementTaskItemId": 101,
      "receivingInstrumentId": 301,
      "serialNumber": "SN-U3-001",
      "brandName": "Yamaha",
      "modelName": "U3",
      "targetLocationId": 88,
      "targetLocationCode": "NEW-YAMAHA-05",
      "status": "Pending",
      "completedAt": null
    }
  ]
}
```

**Rules**

- Creating a task requires at least one receiving-instrument line and a valid active target `INSTRUMENT` location for every line.
- At most one non-completed task may exist for a receiving record.
- The assignee must be an active `WAREHOUSE_STAFF` or legacy `STAFF` user.
- Item target locations are generated and snapshotted by the server; the client does not submit arbitrary task items.
- Task start, item completion, and task completion are restricted to the assigned user and must be concurrency-safe and idempotent.
- Browser `localStorage` is not part of the contract.
- Completing a placement task deliberately does not complete the receiving record, materialise instruments, or write `Receipt` transactions. That integration remains an open product decision.

Error responses use the standard envelope `{ "error": { "code": "PLACEMENT_TASK_ERROR", "message": "..." } }`.

| Status | Meaning |
|---|---|
| `400` | Receiving record has no instrument line, or an instrument line has no target location / an inactive or non-`INSTRUMENT` target location. |
| `401` | Caller is not authenticated. |
| `403` | Caller lacks the required permission, or is not the assigned staff member (execution endpoints), or is not a Business Owner (create endpoint). |
| `404` | Task or receiving record not found. |
| `409` | A non-completed task already exists for the receiving record, the task is already `Completed`, or a placement item is still `Pending`. |

### 8.5 `POST /api/v1/stocktakes` (Manager / Staff)

Creates a stocktake session (`UC-61`).

### 8.6 `POST /api/v1/stocktakes/{id}/details`

Adds / updates a counted quantity for one instrument at one location. Variance is computed server-side.

### 8.7 `POST /api/v1/stocktakes/{id}/submit` (Staff)

Submits the stocktake for manager review.

### 8.8 `POST /api/v1/stocktakes/{id}/review` (Manager)

Reviews discrepancies and either approves or rejects the stocktake.

### 8.9 `POST /api/v1/stocktakes/{id}/reconcile` (Manager)

Posts the approved variances as `Adjustment` transactions. Locks the stocktake.

### 8.10 Inspection management (KAN-28)

Inspection records and their criteria are exposed through the following endpoints:

| Endpoint | Methods | Permission |
|---|---|---|
| `/api/v1/inspections` | `GET`, `POST` | `inspection.read` / `inspection.write` |
| `/api/v1/inspections/{id}` | `GET`, `PUT`, `DELETE` | `inspection.read` / `inspection.write` |
| `/api/v1/inspection-items` | `GET`, `POST` | `inspection.read` / `inspection.write` |
| `/api/v1/inspection-items/{id}` | `GET`, `PUT`, `DELETE` | `inspection.read` / `inspection.write` |

Inspection detail responses include the related instrument, inspector and inspection items. `InstrumentId` and `InspectorId` are validated before creation or update. `result` accepts `PASSED` or `FAILED` in the current database contract. Because inspections and inspection items are historical data, DELETE endpoints return `409 Conflict` instead of physically deleting records.

### 8.11 Inspection result and history (KAN-29)

| Endpoint | Method | Permission | Purpose |
|---|---|---|---|
| `/api/v1/inspections/complete` | `POST` | `inspection.write` | Records a completed inspection and all criteria atomically. |
| `/api/v1/inspections/history?instrumentId={id}` | `GET` | `inspection.read` | Returns the inspection history of one instrument in chronological order. |

Completing an inspection requires an existing instrument, an active inspector, a final `PASSED` or `FAILED` result, and at least one unique criterion. The inspection header and its criteria are saved in one transaction. Historical records are retained; the existing inspection DELETE endpoint returns `409 Conflict`.

### 8.12 `POST /api/v1/stocktakes/{id}/close`

Closes the stocktake (terminal). Cannot be reopened.

### 8.13 `POST /api/v1/inventory/adjustments`

Creates a one-off stock adjustment outside a stocktake (e.g. damage / loss recorded by staff, approved by manager).

Permission: `inventory.write` (Warehouse Staff or Manager may file it).

Request:

```json
{
  "instrumentId": 1,
  "adjustmentType": "Damaged",
  "quantity": 1,
  "reason": "Water damage on the left pedal"
}
```

`adjustmentType` accepts `Damaged` (UC-62) or `Lost` (UC-63). `quantity` must be `1` because the transaction log has no quantity column — one adjustment line means one instrument. The response is a `StockAdjustment` with `status = "Pending"`, a server-side code `ADJ-yyyyMMdd-NNNN`, and `referenceTransactionId = null`: **filing an adjustment does not touch stock**.

| Status | Condition |
|---|---|
| `400` | Blank reason, unknown `adjustmentType`, or `quantity != 1`. |
| `404` | Instrument not found. |
| `409` | Instrument is `Sold` / `Scrapped`, or another `Pending` adjustment already exists for it. |

### 8.14 `POST /api/v1/inventory/adjustments/{id}/approve` / `POST .../reject` (Manager)

Approval workflow. Permission: **`inventory.adjustment.approve`**, seeded for `WAREHOUSE_MANAGER` and `ADMIN` only — Warehouse Staff can file an adjustment but cannot review it (`specs/user-roles.md` §4).

`approve` takes no body. It requires the adjustment to be `Pending` (`Approved` / `Rejected` are terminal → `409`). In one transaction it appends a single `Adjustment` `InventoryTransaction` with `referenceType = "StockAdjustment"` and `referenceId = {id}`, links it back through `referenceTransactionId`, and then:

- `Lost` → `Instrument.status` becomes `Scrapped` (terminal).
- `Damaged` → the instrument keeps its current status; the reason is appended to `Instrument.Notes`.

`reject` requires a non-blank `rejectionReason`. It changes the status only — no transaction is appended and the instrument is untouched (`specs/domains.md` §3 append-only rule).

Both return `200` with the updated `StockAdjustment`. `404` when the adjustment does not exist.

> **Not implemented in v1**: the per-manager monetary approval limit (MSG17 / Report-3 "Direct Stock Adjustment Approval Limit"). v1 has no `WAREHOUSE_MANAGER` profile entity (see `AGENT.md` §1), so the gate is role-based only. Tracked as a TODO in `specs/domains.md` §6.

### 8.15 Repair order and detail management (KAN-30)

| Endpoint | Methods | Permission |
|---|---|---|
| `/api/v1/repair-orders` | `GET`, `POST` | `repair.read` / `repair.write` |
| `/api/v1/repair-orders/{id}` | `GET`, `PUT`, `DELETE` | `repair.read` / `repair.write` |
| `/api/v1/repair-details` | `GET`, `POST` | `repair.read` / `repair.write` |
| `/api/v1/repair-details/{id}` | `GET`, `PUT`, `DELETE` | `repair.read` / `repair.write` |

Repair order creation validates that the instrument exists, is a used instrument, is not sold or scrapped, and that the technician is active. New orders start at `PENDING`. Valid transitions are `PENDING` → `IN_PROGRESS` → `COMPLETED` or `CANCELLED`; terminal repair orders cannot receive new or updated details. Repair orders, repair details and repair parts are historical data, so DELETE endpoints return `409 Conflict` rather than physically deleting records.

## 9. FE7 — Dashboard & Reporting

### 9.1 `GET /api/v1/reports/dashboards/warehouse`

Returns warehouse KPIs: stock counts, aging buckets, throughput, low-stock alerts.

### 9.2 `GET /api/v1/reports/dashboards/business`

Business-owner view: consolidated value, aging KPIs, repair cost KPIs.

### 9.3 `GET /api/v1/reports/inventory?type=summary|aging|lowstock|discrepancy`

Inventory reports.

| Type | Description |
|---|---|
| `summary` | Counts and totals by category / brand / location. |
| `aging` | Aging buckets (0-60, 61-120, 121-180, >180 days). |
| `lowstock` | Items below reorder point / minimum level. |
| `discrepancy` | Stocktake variances and adjustment history. |

### 9.4 `GET /api/v1/reports/repair?type=summary|cost|statistics`

| Type | Description |
|---|---|
| `summary` | Repair volume by status / technician. |
| `cost` | Aggregated repair cost (parts + labour if captured). |
| `statistics` | Throughput, turnaround time, technician performance. |

### 9.5 `GET /api/v1/reports/movements`

Stock-movement history (receipts / issues / transfers / adjustments) over a period.

### 9.6 `GET /api/v1/reports/export?format=csv|xlsx&...`

Returns the report as a binary stream (`Content-Disposition: attachment`). Format selection honoured per Report-3 OR-11.

## 10. FE8 — User, Role & Audit Management

### 10.1 `GET /api/v1/users` (Admin)

Paginated user list. Filters: `status`, `role`, `q`.

### 10.2 `POST /api/v1/users` (Admin)

Creates a new user account. May optionally attach a single staff profile (one of `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `REPAIR_TECHNICIAN`) — enforces 1:1 linkage.

### 10.3 `GET /api/v1/users/{id}` / `PATCH /api/v1/users/{id}` / `POST /api/v1/users/{id}/deactivate`

### 10.4 `POST /api/v1/users/{id}/reset-password` (Admin)

Issues a temporary password and sends it via email.

### 10.5 `POST /api/v1/users/{id}/roles` (Admin)

Assigns a role to the user. The role maps to one of the five canonical roles; assigning a second role is rejected unless an explicit multi-role model is later approved.

### 10.6 `GET /api/v1/roles` / `GET /api/v1/roles/{id}`

Lists roles and their permission scopes (mirror of the matrix in `user-roles.md`).

### 10.7 `PATCH /api/v1/roles/{id}/permissions` (Admin)

Updates the permissions associated with a role. Audited.

### 10.8 `GET /api/v1/audit-log`

Searchable audit log of user actions, with filters `actorId`, `action`, `entityType`, `entityId`, `from`, `to`.

## 11. FE9 — Authentication & System Management

### 11.1 Profile & password

Already covered in §2.5, §2.6.

### 11.2 `GET /api/v1/system/configuration` / `PUT /api/v1/system/configuration` (Admin)

Reads and updates the global system parameters (warehouse / inventory parameters — Report-3 `UC-93`, `UC-94`, `UC-95`).

### 11.3 `GET /api/v1/system/health`

Liveness probe (no auth).

### 11.4 `GET /api/v1/system/health/deep` (Admin)

DB connectivity, cache, mail-server probe.

### 11.5 `GET /api/v1/system/errors` (Admin)

Paged system error log.

### 11.6 `GET /api/v1/system/metrics` (Admin)

Throughput, response-time histogram, resource usage.

## 12. External integrations

### 12.1 Email (SMTP / Mail Server)

Used by:

- `POST /auth/forgot-password` — sends reset link;
- `POST /users/{id}/reset-password` (admin) — sends temporary password;
- background notifications — aging inventory, abnormal spare-part consumption, important account events.

Configured by Admin via `/api/v1/system/configuration` keys `smtp.*`.

### 12.2 File / image upload (Cloudinary — per Report-3 §5.2)

These are **outbound calls from the backend** to Cloudinary, not inbound webhooks. They are wrapped by:

- `POST /api/v1/instruments/{id}/images` — upload, returns stored image URL;
- `DELETE /api/v1/instruments/{id}/images/{imageId}` — delete;
- `PATCH /api/v1/instruments/{id}/images/{imageId}` — replace.

The backend persists the returned URL on the instrument record.

> **Note.** Cloudinary is listed only in Report-3 §5.2 — it does not appear in `Diagrams.json`. Confirm the chosen storage service before implementation freezes the API.

### 12.3 Inbound webhooks

None in v1. Report-3 §6.2 and §6.3 list `VnPay Webhook` and `SePay Webhook` as placeholders but these are template residue from another project and are **not** part of PMIMS. They should not be implemented.

## 13. Background jobs

| ID | Job | Endpoint for status (Admin) | Schedule |
|---|---|---|---|
| JOB-01 | Unlock Expired Locked Accounts | `GET /api/v1/jobs/job-01` | Every 15 minutes |
| JOB-02 | Clean Up Old Audit Log Entries | `GET /api/v1/jobs/job-02` | Daily at 02:00 (retention default 90 days, batch 5,000) |
| JOB-03 | Send Inventory Notifications | `GET /api/v1/jobs/job-03` | Scheduled (configurable) |
| JOB-04 | Check Aging Inventory | `GET /api/v1/jobs/job-04` | Scheduled (configurable) |

Status endpoint payload (uniform):

```json
{
  "id": "JOB-01",
  "name": "Unlock Expired Locked Accounts",
  "lastRunAt": "2026-09-26T10:15:00Z",
  "lastRunStatus": "Success",
  "lastRunSummary": "3 accounts unlocked",
  "nextRunAt": "2026-09-26T10:30:00Z"
}
```

## 14. Notification payloads (server → client, e.g. via WebSocket or polling)

```json
{
  "type": "InventoryAging",
  "severity": "Warning",
  "instrumentId": 1,
  "message": "MSG13 — instrument has exceeded the configured aging threshold",
  "createdAt": "2026-09-26T03:00:00Z"
}
```

| Type | Trigger |
|---|---|
| `InventoryAging` | JOB-04 detects aging inventory. |
| `AbnormalConsumption` | `POST .../parts` detects variance > tolerance. |
| `StocktakeDiscrepancy` | Stocktake review identifies variance above threshold. |
| `AccountLocked` | 5 consecutive failed logins. |
| `RepairStatusChanged` | Repair-order status transition. |

## 15. Cross-cutting concerns

| Concern | Implementation note |
|---|---|
| Authentication | JWT bearer tokens validated by middleware. Token expiry enforced per session. |
| Authorization | Dynamic permission policies via `[PermissionAuthorize("permission.code")]`, resolved from the user's role through `RolePermissions`. |
| Validation | FluentValidation in the Application layer (per package diagram `Validators`). |
| Logging | Structured logging with correlation ID per request. |
| Error handling | Global exception middleware returns the standard error envelope (`MSG01`…`MSG20` codes translated where applicable). |
| Audit | All write endpoints emit an `ActivityLog` entry; audit search exposed by FE8.3 (`UC-87`, `UC-88`). |
| Idempotency | `POST` endpoints that create resources accept `Idempotency-Key` header. |
| Concurrency | Optimistic locking on `Instrument`, `RepairOrder`, `Stocktake` via `updatedAt` / row version. |

## 16. Versioning and deprecation

- Major version is part of the URL (`/api/v1/...`).
- Backward-compatible additions do not bump the version.
- Breaking changes require `/api/v2/...` and a deprecation window of at least one minor release.
