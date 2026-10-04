# KAN-27 — User, Role và Permission APIs

Tài liệu này tập trung vào phần triển khai KAN-27:

- CRUD user, role và permission.
- Gán một role cho user.
- Cập nhật danh sách permission của role.
- Bảo vệ các API quản trị bằng permission của KAN-26.
- Không trả `PasswordHash` ra API.
- Deactivate user thay cho xóa vật lý tài khoản.

## 1. Phạm vi API

Tất cả endpoint trong tài liệu yêu cầu JWT của tài khoản có permission tương ứng.

| Nhóm | Endpoint | Permission |
|---|---|---|
| Users | `GET/POST /api/v1/users` | `user.manage` |
| Users | `GET/PUT/DELETE /api/v1/users/{id}` | `user.manage` |
| Users | `POST /api/v1/users/{id}/roles` | `user.manage` |
| Roles | `GET/POST /api/v1/roles` | `role.manage` |
| Roles | `GET/PUT/DELETE /api/v1/roles/{id}` | `role.manage` |
| Role permissions | `PATCH /api/v1/roles/{id}/permissions` | `role.manage` |
| Permissions | `GET/POST /api/v1/permissions` | `permission.manage` |
| Permissions | `GET/PUT/DELETE /api/v1/permissions/{id}` | `permission.manage` |

Các permission quản trị được seed cho role `ADMIN`. Các role khác không có quyền quản lý User/Role/Permission.

## 2. Cách chạy

KAN-27 không thêm bảng mới và không cần migration mới. Nếu database chưa được tạo bảng, chạy migration hiện có trước:

```powershell
cd backend
dotnet ef database update --project .\PianoBeauty.Infrastructure --startup-project .\PianoBeauty.API
dotnet run --project .\PianoBeauty.API
```

Seeder chỉ chạy trong môi trường `Development`. Khi API khởi động, các permission sau sẽ được tạo nếu chưa tồn tại:

| Code | Ý nghĩa |
|---|---|
| `user.manage` | Quản lý user, deactivate user và gán role |
| `role.manage` | Quản lý role và permission của role |
| `permission.manage` | Quản lý permission |

Tài khoản admin local:

```text
Email: admin@pianobeauty.local
Password: PianoDev123!
```

## 3. Test nhanh bằng Swagger

1. Gọi `POST /api/v1/auth/login` bằng tài khoản admin.
2. Bấm `Authorize` và nhập `Bearer <accessToken>`.
3. Gọi các endpoint quản trị trong nhóm Users, Roles và Permissions.

Ví dụ lấy danh sách:

```http
GET /api/v1/users?page=1&pageSize=20
GET /api/v1/roles
GET /api/v1/permissions
Authorization: Bearer <accessToken>
```

Danh sách user hỗ trợ filter:

```text
status=active|inactive
role=WAREHOUSE_STAFF
q=chuỗi tìm kiếm theo username, email hoặc fullName
page=1&pageSize=20
```

## 4. Luồng tạo role, permission và user

### Tạo permission

```http
POST /api/v1/permissions
Content-Type: application/json
Authorization: Bearer <admin-token>
```

```json
{
  "permissionCode": "report.view",
  "permissionName": "View reports",
  "description": "Allow viewing operational reports"
}
```

### Tạo role

```http
POST /api/v1/roles
Content-Type: application/json
Authorization: Bearer <admin-token>
```

```json
{
  "roleCode": "REPORT_VIEWER",
  "roleName": "Report Viewer",
  "description": "Can view reports"
}
```

### Gán permission cho role

`PATCH` nhận toàn bộ danh sách permission mới của role. Gửi danh sách rỗng sẽ xóa toàn bộ permission hiện tại của role.

```http
PATCH /api/v1/roles/{roleId}/permissions
Content-Type: application/json
Authorization: Bearer <admin-token>
```

```json
{
  "permissionIds": [
    8
  ]
}
```

### Tạo user

```http
POST /api/v1/users
Content-Type: application/json
Authorization: Bearer <admin-token>
```

```json
{
  "username": "report.user",
  "email": "report.user@pianobeauty.local",
  "password": "ReportUser123!",
  "fullName": "Report User",
  "phone": "0900000027",
  "roleId": 5
}
```

Mật khẩu được hash bằng BCrypt trước khi lưu. Username và email phải duy nhất.

### Gán lại role cho user

```http
POST /api/v1/users/{userId}/roles
Content-Type: application/json
Authorization: Bearer <admin-token>
```

```json
{
  "roleId": 4
}
```

Một user chỉ có một `RoleId`; gọi lại endpoint sẽ thay thế role hiện tại.

## 5. Quy tắc cập nhật và xóa

- `PUT /users/{id}` cập nhật username, email, họ tên, số điện thoại và trạng thái active.
- Password không được cập nhật qua API PUT user để tránh ghi nhầm plaintext; password flow thuộc phần authentication.
- `DELETE /users/{id}` là soft delete: cập nhật `IsActive = false`.
- Không thể xóa role đang được gán cho user; API trả `409`.
- Không thể xóa permission đang được gán cho role; API trả `409`.
- Code và tên User/Role/Permission trùng trả `409`.
- Dữ liệu request sai trả `400`.
- Không có JWT trả `401`; có JWT nhưng thiếu permission trả `403`.

## 6. Các file chính

```text
backend/PianoBeauty.API/Controllers/UsersController.cs
backend/PianoBeauty.API/Controllers/RolesController.cs
backend/PianoBeauty.API/Controllers/PermissionsController.cs

backend/PianoBeauty.Application/Features/Users/
backend/PianoBeauty.Application/Features/Roles/
backend/PianoBeauty.Application/Features/Permissions/

backend/PianoBeauty.Application/Common/Interfaces/IUserRepository.cs
backend/PianoBeauty.Application/Common/Interfaces/IRoleRepository.cs
backend/PianoBeauty.Application/Common/Interfaces/IPermissionRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/UserRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/RoleRepository.cs
backend/PianoBeauty.Infrastructure/Persistence/Repositories/PermissionRepository.cs
```

## 7. Kiểm thử đã thực hiện

- Build solution Release: thành công, 0 lỗi.
- Admin lấy được danh sách users, roles và permissions.
- Tạo, cập nhật và deactivate user thành công.
- Tạo role và permission thành công.
- Gán permission cho role thành công.
- Gán role cho user thành công.
- Technician gọi `GET /api/v1/roles`: `403 Forbidden`.
- Request chưa đăng nhập gọi `GET /api/v1/roles`: `401 Unauthorized`.
