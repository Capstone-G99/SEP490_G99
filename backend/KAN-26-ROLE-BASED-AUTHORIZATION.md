# KAN-26 — Role-based Authorization Middleware

Tài liệu này tập trung vào KAN-26:

- Bảo vệ API bằng JWT bearer.
- Kiểm tra quyền theo role và permission.
- Trả `401` khi chưa đăng nhập.
- Trả `403` khi đã đăng nhập nhưng không đủ quyền.
- Seed role, permission và tài khoản để kiểm thử.
- Cấu hình Swagger để gửi JWT.

Cấu hình database và JWT Secret xem tại [KAN-25-JWT-LOGIN.md](KAN-25-JWT-LOGIN.md) và [SETUP_GUIDE.md](../SETUP_GUIDE.md).

## 1. Chạy migration

Sau khi đã cấu hình connection string và `Jwt:Secret`, chạy từ thư mục `backend`:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

Migration tạo bảng nối:

```text
RolePermissions
-------------
RoleId
PermissionId
```

Kiểm tra:

```sql
USE PianoBeautyDb;
SHOW TABLES;
SELECT * FROM __EFMigrationsHistory;

SELECT r.RoleCode, p.PermissionCode
FROM RolePermissions rp
JOIN Roles r ON r.RoleId = rp.RoleId
JOIN Permissions p ON p.PermissionId = rp.PermissionId
ORDER BY r.RoleCode, p.PermissionCode;
```

## 2. Permission codes

| Permission | Ý nghĩa |
|---|---|
| `master-data.read` | Xem brands, instrument types, models, suppliers, batches, warehouses và locations. |
| `master-data.write` | Tạo, cập nhật và xóa master data. |
| `inventory.read` | Xem instruments. |
| `inventory.write` | Tạo, cập nhật, đổi trạng thái và xóa instruments. |

## 3. Role matrix

| Role | master-data.read | master-data.write | inventory.read | inventory.write |
|---|:---:|:---:|:---:|:---:|
| `ADMIN` | ✓ | ✓ | ✓ | ✓ |
| `BUSINESS_OWNER` | ✓ |  | ✓ |  |
| `WAREHOUSE_MANAGER` | ✓ | ✓ | ✓ | ✓ |
| `WAREHOUSE_STAFF` | ✓ |  | ✓ | ✓ |
| `REPAIR_TECHNICIAN` | ✓ |  | ✓ |  |
| `STAFF` | ✓ |  | ✓ | ✓ |

`STAFF` được giữ lại để tương thích dữ liệu development từ KAN-25.

## 4. Tài khoản seed

Khi API chạy ở môi trường `Development`, seeder tự tạo:

| Email | Password | Role |
|---|---|---|
| `admin@pianobeauty.local` | `PianoDev123!` | `ADMIN` |
| `manager@pianobeauty.local` | `PianoManager123!` | `WAREHOUSE_MANAGER` |
| `staff@pianobeauty.local` | `PianoStaff123!` | `WAREHOUSE_STAFF` |
| `technician@pianobeauty.local` | `PianoTechnician123!` | `REPAIR_TECHNICIAN` |

Seeder nằm tại:

```text
backend/PianoBeauty.Infrastructure/Persistence/DevelopmentDataSeeder.cs
```

Seeder có tính idempotent và password được hash bằng BCrypt. Các tài khoản trên chỉ dùng cho local development.

## 5. API được bảo vệ

### Master data

| Route group | GET | POST/PUT/DELETE |
|---|---|---|
| `/api/v1/brands` | master-data.read | master-data.write |
| `/api/v1/instrument-types` | master-data.read | master-data.write |
| `/api/v1/instrument-models` | master-data.read | master-data.write |
| `/api/v1/suppliers` | master-data.read | master-data.write |
| `/api/v1/batches` | master-data.read | master-data.write |
| `/api/v1/warehouses` | master-data.read | master-data.write |
| `/api/v1/warehouse-locations` | master-data.read | master-data.write |

### Instruments

| Route group | GET | POST/PUT/PATCH/DELETE |
|---|---|---|
| `/api/v1/instruments` | inventory.read | inventory.write |

Anonymous endpoints:

- `POST /api/v1/auth/login`
- `GET /health`

Các endpoint khác yêu cầu JWT.

## 6. Chạy và authorize trong Swagger

Chạy API:

```powershell
cd backend
dotnet run --project .\PianoBeauty.API
```

Mở Swagger theo URL trong terminal, ví dụ `http://localhost:5050/swagger`.

Lấy token:

```http
POST /api/v1/auth/login
Content-Type: application/json
```

```json
{
  "email": "manager@pianobeauty.local",
  "password": "PianoManager123!"
}
```

Trong Swagger:

1. Bấm `Authorize`.
2. Nhập `Bearer <accessToken>`.
3. Bấm Authorize.
4. Gọi API cần kiểm tra.

## 7. Các case cần kiểm thử

### Chưa đăng nhập

```http
GET /api/v1/brands
```

Kết quả: `401 Unauthorized`.

### Đã đăng nhập và đủ quyền

Dùng token của technician:

```http
GET /api/v1/brands
Authorization: Bearer <technician-token>
```

Kết quả: `200 OK`.

### Đã đăng nhập nhưng thiếu quyền

Dùng token của technician:

```http
POST /api/v1/brands
Authorization: Bearer <technician-token>
Content-Type: application/json
```

```json
{
  "brandCode": "KAN26-TEST",
  "brandName": "KAN26 Test Brand",
  "description": "Authorization test"
}
```

Kết quả: `403 Forbidden`.

### Manager có quyền ghi

Dùng token của manager với request POST ở trên. Khi dữ liệu hợp lệ, kết quả là `201 Created`.

## 8. Cách hoạt động

1. JWT từ KAN-25 chứa role code.
2. `PermissionAuthorizeAttribute` tạo policy theo permission code.
3. ASP.NET Authorization Middleware gọi `PermissionAuthorizationHandler`.
4. Handler lấy role từ JWT.
5. Handler kiểm tra bảng `RolePermissions`.
6. Đủ quyền thì request đi tiếp đến controller.
7. Thiếu token trả `401`; thiếu permission trả `403`.

Các file chính:

```text
backend/PianoBeauty.API/Authorization/PermissionAuthorizeAttribute.cs
backend/PianoBeauty.Infrastructure/Identity/Authorization/PermissionPolicyProvider.cs
backend/PianoBeauty.Infrastructure/Identity/Authorization/PermissionAuthorizationHandler.cs
backend/PianoBeauty.Domain/Entities/RolePermission.cs
backend/PianoBeauty.Infrastructure/Persistence/Configurations/RolePermissionConfiguration.cs
backend/PianoBeauty.Infrastructure/Persistence/DevelopmentDataSeeder.cs
```

## 9. Lỗi thường gặp

### API trả `401` dù đã login

Kiểm tra header:

```text
Authorization: Bearer <token>
```

Kiểm tra token chưa hết hạn và đã bấm Authorize trong Swagger.

### API trả `403`

Token hợp lệ nhưng role chưa có permission. Kiểm tra:

```sql
SELECT r.RoleCode, p.PermissionCode
FROM RolePermissions rp
JOIN Roles r ON r.RoleId = rp.RoleId
JOIN Permissions p ON p.PermissionId = rp.PermissionId
WHERE r.RoleCode = 'REPAIR_TECHNICIAN';
```

### `Table 'PianoBeautyDb.RolePermissions' doesn't exist`

Chạy migration:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
```

## 10. Checklist KAN-26

- [ ] Protected APIs yêu cầu JWT.
- [ ] Login và health check vẫn anonymous.
- [ ] Policy permission đã được đăng ký.
- [ ] Bảng `RolePermissions` đã được tạo.
- [ ] Role và permission được seed ở Development.
- [ ] Thiếu token trả `401`.
- [ ] Thiếu permission trả `403`.
- [ ] User đủ quyền gọi API thành công.
- [ ] Swagger có nút Authorize.
