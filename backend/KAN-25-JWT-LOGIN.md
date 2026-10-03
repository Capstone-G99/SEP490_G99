# KAN-25 — JWT Token Generation and Login API

> Database creation and MySQL account setup are documented in [SETUP_GUIDE.md](../SETUP_GUIDE.md). Tài liệu này chỉ tập trung vào việc cấu hình, seed và kiểm thử chức năng KAN-25.

Task KAN-25 bao gồm:

- Đăng nhập bằng email/password.
- Hash và verify password bằng BCrypt.
- Sinh JWT access token.
- Kiểm tra user/role.
- Khóa tài khoản sau nhiều lần đăng nhập sai.
- Seed dữ liệu local để test API.

## 1. Cấu hình User Secrets

Chạy từ thư mục project API:

```powershell
cd backend/PianoBeauty.API

dotnet user-secrets init

dotnet user-secrets set `
  "ConnectionStrings:DefaultConnection" `
  "Server=localhost;Port=3306;Database=PianoBeautyDb;Uid=pianobeauty;Pwd=<your-local-password>;SslMode=None;"
```

Tạo JWT secret ngẫu nhiên:

```powershell
$bytes = [byte[]]::new(48)
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
$jwtSecret = [Convert]::ToBase64String($bytes)

dotnet user-secrets set "Jwt:Secret" $jwtSecret
```

Kiểm tra key đã được lưu:

```powershell
dotnet user-secrets list
```

Kết quả cần có:

```text
ConnectionStrings:DefaultConnection = ...
Jwt:Secret = ...
```

Không commit giá trị secret lên Git.

## 2. Chạy migration

Trước tiên cần cấu hình `Jwt:Secret`, vì API startup project sẽ đọc cấu hình JWT khi EF Core chạy.

Chạy từ thư mục `backend`:

```powershell
cd backend

dotnet ef database update `
  --project .\PianoBeauty.Infrastructure `
  --startup-project .\PianoBeauty.API
```

Trong đó:

- `--project`: project chứa `DbContext` và migration.
- `--startup-project`: project API chứa connection string và cấu hình JWT.

Kiểm tra migration trong MySQL Workbench:

```sql
USE PianoBeautyDb;

SHOW TABLES;

SELECT * FROM __EFMigrationsHistory;
```

Để kiểm tra các cột phục vụ khóa đăng nhập:

```sql
SHOW COLUMNS FROM Users LIKE 'FailedLoginAttempts';
SHOW COLUMNS FROM Users LIKE 'LockedUntil';
```

## 3. Seed dữ liệu để test login

Khi API chạy ở môi trường `Development`, seeder sẽ tự tạo:

| Email | Password | Role |
|---|---|---|
| `admin@pianobeauty.local` | `PianoDev123!` | `ADMIN` |
| `staff@pianobeauty.local` | `PianoStaff123!` | `STAFF` |

Seeder nằm tại:

```text
backend/PianoBeauty.Infrastructure/Persistence/DevelopmentDataSeeder.cs
```

Seeder tạo:

- Role `ADMIN`.
- Role `STAFF`.
- User admin đang active.
- User staff đang active.
- Password được hash bằng BCrypt.

Seeder không tạo bản ghi trùng nếu API được chạy lại.

> Các tài khoản này chỉ dùng cho local development, không dùng cho production.

## 4. Chạy API

Từ thư mục `backend`:

```powershell
dotnet run --project .\PianoBeauty.API
```

API cần chạy ở môi trường `Development` để seeder hoạt động. Khi dùng `dotnet run` với cấu hình local mặc định, môi trường thường là Development.

Mở Swagger theo URL hiển thị trong terminal, ví dụ:

```text
http://localhost:5050/swagger
```

## 5. Test API login

### Endpoint

```http
POST /api/v1/auth/login
Content-Type: application/json
```

### Request

```json
{
  "email": "admin@pianobeauty.local",
  "password": "PianoDev123!"
}
```

Hoặc tài khoản staff:

```json
{
  "email": "staff@pianobeauty.local",
  "password": "PianoStaff123!"
}
```

### Response thành công

HTTP status: `200 OK`

```json
{
  "accessToken": "eyJ...",
  "expiresIn": 900,
  "tokenType": "Bearer",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@pianobeauty.local",
    "fullName": "Local Administrator",
    "role": "ADMIN"
  }
}
```

## 6. Các HTTP status chính

| Trường hợp | Status |
|---|---:|
| Email/password hợp lệ | `200 OK` |
| Request thiếu hoặc sai định dạng | `400 Bad Request` |
| Email/password không đúng | `401 Unauthorized` |
| User không hoạt động | `403 Forbidden` |
| User đang bị khóa hoặc đạt 5 lần đăng nhập sai | `429 Too Many Requests` |

Cơ chế khóa tài khoản:

- Mỗi lần password sai, `FailedLoginAttempts` tăng lên 1.
- Đạt 5 lần sai, user bị khóa trong 30 phút.
- Đăng nhập thành công sẽ reset số lần sai về 0.

## 7. Test bằng PowerShell

Thay `<port>` bằng port API thực tế:

```powershell
$body = @{
    email = "admin@pianobeauty.local"
    password = "PianoDev123!"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://localhost:<port>/api/v1/auth/login" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

## 8. Lỗi thường gặp

### `Unknown column 'u.FailedLoginAttempts'`

Database chưa chạy migration mới. Chạy lại:

```powershell
cd backend

dotnet ef database update `
  --project .\PianoBeauty.Infrastructure `
  --startup-project .\PianoBeauty.API
```

### `Jwt:Secret chưa được cấu hình`

Cấu hình lại secret:

```powershell
cd backend/PianoBeauty.API

dotnet user-secrets set "Jwt:Secret" "your-secret-at-least-32-characters"
```

### Login trả `401`

Kiểm tra user đã được seed chưa:

```sql
USE PianoBeautyDb;

SELECT UserId, Username, Email, IsActive, RoleId
FROM Users;
```

Sau đó dùng đúng thông tin:

```text
Email: admin@pianobeauty.local
Password: PianoDev123!
```

### `Unable to retrieve project metadata`

Đảm bảo chạy lệnh từ thư mục `backend` và dùng đúng đường dẫn:

```powershell
cd backend

dotnet ef database update `
  --project .\PianoBeauty.Infrastructure `
  --startup-project .\PianoBeauty.API
```

## 9. Checklist hoàn thành KAN-25

- [ ] Database đã được tạo theo `SETUP_GUIDE.md`.
- [ ] Connection string đã lưu bằng User Secrets.
- [ ] `Jwt:Secret` đã được lưu bằng User Secrets.
- [ ] Migration đã chạy thành công.
- [ ] Bảng `Users` và `Roles` đã được tạo.
- [ ] Seeder đã tạo user test.
- [ ] Login hợp lệ trả về JWT access token.
- [ ] Login sai trả về `401`.
- [ ] Request không hợp lệ trả về `400`.
- [ ] Cơ chế khóa sau 5 lần đăng nhập sai hoạt động.
