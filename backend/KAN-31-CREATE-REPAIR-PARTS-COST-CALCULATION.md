# KAN-31 — Create Repair Parts and Cost Calculation

Tài liệu này mô tả phần triển khai KAN-31 cho `RepairPart` và tính chi phí sửa chữa.

## 1. Chức năng

- CRUD API cho `RepairPart` thuộc một `RepairDetail`.
- Server tự tính `totalCost = quantity × unitCost`; client không được tự quyết định tổng tiền.
- Khi part thay đổi, hệ thống tính lại `Instrument.CurrentCostPrice` dựa trên các repair order đã `COMPLETED`.
- Khi repair order chuyển sang `COMPLETED`, việc cập nhật trạng thái và tính lại current cost được thực hiện trong cùng transaction.
- Hỗ trợ xem chi phí của một repair order hoặc tổng chi phí parts của một instrument.
- Bảo toàn repair history: DELETE không xóa vật lý `RepairPart` và trả `409 Conflict`.

Theo `docs/SPEC/database.md`:

```text
Total Repair Parts Cost = SUM(all applicable repair_parts.total_cost)
Current Cost Price = Purchase Price + Total Repair Parts Cost
```

Chi phí nhân công, lương kỹ thuật viên, phí dịch vụ và giá bán không được cộng vào `CurrentCostPrice`.

## 2. Quyền truy cập

| Permission | Quyền |
|---|---|
| `repair.read` | Xem repair parts và cost summary |
| `repair.write` | Tạo và cập nhật repair parts |
| `repair.complete` | Hoàn tất repair order và cập nhật current cost price |

Các permission này đã được seed trong `DevelopmentDataSeeder` cùng với KAN-30.

## 3. Repair part API

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/repair-parts` | `repair.read` |
| `GET` | `/api/v1/repair-parts/{id}` | `repair.read` |
| `POST` | `/api/v1/repair-parts` | `repair.write` |
| `PUT` | `/api/v1/repair-parts/{id}` | `repair.write` |
| `DELETE` | `/api/v1/repair-parts/{id}` | `repair.write` |

Danh sách hỗ trợ filter:

```text
repairDetailId
repairOrderId
instrumentId
```

Ví dụ:

```http
GET /api/v1/repair-parts?repairOrderId=1
Authorization: Bearer <token>
```

### Tạo repair part

```http
POST /api/v1/repair-parts
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "repairDetailId": 1,
  "partName": "Keyboard felt",
  "quantity": 2,
  "unitCost": 200000,
  "notes": "Replace worn felts"
}
```

Response sẽ chứa:

```json
{
  "repairPartId": 1,
  "repairDetailId": 1,
  "repairOrderId": 1,
  "instrumentId": 2,
  "partName": "Keyboard felt",
  "quantity": 2,
  "unitCost": 200000,
  "totalCost": 400000
}
```

`totalCost` được server tính lại và không có trong request create/update. `quantity` phải lớn hơn `0`; `unitCost` không được âm; `partName` tối đa 255 ký tự.

Không thể tạo hoặc cập nhật part nếu repair order đã ở trạng thái `COMPLETED` hoặc `CANCELLED`.

### Cập nhật repair part

```http
PUT /api/v1/repair-parts/1
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "partName": "Keyboard felt premium",
  "quantity": 2.5,
  "unitCost": 250000,
  "notes": "Updated quantity after inspection"
}
```

Sau khi cập nhật, `totalCost` được tính lại. `CurrentCostPrice` chỉ cộng part vào giá vốn khi repair order liên quan đã `COMPLETED`.

### Delete

Repair part là dữ liệu lịch sử. Nếu record tồn tại, endpoint trả `409 Conflict` thay vì xóa vật lý để không làm mất căn cứ tính giá vốn.

## 4. Cost calculation API

| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/api/v1/repair-costs/repair-orders/{repairOrderId}` | `repair.read` |
| `GET` | `/api/v1/repair-costs/instruments/{instrumentId}` | `repair.read` |

### Cost của một repair order

```http
GET /api/v1/repair-costs/repair-orders/1
Authorization: Bearer <token>
```

Response:

```json
{
  "repairOrderId": 1,
  "instrumentId": 2,
  "purchasePrice": 15000000,
  "repairOrderPartsCost": 900000,
  "totalRepairPartsCost": 900000,
  "currentCostPrice": 15900000
}
```

`repairOrderPartsCost` chỉ là tổng parts của order đang xem. `totalRepairPartsCost` là tổng parts của các repair order đã `COMPLETED` áp dụng cho instrument đó.

### Cost của một instrument

```http
GET /api/v1/repair-costs/instruments/2
Authorization: Bearer <token>
```

Endpoint này dùng `purchasePrice` và toàn bộ repair parts của instrument để trả về `currentCostPrice` được tính theo đặc tả.

## 5. Quy trình test trên Swagger

1. Login bằng account có `repair.write`, ví dụ `technician@pianobeauty.local`, rồi bấm **Authorize** với JWT.
2. Gọi `GET /api/v1/instruments` để lấy `instrumentId` của instrument `Condition = USED`.
3. Tạo repair order bằng `POST /api/v1/repair-orders`.
4. Tạo repair detail bằng `POST /api/v1/repair-details` và dùng `repairOrderId` vừa tạo.
5. Tạo một hoặc nhiều part bằng `POST /api/v1/repair-parts`.
6. Kiểm tra `totalCost` trong response. Chuyển repair order sang `IN_PROGRESS` bằng `PUT /api/v1/repair-orders/{id}`, sau đó hoàn tất bằng `POST /api/v1/repair-orders/{id}/complete`.
7. Gọi cost endpoint để kiểm tra `currentCostPrice = purchasePrice + totalRepairPartsCost`.
8. Tạo repair order thứ hai cho cùng instrument, thêm part khác, hoàn tất order, rồi gọi cost theo instrument để kiểm tra tổng của nhiều repair order.
9. Dùng `PUT /api/v1/repair-parts/{id}` trước khi order hoàn tất để kiểm tra việc tính lại `totalCost`.
10. Dùng `DELETE /api/v1/repair-parts/{id}` để xác nhận hệ thống trả `409 Conflict`.

## 6. Database và transaction

Không cần migration mới vì bảng `RepairParts` và các cột `quantity`, `unit_cost`, `total_cost` đã có trong migration `InitialCreate`.

Khi database local chưa áp dụng migration, chạy từ thư mục `backend`:

```powershell
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

Create/update part và cập nhật `Instruments.CurrentCostPrice` được thực hiện trong một transaction có `CreateExecutionStrategy()`, phù hợp với MySQL retry strategy đang cấu hình trong API.

## 7. File chính

```text
backend/PianoBeauty.API/Controllers/RepairPartsController.cs
backend/PianoBeauty.API/Controllers/RepairCostsController.cs
backend/PianoBeauty.Application/Features/Repairs/Commands/CreateRepairPartCommand.cs
backend/PianoBeauty.Application/Features/Repairs/Commands/UpdateRepairPartCommand.cs
backend/PianoBeauty.Application/Features/Repairs/Queries/GetRepairCostSummaryQuery.cs
backend/PianoBeauty.Application/Common/Interfaces/IRepairPartRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/RepairPartRepository.cs
```
