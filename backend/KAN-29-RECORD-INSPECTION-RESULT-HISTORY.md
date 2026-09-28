# KAN-29 — Record Inspection Result and History

Tài liệu này mô tả phần triển khai KAN-29 cho workflow hoàn tất inspection và tra cứu lịch sử inspection của instrument.

## 1. Chức năng

- Hoàn tất inspection bằng một request gồm kết quả tổng thể và danh sách tiêu chí.
- Lưu inspection cùng các `InspectionItem` trong một database transaction.
- Tra cứu toàn bộ lịch sử inspection của một instrument theo thứ tự thời gian.
- Giữ nguyên quy tắc bảo toàn dữ liệu lịch sử: không xóa vật lý inspection đã ghi nhận.

## 2. API hoàn tất inspection

```http
POST /api/v1/inspections/complete
Authorization: Bearer <token>
Content-Type: application/json
```

Quyền yêu cầu: `inspection.write`.

Request mẫu:

```json
{
  "instrumentId": 1,
  "inspectorId": 4,
  "inspectionType": "QUALITY",
  "result": "PASSED",
  "inspectionDate": "2026-09-28T10:00:00Z",
  "notes": "Inspection completed after repair",
  "items": [
    {
      "criterion": "Keyboard",
      "result": "PASSED",
      "notes": "All keys operate normally"
    },
    {
      "criterion": "Pedal",
      "result": "PASSED",
      "notes": "Pedals operate normally"
    }
  ]
}
```

Response thành công: `201 Created`, trả về inspection đã lưu cùng các inspection item.

Validation:

- `instrumentId` phải trỏ tới instrument tồn tại.
- `inspectorId` phải trỏ tới user đang active.
- `inspectionType` bắt buộc, tối đa 50 ký tự.
- `result` và result của từng item chỉ nhận `PASSED` hoặc `FAILED`.
- Phải có ít nhất một item; `criterion` trong cùng inspection không được trùng nhau.
- `criterion` tối đa 255 ký tự; notes tối đa 1000 ký tự.

Nếu instrument hoặc inspector không tồn tại, API trả `404`. Request không hợp lệ trả `400`.

## 3. API lịch sử inspection

```http
GET /api/v1/inspections/history?instrumentId=1
Authorization: Bearer <token>
```

Quyền yêu cầu: `inspection.read`.

API trả về danh sách inspection của instrument theo `inspectionDate` tăng dần. Mỗi bản ghi bao gồm:

- thông tin instrument và inspector;
- kết quả tổng thể của inspection;
- thời điểm inspection;
- danh sách tiêu chí và kết quả từng tiêu chí.

Instrument không tồn tại trả `404`; thiếu quyền trả `403`; chưa đăng nhập trả `401`.

## 4. Transaction và bảo toàn lịch sử

`POST /api/v1/inspections/complete` thêm header `Inspection` và toàn bộ `InspectionItem` trong cùng transaction. Transaction được thực thi thông qua EF Core execution strategy để tương thích với MySQL retry-on-failure. Nếu lưu một phần bị lỗi, transaction rollback để không tạo inspection thiếu item.

Inspection là dữ liệu lịch sử. Endpoint DELETE đã có từ KAN-28 nhưng trả `409 Conflict` thay vì xóa vật lý.

Không cần migration mới vì KAN-28 đã tạo bảng `Inspections` và `InspectionItems`. Nếu database local chưa áp dụng migration hiện tại:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

## 5. Kiểm thử nhanh

1. Đăng nhập bằng user có quyền `inspection.write` để lấy JWT.
2. Gửi request `POST /api/v1/inspections/complete` với một `instrumentId`, `inspectorId` hợp lệ và ít nhất một item.
3. Gọi `GET /api/v1/inspections/history?instrumentId={id}`.
4. Kiểm tra response có inspection vừa tạo và đầy đủ các item theo đúng thứ tự thời gian.
5. Thử bỏ `items`, dùng result sai hoặc dùng instrument không tồn tại để kiểm tra `400`/`404`.

## 6. File chính

```text
backend/PianoBeauty.API/Controllers/InspectionsController.cs
backend/PianoBeauty.Application/Features/Inspections/Commands/CompleteInspectionCommand.cs
backend/PianoBeauty.Application/Features/Inspections/Queries/GetInspectionHistoryQuery.cs
backend/PianoBeauty.Application/Features/Inspections/DTOs/InspectionDto.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/InspectionRepository.cs
```
