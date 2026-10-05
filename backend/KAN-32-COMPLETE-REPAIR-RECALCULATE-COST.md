# KAN-32 — Complete Repair and Recalculate Current Cost Price

Tài liệu này mô tả phần triển khai KAN-32 cho việc hoàn tất repair order và cập nhật giá vốn hiện tại của instrument.

## 1. Chức năng

- Thêm workflow command để hoàn tất repair order.
- Chỉ repair order `IN_PROGRESS` mới được chuyển sang `COMPLETED`.
- Tự động gán `completionDate` nếu request không truyền.
- Tính lại `Instrument.CurrentCostPrice` từ purchase price và tổng repair parts của các repair order đã hoàn tất.
- Cập nhật trạng thái repair order và giá vốn instrument trong cùng transaction có EF execution strategy.
- Không cho phép dùng `PUT /api/v1/repair-orders/{id}` để bỏ qua workflow complete.

Công thức:

```text
Total Repair Parts Cost
= SUM(repair_parts.total_cost của các repair order COMPLETED)

Current Cost Price
= Purchase Price + Total Repair Parts Cost
```

`purchasePrice` không bị thay đổi. Chi phí nhân công, phí dịch vụ và giá bán không được cộng vào giá vốn.

## 2. Permission

| Permission | Quyền |
|---|---|
| `repair.complete` | Hoàn tất repair order và tính lại giá vốn instrument |

Development seeder cấp `repair.complete` cho `ADMIN`, `WAREHOUSE_MANAGER`, `REPAIR_TECHNICIAN` và role legacy `STAFF`. `BUSINESS_OWNER` và `WAREHOUSE_STAFF` không có quyền hoàn tất repair.

Sau khi seeder cập nhật permission, cần login lại để JWT mới chứa claim `repair.complete`.

## 3. Complete Repair API

```http
POST /api/v1/repair-orders/{id}/complete
Authorization: Bearer <token>
Content-Type: application/json
```

Request body:

```json
{
  "completionDate": "2026-09-28T15:30:00Z",
  "notes": "Repair completed and ready for re-inspection"
}
```

Có thể gửi body rỗng `{}` để hệ thống tự dùng `DateTime.UtcNow` làm `completionDate` và giữ nguyên notes cũ.

Response là `RepairOrderDto` với:

```json
{
  "repairOrderId": 1,
  "instrumentId": 2,
  "status": "COMPLETED",
  "completionDate": "2026-09-28T15:30:00Z"
}
```

### Validation và status code

| Tình huống | Status |
|---|---:|
| Hoàn tất thành công | `200 OK` |
| Thiếu hoặc sai JWT | `401 Unauthorized` |
| Không có `repair.complete` | `403 Forbidden` |
| Repair order không tồn tại | `404 Not Found` |
| Order không ở `IN_PROGRESS` | `409 Conflict` |
| Completion date trước start date | `400 Bad Request` |

Workflow hợp lệ:

```text
PENDING → IN_PROGRESS → COMPLETED
PENDING → CANCELLED
IN_PROGRESS → CANCELLED
```

Không thể chuyển trực tiếp `PENDING → COMPLETED`. Endpoint PUT cập nhật repair order cũng từ chối status `COMPLETED` và yêu cầu dùng endpoint complete chuyên biệt.

## 4. Transaction và cost recalculation

Khi complete:

```text
BEGIN TRANSACTION
    Update RepairOrder.Status = COMPLETED
    Calculate SUM(RepairPart.TotalCost) for completed orders of the instrument
    Update Instrument.CurrentCostPrice
COMMIT
```

Nếu một bước lỗi, transaction rollback để không xảy ra tình trạng repair order đã `COMPLETED` nhưng instrument chưa được cập nhật giá vốn.

Repair parts của các order đang `PENDING` hoặc `IN_PROGRESS` chưa được cộng vào `CurrentCostPrice`. Khi order hoàn tất, toàn bộ parts của order đó được tính vào giá vốn.

## 5. Quy trình test trên Swagger

1. Login bằng `technician@pianobeauty.local` hoặc `admin@pianobeauty.local` và bấm **Authorize** với JWT mới.
2. Lấy `instrumentId` của instrument `USED` bằng `GET /api/v1/instruments`.
3. Tạo repair order bằng `POST /api/v1/repair-orders`.
4. Chuyển order sang `IN_PROGRESS` bằng `PUT /api/v1/repair-orders/{id}`.
5. Tạo repair detail và repair parts theo tài liệu KAN-30/KAN-31.
6. Gọi `GET /api/v1/repair-costs/instruments/{instrumentId}` trước khi complete để thấy parts của order chưa được cộng vào giá vốn.
7. Gọi `POST /api/v1/repair-orders/{id}/complete`.
8. Gọi lại cost endpoint hoặc `GET /api/v1/instruments/{instrumentId}` để kiểm tra:

```text
currentCostPrice = purchasePrice + tổng totalCost của repair parts đã hoàn tất
```

9. Thử gọi `POST /complete` lần nữa hoặc complete order `PENDING` để xác nhận hệ thống trả `409 Conflict`.
10. Login bằng role chỉ có `repair.read` để xác nhận endpoint complete trả `403 Forbidden`.

## 6. Database và migration

Không cần migration mới. KAN-32 chỉ dùng các cột và quan hệ đã có trong `RepairOrders`, `RepairDetails`, `RepairParts` và `Instruments`.

Nếu database local chưa áp dụng migration hiện tại, chạy từ thư mục `backend`:

```powershell
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

## 7. File chính

```text
backend/PianoBeauty.API/Controllers/RepairOrdersController.cs
backend/PianoBeauty.Application/Features/Repairs/Commands/CompleteRepairCommand.cs
backend/PianoBeauty.Application/Features/Repairs/Commands/UpdateRepairOrderCommand.cs
backend/PianoBeauty.Application/Features/Repairs/DTOs/RepairDto.cs
backend/PianoBeauty.Application/Common/Security/PermissionCodes.cs
backend/PianoBeauty.Infrastructure/Persistence/DevelopmentDataSeeder.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/RepairOrderRepository.cs
```
