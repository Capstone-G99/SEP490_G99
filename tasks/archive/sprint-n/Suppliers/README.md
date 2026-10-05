# FE1 — Suppliers

## Mục đích

Quản lý danh mục nhà cung cấp (vendors / sources cho instrument mới và cũ).

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `Supplier` | `PianoBeauty.Domain.Entities` | `suppliers` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Active` | Có thể sử dụng khi nhập hàng / tạo receiving record |
| `Inactive` | Chỉ đọc, không chọn mới (archival over deletion) |

## Supplier Types

| Type | Mô tả |
|---|---|
| `NewInstrument` | Nhà cung cấp instrument mới |
| `UsedInstrument` | Nguồn instrument đã qua sử dụng |
| `Both` | Cả hai |

## Business rules

- `SupplierName` là duy nhất toàn hệ thống.
- Master data không xóa — chuyển sang `Inactive`.
- Supplier đang được reference bởi instrument → không cho chuyển sang `Inactive` → `409 Conflict`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/suppliers` | Danh sách suppliers (filter `?status=&supplierType=`) |
| GET | `/api/v1/suppliers/{id}` | Chi tiết một supplier |
| GET | `/api/v1/suppliers/{id}/instruments` | Danh sách instruments đã nhập từ supplier |
| POST | `/api/v1/suppliers` | Tạo supplier mới |
| PUT | `/api/v1/suppliers/{id}` | Cập nhật supplier |
| PATCH | `/api/v1/suppliers/{id}/status` | Đổi status (Active ↔ Inactive) |

## DTOs

- `SupplierDto` — response có id, name, contactPerson, phone, email, address, supplierType, status
- `CreateSupplierDto` — request tạo mới
- `UpdateSupplierDto` — request cập nhật
- `SupplierSummaryDto` — response danh sách (id, name, supplierType)

## Ràng buộc validation

| Field | Rule |
|---|---|
| Name | Bắt buộc, 2–200 ký tự, duy nhất |
| ContactPerson | Tùy chọn, tối đa 100 ký tự |
| Phone | Tùy chọn, định dạng số điện thoại |
| Email | Tùy chọn, định dạng email hợp lệ |
| Address | Tùy chọn, tối đa 500 ký tự |
| SupplierType | Bắt buộc, enum NewInstrument/UsedInstrument/Both |
| Status | Bắt buộc, enum Active/Inactive |

## Phân quyền

| Action | Roles được phép |
|---|---|
| Đọc danh sách | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF |
| Tạo/Sửa/Xóa | ADMIN, WAREHOUSE_MANAGER |

## Tasks

- T-000 — Task template

## Related

- `specs/features.md` §2 (FE1.1)
- `specs/domains.md` §2 (Domain 1 — Master Data)
- `adrs/0003-folder-structure.md` §5
