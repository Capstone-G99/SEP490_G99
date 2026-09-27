# FE1 — Instrument Types

## Mục đích

Quản lý danh mục loại nhạc cụ (grand piano, upright piano, keyboard, etc.).

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `InstrumentType` | `PianoBeauty.Domain.Entities` | `instrument_types` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Có thể sử dụng khi tạo/mời instrument |
| `Inactive` | Chỉ đọc, không chọn mới (archival over deletion) |

## Business rules

- `InstrumentTypeName` là duy nhất toàn hệ thống.
- Master data không xóa — chuyển sang `Inactive`.
- Xóa/thay đổi type khi đã có instrument referencing → `409 Conflict`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/instrument-types` | Danh sách instrument types (filter `?status=Active`) |
| GET | `/api/v1/instrument-types/{id}` | Chi tiết một instrument type |
| POST | `/api/v1/instrument-types` | Tạo instrument type mới |
| PUT | `/api/v1/instrument-types/{id}` | Cập nhật instrument type |
| PATCH | `/api/v1/instrument-types/{id}/status` | Đổi status (Active ↔ Inactive) |

## DTOs

- `InstrumentTypeDto` — response có id, name, description, status
- `CreateInstrumentTypeDto` — request tạo mới
- `UpdateInstrumentTypeDto` — request cập nhật
- `InstrumentTypeSummaryDto` — response danh sách (id, name)

## Ràng buộc validation

| Field | Rule |
|---|---|
| Name | Bắt buộc, 2–100 ký tự, duy nhất |
| Description | Tùy chọn, tối đa 500 ký tự |
| Status | Bắt buộc, enum Active/Inactive |

## Phân quyền

| Action | Roles được phép |
|---|---|
| Đọc danh sách | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF, REPAIR_TECHNICIAN |
| Tạo/Sửa/Xóa | ADMIN, WAREHOUSE_MANAGER |

## Tasks

- T-000 — Task template

## Related

- `specs/features.md` §2 (FE1.1)
- `specs/domains.md` §2 (Domain 1 — Master Data)
- `adrs/0003-folder-structure.md` §5
