# FE1 — Instrument Models

## Mục đích

Quản lý danh mục model nhạc cụ (Yamaha C3, Steinway Model D, Kawai K-500, etc.). Mỗi model thuộc về một Brand và InstrumentType.

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `InstrumentModel` | `PianoBeauty.Domain.Entities` | `instrument_models` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Có thể sử dụng khi tạo instrument |
| `Inactive` | Chỉ đọc, không chọn mới (archival over deletion) |

## Business rules

- `(BrandId, InstrumentTypeId, ModelName)` là duy nhất toàn hệ thống.
- Model phải reference Brand và InstrumentType đang `Active`.
- Master data không xóa — chuyển sang `Inactive`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/instrument-models` | Danh sách models (filter `?brandId=&instrumentTypeId=&status=`) |
| GET | `/api/v1/instrument-models/{id}` | Chi tiết một model |
| GET | `/api/v1/instrument-models/{id}/instruments` | Danh sách instruments thuộc model |
| POST | `/api/v1/instrument-models` | Tạo model mới |
| PUT | `/api/v1/instrument-models/{id}` | Cập nhật model |
| PATCH | `/api/v1/instrument-models/{id}/status` | Đổi status (Active ↔ Inactive) |

## DTOs

- `InstrumentModelDto` — response có id, name, brandId, brandName, instrumentTypeId, instrumentTypeName, description, status
- `CreateInstrumentModelDto` — request tạo mới
- `UpdateInstrumentModelDto` — request cập nhật
- `InstrumentModelSummaryDto` — response danh sách

## Ràng buộc validation

| Field | Rule |
|---|---|
| Name | Bắt buộc, 2–100 ký tự |
| BrandId | Bắt buộc, Brand phải tồn tại và Active |
| InstrumentTypeId | Bắt buộc, InstrumentType phải tồn tại và Active |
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
