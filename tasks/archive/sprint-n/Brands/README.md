# FE1 — Brands

## Mục đích

Quản lý danh mục hãng sản xuất nhạc cụ (Yamaha, Steinway, Kawai, etc.).

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `Brand` | `PianoBeauty.Domain.Entities` | `brands` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Có thể sử dụng khi tạo/mời instrument |
| `Inactive` | Chỉ đọc, không chọn mới (archival over deletion) |

## Business rules

- `BrandName` là duy nhất toàn hệ thống.
- Master data không xóa — chuyển sang `Inactive`.
- Xóa/thay đổi brand khi đã có instrument referencing → `409 Conflict`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/brands` | Danh sách brands (filter `?status=Active`) |
| GET | `/api/v1/brands/{id}` | Chi tiết một brand |
| POST | `/api/v1/brands` | Tạo brand mới |
| PUT | `/api/v1/brands/{id}` | Cập nhật brand |
| PATCH | `/api/v1/brands/{id}/status` | Đổi status (Active ↔ Inactive) |

## DTOs

- `BrandDto` — response có id, name, countryOfOrigin, description, status
- `CreateBrandDto` — request tạo mới
- `UpdateBrandDto` — request cập nhật
- `BrandSummaryDto` — response danh sách (id, name)

## Ràng buộc validation

| Field | Rule |
|---|---|
| Name | Bắt buộc, 2–100 ký tự, duy nhất |
| CountryOfOrigin | Tùy chọn, tối đa 100 ký tự |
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
