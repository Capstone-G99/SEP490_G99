# FE2 — Warehouse Locations

## Mục đích

Quản lý vị trí lưu trữ (bin / zone / aisle / rack) bên trong một warehouse. Mỗi instrument được gán một vị trí duy nhất tại mỗi thời điểm.

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `WarehouseLocation` | `PianoBeauty.Domain.Entities` | `warehouse_locations` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Có thể gán instrument |
| `Inactive` | Không sử dụng (archival over deletion) |

## Business rules

- `(WarehouseId, CompositeLocationCode)` là duy nhất — không trùng bin code trong cùng warehouse.
- Mỗi location có `Capacity` (số instrument tối đa).
- Location không xóa — chuyển sang `Inactive`.
- Location đang chứa instruments → không cho chuyển sang `Inactive` → `409 Conflict`.
- `CompositeLocationCode` format: `{Zone}-{Aisle}-{Rack}-{Bin}`, ví dụ `A-01-03-05`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/warehouse-locations` | Danh sách locations (filter `?warehouseId=&status=`) |
| GET | `/api/v1/warehouse-locations/{id}` | Chi tiết location |
| GET | `/api/v1/warehouse-locations/{id}/instruments` | Danh sách instruments tại location |
| POST | `/api/v1/warehouse-locations` | Tạo location mới |
| PUT | `/api/v1/warehouse-locations/{id}` | Cập nhật location |
| PATCH | `/api/v1/warehouse-locations/{id}/status` | Đổi status (Active ↔ Inactive) |
| DELETE | `/api/v1/warehouse-locations/{id}` | Xóa location (chỉ khi không chứa instruments) |

## DTOs

- `WarehouseLocationDto` — response có id, warehouseId, warehouseName, zone, aisle, rack, bin, compositeCode, capacity, currentCount, status
- `CreateWarehouseLocationDto` — request tạo mới
- `UpdateWarehouseLocationDto` — request cập nhật
- `WarehouseLocationSummaryDto` — response danh sách (id, compositeCode, warehouseName, capacity, currentCount, status)
- `WarehouseLocationDetailDto` — response chi tiết (bao gồm danh sách instruments)

## Ràng buộc validation

| Field | Rule |
|---|---|
| WarehouseId | Bắt buộc, Warehouse phải tồn tại và Active |
| Zone | Bắt buộc, 1 ký tự (A–Z) |
| Aisle | Bắt buộc, 1–2 chữ số |
| Rack | Bắt buộc, 1–2 chữ số |
| Bin | Bắt buộc, 1–2 chữ số |
| CompositeCode | Auto-generated: `{Zone}-{Aisle}-{Rack}-{Bin}`, duy nhất trong warehouse |
| Capacity | Bắt buộc, ≥ 1 |
| Status | Bắt buộc, enum Active/Inactive |

## Phân quyền

| Action | Roles được phép |
|---|---|
| Đọc danh sách | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF, REPAIR_TECHNICIAN |
| Tạo/Sửa/Xóa | ADMIN, WAREHOUSE_MANAGER |

## Tasks

- T-000 — Task template (KAN-21)

## Related

- `specs/features.md` §3 (FE2.2)
- `specs/domains.md` §2 (Domain 1 — Master Data)
- `adrs/0003-folder-structure.md` §5
