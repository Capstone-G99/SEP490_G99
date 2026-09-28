# KAN-30 — Create Repair Order and Detail APIs

Tài liệu này mô tả phần triển khai KAN-30 cho `RepairOrder` và `RepairDetail`.

## 1. Chức năng

- CRUD API cho repair order.
- CRUD API cho repair detail thuộc một repair order.
- Kiểm tra instrument và technician trước khi tạo repair order.
- Quản lý trạng thái repair theo workflow của `docs/SPEC/database.md`.
- Bảo toàn repair history: không xóa vật lý repair order hoặc repair detail.

## 2. Quyền truy cập

| Permission | Quyền |
|---|---|
| `repair.read` | Xem repair order và repair detail |
| `repair.write` | Tạo, cập nhật repair order và repair detail |
| `repair.complete` | Hoàn tất repair order và cập nhật giá vốn instrument |

Development seeder cấp quyền repair cho `ADMIN`, `WAREHOUSE_MANAGER`, `REPAIR_TECHNICIAN` và role legacy `STAFF`. `BUSINESS_OWNER` và `WAREHOUSE_STAFF` có quyền đọc.

## 3. Repair order API

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/repair-orders` | `repair.read` |
| `GET` | `/api/v1/repair-orders/{id}` | `repair.read` |
| `POST` | `/api/v1/repair-orders` | `repair.write` |
| `PUT` | `/api/v1/repair-orders/{id}` | `repair.write` |
| `POST` | `/api/v1/repair-orders/{id}/complete` | `repair.complete` |
| `DELETE` | `/api/v1/repair-orders/{id}` | `repair.write` |

Danh sách hỗ trợ filter:

```text
instrumentId
technicianId
status=PENDING|IN_PROGRESS|COMPLETED|CANCELLED
```

### Tạo repair order

```http
POST /api/v1/repair-orders
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "instrumentId": 2,
  "technicianId": 4,
  "notes": "Piano requires refurbishment before resale"
}
```

Order mới luôn bắt đầu ở trạng thái `PENDING`.

Validation và business rules:

- Instrument phải tồn tại.
- Chỉ instrument có `Condition = USED` mới được đưa vào repair workflow.
- Instrument có status `SOLD` hoặc `SCRAPPED` không được tạo repair order.
- Technician phải là user đang active.
- Notes tối đa 1000 ký tự.

### Cập nhật trạng thái

```http
PUT /api/v1/repair-orders/{id}
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "technicianId": 4,
  "status": "IN_PROGRESS",
  "startDate": "2026-09-28T10:00:00Z",
  "completionDate": null,
  "notes": "Technician started repair"
}
```

Workflow hợp lệ:

```text
PENDING → IN_PROGRESS → COMPLETED
PENDING → CANCELLED
IN_PROGRESS → CANCELLED
```

Khi chuyển sang `IN_PROGRESS` bằng `PUT`, `startDate` được tự động gán nếu chưa truyền. Khi hoàn tất bằng `POST /api/v1/repair-orders/{id}/complete`, `completionDate` được tự động gán nếu chưa truyền và giá vốn instrument được tính lại trong cùng transaction. Không dùng `PUT` để chuyển sang `COMPLETED`. Chuyển trạng thái không hợp lệ trả `409 Conflict`.

## 4. Repair detail API

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/repair-details` | `repair.read` |
| `GET` | `/api/v1/repair-details/{id}` | `repair.read` |
| `POST` | `/api/v1/repair-details` | `repair.write` |
| `PUT` | `/api/v1/repair-details/{id}` | `repair.write` |
| `DELETE` | `/api/v1/repair-details/{id}` | `repair.write` |

Lọc detail:

```text
GET /api/v1/repair-details?repairOrderId={id}&status=PENDING
```

### Tạo repair detail

```json
{
  "repairOrderId": 1,
  "repairType": "KEYBOARD",
  "description": "Replace broken keyboard felts",
  "notes": "Check all keys after replacement"
}
```

Detail mới bắt đầu ở trạng thái `PENDING`. Không thể thêm hoặc cập nhật detail khi repair order đã `COMPLETED` hoặc `CANCELLED`.

`description` bắt buộc và tối đa 4000 ký tự; `repairType` tối đa 100 ký tự; notes tối đa 1000 ký tự.

## 5. Delete rules và HTTP status

Repair order, repair detail và repair part là historical records theo database specification. Vì vậy DELETE endpoint chỉ kiểm tra record tồn tại rồi trả `409 Conflict`, không xóa vật lý.

| Tình huống | Status |
|---|---:|
| Request hợp lệ khi tạo | `201 Created` |
| Request hợp lệ khi đọc/cập nhật | `200 OK` |
| Request sai validation | `400 Bad Request` |
| Instrument, technician hoặc repair order không tồn tại | `404 Not Found` |
| Thiếu JWT | `401 Unauthorized` |
| Thiếu permission | `403 Forbidden` |
| Vi phạm workflow hoặc cố xóa history | `409 Conflict` |

## 6. Dữ liệu test development

Development seeder đã có instrument dùng để test repair workflow:

```text
Inventory number: INV-DEMO-002
Condition: Used
Status: Reserved
Technician: technician@pianobeauty.local
```

Lấy ID thực tế bằng `GET /api/v1/instruments` và `GET /api/v1/users`, sau đó dùng các ID này trong request tạo repair order.

Không cần migration mới vì các bảng `RepairOrders` và `RepairDetails` đã tồn tại trong `InitialCreate` migration. Nếu database local chưa áp dụng migration:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

## 7. File chính

```text
backend/PianoBeauty.API/Controllers/RepairOrdersController.cs
backend/PianoBeauty.API/Controllers/RepairDetailsController.cs
backend/PianoBeauty.Application/Features/Repairs/
backend/PianoBeauty.Application/Common/Interfaces/IRepairOrderRepository.cs
backend/PianoBeauty.Application/Common/Interfaces/IRepairDetailRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/RepairOrderRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/RepairDetailRepository.cs
```
