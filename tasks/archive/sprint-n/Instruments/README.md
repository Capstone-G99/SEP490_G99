# FE1 — Instruments

## Mục đích

Quản lý thông tin chi tiết từng nhạc cụ vật lý trong kho. Mỗi instrument có danh tính duy nhất qua serial number và lịch sử lifecycle đầy đủ.

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `Instrument` | `PianoBeauty.Domain.Entities` | `instruments` |
| `InventoryTransaction` | `PianoBeauty.Domain.Entities` | `inventory_transactions` |

## Instrument Status

| Status | Ý nghĩa |
|---|---|
| `Available` | Sẵn sàng bán / cho thuê |
| `Reserved` | Đã đặt trước cho khách hàng |
| `OutForRepair` | Đang mang đi sửa chữa bên ngoài |
| `Sold` | Đã bán (terminal) |
| `Scrapped` | Đã thanh lý (terminal) |

## Lifecycle Status (used pianos)

```
Received → InitialInspection → WaitingForRepair → UnderRepair
→ QualityInspection → ReadyForResale → Sold / Scrapped
```

- **One-way**: tất cả các bước trừ `QualityInspection → UnderRepair` (rework loop khi quality check fail).
- Vi phạm lifecycle → `400 Bad Request`.

## Business rules

- `SerialNumber` là duy nhất; nếu không có serial number → `(TypeId, BrandId, SystemGeneratedId)` làm unique key.
- Mỗi instrument gắn với một `Warehouse` và một `WarehouseLocation` hiện tại.
- Instrument mới nhập kho: tạo `InventoryTransaction` type `Receipt`.
- Instrument chuyển kho: tạo `InventoryTransaction` type `Transfer`.
- Instrument thanh lý/bán: tạo `InventoryTransaction` type `Outbound`.
- `InventoryTransaction` là **append-only**, không sửa, không xóa. Sai → tạo compensating transaction.
- Mỗi thay đổi trạng thái phải tạo `ActivityLog` entry.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/instruments` | Danh sách instruments (filter `?status=&lifecycleStatus=&warehouseId=&locationId=&brandId=&typeId=`) |
| GET | `/api/v1/instruments/{id}` | Chi tiết instrument |
| GET | `/api/v1/instruments/{id}/history` | Lịch sử lifecycle + inventory transactions |
| GET | `/api/v1/instruments/{id}/transactions` | Danh sách inventory transactions |
| POST | `/api/v1/instruments` | Tạo instrument mới (nhập kho) |
| PUT | `/api/v1/instruments/{id}` | Cập nhật thông tin instrument |
| PATCH | `/api/v1/instruments/{id}/status` | Đổi instrument status |
| PATCH | `/api/v1/instruments/{id}/lifecycle` | Chuyển lifecycle status (theo workflow) |
| PATCH | `/api/v1/instruments/{id}/location` | Chuyển vị trí kho (tạo InventoryTransaction Transfer) |
| DELETE | `/api/v1/instruments/{id}` | Xóa instrument (chỉ khi chưa có transaction, status terminal) |

## DTOs

- `InstrumentDto` — response đầy đủ
- `CreateInstrumentDto` — request tạo mới (mới / cũ)
- `UpdateInstrumentDto` — request cập nhật
- `InstrumentSummaryDto` — response danh sách
- `InstrumentDetailDto` — response chi tiết (bao gồm history summary)
- `InstrumentStatusChangeDto` — request đổi instrument status
- `InstrumentLifecycleChangeDto` — request chuyển lifecycle status
- `InstrumentLocationChangeDto` — request chuyển vị trí

## Ràng buộc validation

| Field | Rule |
|---|---|
| SerialNumber | Tùy chọn, duy nhất nếu có |
| BrandId | Bắt buộc, Brand phải Active |
| InstrumentTypeId | Bắt buộc, InstrumentType phải Active |
| WarehouseId | Bắt buộc, Warehouse phải Active |
| LocationId | Bắt buộc, Location phải Active và thuộc Warehouse |
| SupplierId | Tùy chọn, Supplier phải Active nếu có |
| PurchaseCost | Tùy chọn, ≥ 0 |
| ConditionNote | Tùy chọn, tối đa 1000 ký tự |

## Phân quyền

| Action | Roles được phép |
|---|---|
| Đọc danh sách | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF, REPAIR_TECHNICIAN |
| Tạo/Sửa | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF |
| Xóa/Đổi lifecycle | ADMIN, WAREHOUSE_MANAGER |

## Tasks

- T-000 — Task template (KAN-20)
- T-000 — Receive New and Used Instrument (KAN-22)

## Related

- `specs/features.md` §2 (FE1.1, FE1.2, FE1.3) và §7 (FE6.1–FE6.4)
- `specs/domains.md` §3 (Domain 2 — Inventory)
- `specs/api-contracts.md` §2–§4
- `adrs/0003-folder-structure.md` §5
