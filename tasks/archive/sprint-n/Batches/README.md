# FE1 — Batches

## Mục đích

Quản lý lô nhập hàng (batch / shipment). Mỗi batch gom nhiều instruments được nhập từ một supplier trong một đợt.

## Entities

| Entity | Namespace | Bảng |
|---|---|---|
| `Batch` | `PianoBeauty.Domain.Entities` | `batches` |

## Trạng thái

| Status | Ý nghĩa |
|---|---|
| `Draft` | Đang chuẩn bị, chưa final |
| `Confirmed` | Đã xác nhận, đang chờ nhận hàng |
| `PartiallyReceived` | Một phần đã được nhận kho |
| `FullyReceived` | Toàn bộ đã được nhận kho |
| `Cancelled` | Đã hủy |

## Business rules

- Mỗi batch có một `SupplierId` và một `WarehouseId` đích.
- Một batch gồm nhiều instruments, mỗi instrument có `BatchId` reference.
- `BatchCode` format: `BAT-YYYYMM-####` (auto-generated).
- Batch status chuyển đổi: `Draft` → `Confirmed` → `PartiallyReceived` → `FullyReceived`. `Draft` có thể → `Cancelled`. `Confirmed` có thể → `Cancelled` nếu chưa nhận instrument nào.
- Không xóa batch đã có instruments → `409 Conflict`.

## API Endpoints

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/v1/batches` | Danh sách batches (filter `?supplierId=&warehouseId=&status=`) |
| GET | `/api/v1/batches/{id}` | Chi tiết batch + danh sách instruments |
| POST | `/api/v1/batches` | Tạo batch mới |
| PUT | `/api/v1/batches/{id}` | Cập nhật batch |
| PATCH | `/api/v1/batches/{id}/status` | Chuyển đổi status batch |
| DELETE | `/api/v1/batches/{id}` | Xóa batch (chỉ `Draft`, không có instruments) |

## DTOs

- `BatchDto` — response có id, batchCode, supplierId, supplierName, warehouseId, warehouseName, expectedDate, receivedDate, status, totalInstruments, notes
- `CreateBatchDto` — request tạo mới
- `UpdateBatchDto` — request cập nhật
- `BatchListDto` — response danh sách (id, batchCode, supplierName, status, totalInstruments)
- `BatchStatusChangeDto` — request đổi status

## Ràng buộc validation

| Field | Rule |
|---|---|
| BatchCode | Auto-generated, format `BAT-YYYYMM-####` |
| SupplierId | Bắt buộc, Supplier phải tồn tại và Active |
| WarehouseId | Bắt buộc, Warehouse phải tồn tại và Active |
| ExpectedDate | Tùy chọn, phải ≥ ngày hiện tại |
| Notes | Tùy chọn, tối đa 1000 ký tự |
| Status | Theo lifecycle: Draft → Confirmed → PartiallyReceived → FullyReceived / Cancelled |

## Phân quyền

| Action | Roles được phép |
|---|---|
| Đọc danh sách | ADMIN, WAREHOUSE_MANAGER, WAREHOUSE_STAFF |
| Tạo/Sửa/Xóa | ADMIN, WAREHOUSE_MANAGER |

## Tasks

- T-000 — Task template

## Related

- `specs/features.md` §2 (FE1.1) và FE6 (Receiving)
- `specs/domains.md` §2 (Domain 1 — Master Data)
- `adrs/0003-folder-structure.md` §5
