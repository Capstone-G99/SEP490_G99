# Features & Use Cases — PMIMS

> Canonical sources: `README.md` §4, `doc_raw/Report-3_Software Requirement Specification.md` §4.2 (UCs), `doc_raw/Diagrams.json` (Feature Tree & UC Diagram).
>
> Feature numbering in this document follows the **canonical SRS numbering** (FE1–FE9 from Report-3). The README uses a parallel numbering (F1–F10 + F4b) for presentation; both refer to the same functions. Where they diverge, the SRS is authoritative.

## 1. Feature index

| ID | Feature | Sub-features | Report-3 § |
|---|---|---|---|
| FE1 | Instrument Management | FE1.1 Information, FE1.2 History, FE1.3 Status | §4.2.1 |
| FE2 | Inventory Management | FE2.1 Inventory Mgmt, FE2.2 Location Mgmt, FE2.3 Stock Monitoring | §4.2.2 |
| FE3 | Repair Management | FE3.1 Order, FE3.2 Inspection, FE3.3 Process, FE3.4 Parts Consumption, FE3.5 History, FE3.6 Quality Inspection | §4.2.3 |
| FE4 | Spare-Part Management | View List, FE4.2 Inventory, FE4.3 Transactions | §4.2.4 |
| FE5 | Purchase & Replenishment Management | FE5.1 Recommendation, FE5.2 Proposal, FE5.3 Approval, FE5.4 History | §4.2.5 |
| FE6 | Receiving & Stock Adjustment Management | FE6.1 Receiving, FE6.2 Inspection, FE6.3 Stocktaking, FE6.4 Adjustment, FE6.5 Discrepancy | §4.2.6 |
| FE7 | Dashboard & Reporting | FE7.1 Inventory Dashboard, FE7.2 Inventory Reports, FE7.3 Repair Reports, FE7.4 Business Dashboard | §4.2.7 |
| FE8 | User, Role & Audit Management | FE8.1 User Account, FE8.2 Role, FE8.3 Audit Trail | §4.2.8 |
| FE9 | Authentication & System Management | FE9.1 Authentication, FE9.2 Personal Account, FE9.3 System Configuration, FE9.4 System Monitoring | §4.2.9 |

## 2. FE1 — Instrument Management

### FE1.1 Instrument Information Management

| ID | Use case | Description |
|---|---|---|
| UC-01 | View Instrument List | Display the list of instruments currently managed in the warehouse. |
| UC-02 | Search Instrument | Search by name, model, serial number, or other supported keywords. |
| UC-03 | Filter Instruments | Filter by category, condition, status, or warehouse location. |
| UC-04 | View Instrument Detail | Display detailed information of a selected instrument. |
| UC-05 | Edit Instrument Information | Update editable information of an existing instrument. |

### FE1.2 Instrument History Management

| ID | Use case | Description |
|---|---|---|
| UC-06 | View Instrument History | Display the receiving, repair, adjustment, and status history of an instrument. |

### FE1.3 Instrument Status Management

| ID | Use case | Description |
|---|---|---|
| UC-07 | View Instrument Status | Display current operational and inventory status. |
| UC-08 | View Instrument Repair Status | Display current repair progress. |
| UC-09 | Update Instrument Status | Change status according to an authorised workflow transition. |

## 3. FE2 — Inventory Management

### FE2.1 Inventory Management

| ID | Use case | Description |
|---|---|---|
| UC-10 | View Inventory List | Display current inventory by warehouse / location. |
| UC-11 | Search Inventory | Search by supported keywords and identifiers. |
| UC-12 | Filter Inventory | Filter by category, condition, status, location. |
| UC-13 | View Inventory Detail | Display detailed stock information. |

### FE2.2 Warehouse Location Management

| ID | Use case | Description |
|---|---|---|
| UC-14 | View Warehouse Location | Display the warehouse-location map and the item assigned to each location. An occupied instrument cell uses `BrandName + ModelName` as its primary label instead of an instrument ID or inventory number. |
| UC-15 | Assign Warehouse Location | Assign an item to a warehouse location. |
| UC-16 | Change Warehouse Location | Move an item from one location to another. |
| UC-16A | Manual Warehouse Arrangement | Enter a manual arrangement mode and move an instrument between warehouse cells by drag and drop. |
| UC-16B | Smart Warehouse Arrangement | Preview and explicitly apply deterministic proposals that separate New/Used areas, create one aisle per Brand, and compact gaps inside each aisle. |

#### UC-14 instrument-cell display rules

- An occupied instrument cell displays `"<BrandName> <ModelName>"` (for example, `"Yamaha U3"`).
- `InstrumentId` and `InventoryNumber` are not used as the cell's primary label.
- If only one of `BrandName` or `ModelName` is available, the available value is displayed. If both are unavailable, the cell displays `"Đàn chưa xác định"`.
- An empty cell displays `"Còn trống"`.
- The location code and cell number remain visible because they identify the warehouse location, not the instrument.
- The location-detail view may show `InventoryNumber` and `SerialNumber` as secondary traceability information.

#### UC-16 warehouse-arrangement modes

- The instrument warehouse-location screen provides a `"Sắp xếp kho"` button to users with `inventory.write` permission.
- Selecting the button opens two choices:
  - `"Sắp xếp thủ công"`: available in the current release.
  - `"Sắp xếp thông minh"`: opens a read-only preview. It never moves an instrument until the user selects `"Áp dụng đề xuất"`.
- Manual arrangement is available only for instrument locations in the current release. It represents a real inventory transfer, not a visual-only reorder.
- In manual mode, occupied instrument cells are draggable. Active, empty instrument cells are valid drop targets and are visually highlighted while dragging.
- Empty, inactive, archived, or non-instrument cells cannot be dragged as a source. The current source cell and an occupied, inactive, archived, or non-instrument target cell cannot accept a drop.
- Dropping an instrument on a valid target opens a confirmation dialog showing `BrandName + ModelName`, the source location code, and the target location code.
- Confirming calls the inventory-transfer operation. The UI updates the map only after the server confirms success; cancelling or receiving an error leaves the original arrangement unchanged.
- A successful move appends the normal `TransferOut` and `TransferIn` history records. Manual arrangement does not bypass inventory auditing.
- Manual mode remains active after a successful move so the user can arrange multiple instruments. The user exits with a `"Hoàn tất"` action.
- If the target becomes occupied or otherwise invalid before confirmation completes, the server rejects the transfer and the UI reloads the affected warehouse-location data.

#### UC-16B smart-arrangement rules

- Smart arrangement is deterministic and rule-based; it does not use machine learning.
- Only active `INSTRUMENT` cells and placed instruments are included. Instruments in `Sold`, `Scrapped`, or `Dispatching` status are kept in place and shown as warnings.
- `Condition = New` / `Mới` belongs to `"Khu vực Đàn Mới"`. `Used` / `Cũ` / `Secondhand` / `Refurbished` belongs to `"Khu vực Đàn Cũ"`. Unknown conditions are excluded with a warning rather than guessed.
- Inside each condition area, every Brand is assigned a separate aisle named `"Dãy <BrandName>"`. Existing active cells are reused; UC-16B does not archive or delete surplus cells.
- Within one condition-and-Brand aisle, occupied cells are compacted toward the lowest cell sequence. For example, if cells 1–10 are occupied except cell 5, the proposal moves the instrument at cell 10 to cell 5.
- A proposal only uses destinations that are empty in its preview snapshot. It never proposes a direct instrument-to-instrument swap.
- `"Xem trước"` is read-only and shows condition areas, Brand aisles, location metadata changes, instrument moves, and warnings.
- `"Áp dụng đề xuất"` sends the preview `planId`. The server locks the relevant locations, rebuilds the plan, and rejects a stale plan with `409`; the user must preview again.
- Applying a valid proposal updates location `Zone` / `Aisle` metadata and performs every instrument move in one database transaction. Each move appends the normal paired `TransferOut` and `TransferIn` history rows with reference type `SmartInventoryArrangement`.
- If any apply step fails, all location metadata, instrument locations, and movement history from that plan are rolled back.

### FE2.3 Stock Monitoring

| ID | Use case | Description |
|---|---|---|
| UC-17 | View Stock Quantity | Display current quantity of inventory items. |
| UC-18 | Monitor Stock Level | Compare current stock against configured thresholds. |

## 4. FE3 — Repair Management

### FE3.1 Repair Order Management

| ID | Use case | Description |
|---|---|---|
| UC-19 | View Repair Order List | Display repair orders currently registered. |
| UC-20 | View Repair Order Detail | Display detailed information of a repair order. |
| UC-21 | Create Repair Order | Create a repair order for an instrument requiring repair. |
| UC-22 | Assign Repair Task | Assign a repair task to a specific Repair Technician. |
| UC-23 | View Assigned Repair Tasks | Display repair tasks assigned to the logged-in technician. |

### FE3.2 Repair Inspection Management

| ID | Use case | Description |
|---|---|---|
| UC-24 | Record Diagnosis | Record the technician's diagnosis and identified faults. |
| UC-25 | Record Repair Requirements | Record technical requirements and operations required. |
| UC-26 | Report Unrepairable Instrument | Report that an instrument cannot be economically / technically repaired. |

### FE3.3 Repair Process Management

| ID | Use case | Description |
|---|---|---|
| UC-27 | Start Repair | Start execution of an assigned repair task. |
| UC-28 | Record Repair Details | Record operations and maintenance activities performed. |
| UC-30 | Update Repair Status | Update the current status of an ongoing repair task. |
| UC-31 | Complete Repair | Mark the repair as completed and submit for inspection. |
| UC-32 | View Repair Status | View current status and progress of a repair order. |

### FE3.4 Spare-Part Consumption Management (Repair)

| ID | Use case | Description |
|---|---|---|
| UC-29 | Record Parts Used | Record spare parts and materials consumed during repair. |

### FE3.5 Repair History Management

| ID | Use case | Description |
|---|---|---|
| UC-33 | View Repair History | Display historical repair records of an instrument. |

### FE3.6 Quality Inspection Management

| ID | Use case | Description |
|---|---|---|
| UC-34 | Approve Repair Completion | Approve a completed repair after successful quality inspection. |
| UC-35 | Reject Repair Completion | Reject a completed repair that fails quality requirements. |
| UC-36 | Record Quality Inspection Result | Record the result of quality inspection after repair. |

## 5. FE4 — Spare-Part Management

### View Spare-Part List

| ID | Use case | Description |
|---|---|---|
| UC-37 | View Spare-Part List | Display spare parts available in inventory. |
| UC-38 | Search Spare Part | Search by name, code, category, or other criteria. |
| UC-39 | View Spare-Part Detail | Display detailed information of a selected spare part. |
| UC-40 | Create Spare-Part Record | Register a new spare part. |
| UC-41 | Edit Spare-Part Information | Update information of an existing spare part. |

### FE4.2 Spare-Part Inventory Management

| ID | Use case | Description |
|---|---|---|
| UC-42 | Set Minimum Stock Level | Configure the minimum stock level for a spare part. |
| UC-43 | Set Reorder Point | Configure the stock level that triggers replenishment. |
| UC-44 | View Spare-Part Stock Level | Display current quantity and stock status. |

### FE4.3 Spare-Part Transaction Management

| ID | Use case | Description |
|---|---|---|
| UC-45 | Record Spare-Part Receipt | Record newly received spare parts. |
| UC-46 | Record Spare-Part Consumption | Record spare parts consumed during repair. |
| UC-47 | View Spare-Part Consumption History | Display historical consumption records. |

## 6. FE5 — Purchase & Replenishment Management

### FE5.1 Purchase Recommendation

| ID | Use case | Description |
|---|---|---|
| UC-48 | Generate Purchase Recommendation | Generate replenishment recommendations when stock reaches configured reorder conditions. |
| UC-49 | View Purchase Recommendations | Display generated purchase recommendations. |
| UC-50 | Review Purchase Recommendation | Review the items, quantities, and reasons included. |

### FE5.2 Purchase Proposal Management

| ID | Use case | Description |
|---|---|---|
| UC-51 | Create Purchase Proposal | Create a purchase proposal based on approved replenishment needs. |
| UC-52 | View Purchase Proposal | Display details of a submitted purchase proposal. |

### FE5.3 Purchase Approval

| ID | Use case | Description |
|---|---|---|
| UC-53 | Approve Purchase Proposal | Approve a purchase proposal for execution. |
| UC-54 | Reject Purchase Proposal | Reject a purchase proposal and record the rejection decision. |

### FE5.4 Purchase History

| ID | Use case | Description |
|---|---|---|
| UC-55 | View Purchase History | Display historical purchase and replenishment records. |

> **Note.** FE5 is present in the SRS, the UC diagram and the Use Case page in `Diagrams.json`, but it is **not** listed as a top-level feature in Report-1 §V.1 (which lists F1–F8). The README tracks it as "F4b". This is one of the documented source inconsistencies; see `README.md` §20.

## 7. FE6 — Receiving & Stock Adjustment Management

### FE6.1 Instrument Receiving

| ID | Use case | Description |
|---|---|---|
| UC-56 | View Receiving Records | Display previous and current instrument receiving records. |
| UC-57 | Create Receiving Record | Create a receiving record for an incoming shipment. |
| UC-58 | Record Received Instrument | Record individual instruments included in a receiving transaction. |

#### Receiving against a commercial invoice (UC-56–UC-59)

| User action | Document effect | Stock effect |
|---|---|---|
| 1. Save the sales contract | Create or update the supplier contract. Review the extracted contract and its source file in the comparison panel described below. | None. The contract records the agreement. |
| 2. Import the commercial invoice | Save the invoice, its contract reference and declared items. Preview the selected PDF during direct import or contract reconciliation. New imports persist only the structured document. | None. Declared quantities describe the shipment. |
| 3. Create or open the receipt | From the invoice, **Create receipt** sets the invoice to `AwaitingReceiving` and opens the receiving screen. Staff can look up and open an existing receipt. A standalone receipt creation saves a `Draft` header. | None. Opening the screen or saving a header leaves balances unchanged. |
| 4. Confirm actual receipt | Finalization creates the invoice receipt, records the actual items and links the receipt to the invoice. It closes the receipt, invoice and linked contract. The operator selects full receipt, shortage deduction or pending compensation. | Stock increases here for the quantities actually received. Each accepted piano gets an inventory record and a receipt transaction. Matching accessories accumulate by location and received spare parts enter stock. Quantities awaiting compensation stay on the document. |

**Source PDF comparison during import**

Contract and Invoice imports support local OCR for one page or all pending pages, side-by-side manual review, cancellation and retries. See [scanned PDF import](inbound-scanned-pdf.md).

1. After a PDF has been parsed, the panel initially shows the processed Sales Contract, or the Commercial Invoice extraction or reconciliation results. The **Mở PDF gốc** button appears in that panel.
2. Selecting the button splits the same panel into two visible panes. The left pane keeps the processed fields, line items and current edits. The right pane embeds the exact selected PDF in the browser's PDF viewer. The user can scroll the document to compare a serial number or price while keeping the processed row in view.
3. **Đóng PDF** restores the processed view to the full panel width and preserves the current edits. Opening and closing the viewer leave the URL and the document's save or confirmation status unchanged.
4. The viewer uses the file in memory for the current import. Replacing the file clears the previous preview. After a reload, the user must select the PDF again. CSV, Excel and sample data use the processed view alone.

**Correct extracted piano details while comparing the PDF**

1. In the split import panel, the operator can click an extracted piano cell in the left pane to edit it, including a populated cell marked as matched or an empty cell. This applies to Sales Contract import, direct Commercial Invoice import and Invoice import from a Contract. Editable values include instrument type, condition, maker, model, serial, year, origin, quantity and unit price where present on the imported document. In Invoice reconciliation, the reference Contract and rows present only on that Contract are read-only.
2. The active cell shows its current value and takes keyboard focus. Enter or leaving a valid cell applies the edit to the import draft. Escape cancels that cell edit. An invalid value shows an inline explanation and blocks saving until corrected or cancelled. Preserve serial numbers as text, including leading zeros. Editing a cell keeps the PDF open at its current page.
3. After an applied edit, refresh derived quantities and amounts from the draft. Reconcile Invoice items against the selected Contract again and refresh row matches, warnings, filters and summary before saving. For example, correcting a serial may move a previously matched piano into the discrepancy list.
4. Only the explicit save action submits the corrected items and their current reconciliation result. Opening or closing the PDF preserves the draft. Cancelling the import discards it. A failed save keeps the edits available for retry. The original PDF stays local to the import session.

For a standalone receipt, completing the receipt uses the existing inspection workflow to post actual stock after the operator selects a location for each piano. For an interrupted Invoice deduction, the detail screen offers recovery when the linked documents and stock evidence pass [the recovery rules](inbound-invoice-deduction-recovery.md#2-điều-kiện-khôi-phục). See [the invoice API contract](api-contracts.md#invoice-receiving-workflow) for the screen actions above.

### FE6.2 Goods Inspection

| ID | Use case | Description |
|---|---|---|
| UC-59 | Inspect Received Goods | Record the result of quantity and condition inspection. |
| UC-60 | Report Receiving Discrepancy | Report quantity, condition, or specification discrepancies. |

### FE6.3 Inventory Stocktaking

| ID | Use case | Description |
|---|---|---|
| UC-61 | Conduct Stocktaking | Record physical stock counts during stocktaking. |

### FE6.4 Stock Adjustment

| ID | Use case | Description |
|---|---|---|
| UC-62 | Record Damaged Instrument | Record instruments identified as damaged. |
| UC-63 | Record Lost Instrument | Record instruments identified as missing. |
| UC-64 | Create Stock Adjustment | Create an adjustment record to reconcile discrepancies. |

### FE6.5 Discrepancy Management

| ID | Use case | Description |
|---|---|---|
| UC-65 | Review Inventory Discrepancy | Review discrepancies identified during stocktaking. |
| UC-66 | Approve Stock Adjustment | Approve an inventory adjustment submitted for reconciliation. |
| UC-67 | Reject Stock Adjustment | Reject an inventory adjustment that fails validation. |

## 8. FE7 — Dashboard & Reporting

### FE7.1 Inventory Dashboard

| ID | Use case | Description |
|---|---|---|
| UC-68 | View Warehouse Dashboard | Display operational inventory and warehouse metrics. |
| UC-69 | View Inventory Overview | Display summarised inventory quantities, values, and distribution. |

### FE7.2 Inventory Reports

| ID | Use case | Description |
|---|---|---|
| UC-70 | View Inventory Report | Display detailed inventory reports. |
| UC-71 | View Stock Movement Report | Display historical receiving, movement, and adjustment activities. |
| UC-72 | View Low Stock Report | Display inventory items below configured stock thresholds. |

### FE7.3 Repair Reports

| ID | Use case | Description |
|---|---|---|
| UC-73 | View Repair Report | Display aggregated repair activity and performance. |
| UC-74 | View Repair Cost Report | Display aggregated repair cost information. |
| UC-75 | View Repair Statistics | Display repair throughput, turnaround time, and technician performance. |

### FE7.4 Business Dashboard

| ID | Use case | Description |
|---|---|---|
| UC-76 | View Business Dashboard | Display high-level business and inventory indicators. |
| UC-77 | Export Report | Export generated reports into supported external formats. |

## 9. FE8 — User, Role & Audit Management

### FE8.1 User Account Management

| ID | Use case | Description |
|---|---|---|
| UC-78 | View User Accounts | Display registered system users and their statuses. |
| UC-79 | Search User Account | Search user accounts using supported criteria. |
| UC-80 | Create User Account | Create a new user account for an authorised staff member. |
| UC-81 | Edit User Account | Update user profile and organisational information. |
| UC-82 | Reset User Password | Reset the password of an authorised user account. |
| UC-83 | Deactivate User Account | Deactivate an existing user account. |

### FE8.2 Role Management

| ID | Use case | Description |
|---|---|---|
| UC-84 | View Roles | Display available system roles and their permission scopes. |
| UC-85 | Assign Role | Assign an authorised role to a user account. |
| UC-86 | Update Role Permissions | Configure permissions associated with an authorised role. |

### FE8.3 Audit Trail

| ID | Use case | Description |
|---|---|---|
| UC-87 | View User Activity | Display user activity and security-related audit events. |
| UC-88 | Search Audit Log | Search audit records using user, action, date, or event criteria. |

## 10. FE9 — Authentication & System Management

### FE9.1 Authentication Management

| ID | Use case | Description |
|---|---|---|
| UC-89 | Login | Authenticate a user using valid credentials. |
| UC-90 | Logout | Terminate the current authenticated session. |

### FE9.2 Personal Account Management

| ID | Use case | Description |
|---|---|---|
| UC-91 | View Profile | Display the authenticated user's profile information. |
| UC-92 | Change Password | Allow the authenticated user to change their password. |

### FE9.3 System Configuration

| ID | Use case | Description |
|---|---|---|
| UC-93 | Configure Warehouse Parameters | Configure system parameters related to warehouse operations. |
| UC-94 | Configure Inventory Parameters | Configure inventory thresholds and policy parameters. |
| UC-95 | View System Configuration | Display currently configured system parameters. |

### FE9.4 System Monitoring

| ID | Use case | Description |
|---|---|---|
| UC-96 | Monitor System Health | Monitor application health, database connectivity, availability. |
| UC-97 | View System Error Logs | Display system errors and technical events for admins. |
| UC-98 | Monitor System Performance | Monitor response time and resource usage. |

## 11. Feature-to-business-problem coverage

| Business problem | Addressed by |
|---|---|
| Spare-part consumption discrepancies during repair | FE3.4 (UC-29), FE4.3 (UC-45/46/47), FE5 (replenishment), background abnormal-consumption detection |
| Aging inventory & FIFO enforcement | FE2.3 (UC-18 stock monitoring), FE5 in README (FIFO & Aging; not in SRS FE-numbering but covered by `INSTRUMENT` lifecycle + business rules) |

## 12. Business rules referenced by features (cross-link to `domains.md` §3)

| Rule | Affects feature |
|---|---|
| Unique serial number | FE1 |
| Unique warehouse bin location | FE2 |
| 1:1 staff-profile linkage | FE8 |
| Append-only inventory transactions | FE2 / FE6 |
| Direct stock-adjustment approval limit | FE6.5 |
| Lifecycle progression irreversibility | FE1.3 / FE3 |
| Repair rework exception loop | FE3.6 |
| Immutable quality inspection | FE3.6 |
| Consumed-parts immutability | FE3.4 |
| Permanent stocktake closure | FE6.3 |
| Archival over deletion | FE8 (master data) |
