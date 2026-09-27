# KAN-28 — Inspection Management APIs

Tài liệu này tập trung vào phần triển khai KAN-28:

- CRUD API cho `Inspection` và `InspectionItem`.
- Kiểm tra quan hệ với `Instrument` và `Inspector` trước khi ghi dữ liệu.
- Trả inspection detail kèm danh sách inspection items.
- Lọc inspection theo instrument, inspector và result.
- Bảo vệ API bằng `inspection.read` và `inspection.write`.
- Bảo toàn dữ liệu inspection lịch sử theo `docs/SPEC/database.md`.

## 1. Quyền truy cập

| Permission | Quyền |
|---|---|
| `inspection.read` | Xem inspection và inspection item |
| `inspection.write` | Tạo và cập nhật inspection, inspection item |

Seeder Development cấp hai quyền này cho `ADMIN`, `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `REPAIR_TECHNICIAN` và role legacy `STAFF`. `BUSINESS_OWNER` chỉ có quyền đọc.

## 2. API endpoints

### Inspection

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/inspections` | `inspection.read` |
| `GET` | `/api/v1/inspections/{id}` | `inspection.read` |
| `POST` | `/api/v1/inspections` | `inspection.write` |
| `PUT` | `/api/v1/inspections/{id}` | `inspection.write` |
| `DELETE` | `/api/v1/inspections/{id}` | `inspection.write` |

Query filter của `GET /inspections`:

```text
instrumentId
inspectorId
result=PASSED|FAILED
```

### Inspection item

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/inspection-items` | `inspection.read` |
| `GET` | `/api/v1/inspection-items/{id}` | `inspection.read` |
| `POST` | `/api/v1/inspection-items` | `inspection.write` |
| `PUT` | `/api/v1/inspection-items/{id}` | `inspection.write` |
| `DELETE` | `/api/v1/inspection-items/{id}` | `inspection.write` |

Lọc item theo inspection:

```text
GET /api/v1/inspection-items?inspectionId={inspectionId}
```

## 3. Request examples

### Tạo inspection

```http
POST /api/v1/inspections
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "instrumentId": 1,
  "inspectorId": 4,
  "inspectionType": "QUALITY",
  "result": "PASSED",
  "inspectionDate": "2026-09-27T12:00:00Z",
  "notes": "Quality inspection after repair"
}
```

### Tạo inspection item

```http
POST /api/v1/inspection-items
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "inspectionId": 1,
  "criterion": "Keyboard",
  "result": "PASSED",
  "notes": "All keys operate normally"
}
```

`GET /api/v1/inspections/{id}` trả cả thông tin instrument, inspector và danh sách items của inspection.

## 4. Validation và business rules

- `InstrumentId` phải tồn tại.
- `InspectorId` phải trỏ đến user đang active.
- `InspectionType` bắt buộc, tối đa 50 ký tự.
- `Result` hiện nhận `PASSED` hoặc `FAILED`.
- `Criterion` bắt buộc, tối đa 255 ký tự.
- Notes tối đa 1000 ký tự ở API layer.
- Request sai trả `400`; thiếu resource trả `404`; chưa đăng nhập trả `401`; thiếu permission trả `403`.

Theo phần Delete Rules của `docs/SPEC/database.md`, `inspections` và `inspection_items` là historical data phải được bảo toàn. Vì vậy DELETE endpoint được cung cấp để phản hồi đúng business rule nhưng trả `409 Conflict` thay vì xóa vật lý.

## 5. Seed data Development

Khi API chạy ở môi trường `Development`, seeder tạo một inspection mẫu:

```text
Marker: KAN28-DEMO-001
Instrument: INV-DEMO-001
Inspector: technician@pianobeauty.local
Result: PASSED
Items: Keyboard, Exterior, Pedal
```

Seed idempotent: khởi động API lại không tạo inspection hoặc item trùng.

Không cần migration mới vì `Inspections` và `InspectionItems` đã có trong migration hiện tại. Nếu database chưa áp dụng migration:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
dotnet run --project .\PianoBeauty.API
```

## 6. Kiểm thử đã thực hiện

- Build Release: thành công, 0 lỗi.
- GET danh sách inspection và inspection item: thành công.
- POST inspection và inspection item: `201 Created`.
- GET detail trả đúng item liên quan.
- PUT inspection và inspection item: `200 OK`.
- DELETE inspection/item: `409 Conflict` theo quy tắc bảo toàn lịch sử.
- Technician có quyền đọc inspection: `200 OK`.

## 7. Các file chính

```text
backend/PianoBeauty.API/Controllers/InspectionsController.cs
backend/PianoBeauty.API/Controllers/InspectionItemsController.cs
backend/PianoBeauty.Application/Features/Inspections/
backend/PianoBeauty.Application/Common/Interfaces/IInspectionRepository.cs
backend/PianoBeauty.Application/Common/Interfaces/IInspectionItemRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/InspectionRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/InspectionItemRepository.cs
```
