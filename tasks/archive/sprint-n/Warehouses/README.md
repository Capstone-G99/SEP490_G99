# FE2 — Warehouses

## Mục đích

Quản lý thông tin kho vật lý của PianoBeauty. Mỗi kho có warehouse manager phụ trách.

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `Warehouse` | `PianoBeauty.Domain.Entities` | `warehouses` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Đang hoạt động, có thể nhận hàng |
| `Inactive` | Không hoạt động, không nhận hàng mới (archival over deletion) |

## Business rules

- `WarehouseName` là duy nhất toàn hệ thống.
- Warehouse không xóa — chuyển sang `Inactive`.
- Warehouse có đang chứa instruments → không cho chuyển sang `Inactive` → `409 Conflict`.
- Mỗi warehouse có nhiều `WarehouseLocation` (bin/zone/aisle/rack).

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/warehouses` | Danh sách warehouses (filter `?status=`) |
| GET | `/api/v1/warehouses/{id}` | Chi tiết warehouse |
| GET | `/api/v1/warehouses/{id}/locations` | Danh sách locations trong warehouse |
| GET | `/api/v1/warehouses/{id}/instruments` | Tổng số instruments trong warehouse |
| GET | `/api/v1/warehouses/{id}/summary` | Tổng hợp: số locations, số instruments, tổng giá trị |
| POST | `/api/v1/warehouses` | Tạo warehouse mới |
| PUT | `/api/v1/warehouses/{id}` | Cập nhật warehouse |
| PATCH | `/api/v1/warehouses/{id}/status` | Đổi status (Active ↔ Inactive) |

## DTOs

- `WarehouseDto` — response có id, name, address, managerName, status
- `CreateWarehouseDto` — request tạo mới
- `UpdateWarehouseDto` — request cập nhật
- `WarehouseSummaryDto` — response danh sách (id, name, status, locationCount)
- `WarehouseDetailDto` — response chi tiết (bao gồm summary)

## Ràng buộc validation

| Field | Rule |
|---|---|
| Name | Bắt buộc, 2–200 ký tự, duy nhất |
| Address | Tùy chọn, tối đa 500 ký tự |
| ManagerName | Tùy chọn, tối đa 100 ký tự |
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
