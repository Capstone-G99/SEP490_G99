# Cấu hình cho thành viên trong nhóm (in-team setup)

> Áp dụng cho repo `https://github.com/conqdinh94/SEP490_G99`.  
> Mục tiêu: clone → build → chạy Swagger trong ~5 phút, **không commit secret**.

---

## 1. Một lần duy nhất trên máy (one-time setup)

### Bước 1 — Clone

```bash
git clone https://github.com/conqdinh94/SEP490_G99.git
cd SEP490_G99
```

### Bước 2 — Tạo database MySQL

Mở MySQL Workbench hoặc command line:

```sql
CREATE DATABASE PianoBeautyDb
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### Bước 3 — Tạo user riêng cho PianoBeauty (khuyến nghị)

```sql
CREATE USER 'pianobeauty'@'localhost' IDENTIFIED BY 'piano_dev_2026';
GRANT ALL PRIVILEGES ON PianoBeautyDb.* TO 'pianobeauty'@'localhost';
FLUSH PRIVILEGES;
```

> Dùng user riêng (không phải `root`) để bảo mật và dễ audit.

### Bước 4 — Set connection string bằng `dotnet user-secrets`

User secrets là cách chính thức của .NET để lưu config local **không commit**:

```bash
cd backend/PianoBeauty.API

# Init (chỉ cần 1 lần - tạo file user-secrets id)
dotnet user-secrets init

# Set connection string - thay đổi theo user/password của bạn
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=PianoBeautyDb;Uid=pianobeauty;Pwd=piano_dev_2026;SslMode=None;"

# JWT secret for local development (use your own value; do not commit it)
dotnet user-secrets set "Jwt:Secret" "replace-with-a-long-local-development-secret-at-least-32-bytes"
```

Verify:
```bash
dotnet user-secrets list
# → ConnectionStrings:DefaultConnection = Server=...;Uid=pianobeauty;...
# → Jwt:Secret = replace-with-a-long-local-development-secret-at-least-32-bytes
```

> 🔒 User secrets được lưu ở `%APPDATA%\Microsoft\UserSecrets\<id>\secrets.json` (Windows) — **không bao giờ vào git**. Cài đặt này chỉ tồn tại trên máy bạn.

### Bước 5 — Tạo `appsettings.Development.json` (nếu cần)

Theo AGENT.md §6, file này **KHÔNG được commit** nếu có secret. Cách chuẩn:

```bash
# Từ backend/PianoBeauty.API/
```

Tạo file `appsettings.Development.json` (file này đã có trong `.gitignore`):

```json
{
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning"
    }
  }
}
```

> File này **rỗng**, không chứa connection string. Toàn bộ secret đi qua user-secrets (§4).

### Bước 6 — Build & Run

```bash
cd ../..   # về backend/
dotnet restore
dotnet build
dotnet run --project PianoBeauty.API
```

Mở **http://localhost:5050/swagger** 🎉

---

## 2. Quy tắc làm việc nhóm

### ✅ ĐƯỢC làm
- **Mỗi người tự set `dotnet user-secrets`** cho connection string của mình.
- **Commit `appsettings.json`** (file chính, có thể chứa connection string dev mặc định nếu team đồng ý).
- **Đổi password root** trên máy local tuỳ ý.

### ❌ KHÔNG được
- ❌ Commit `appsettings.Development.json` nếu có secret (AGENT.md §6).
- ❌ Commit `secrets.json` hoặc bất kỳ file nào chứa password thật.
- ❌ Hardcode JWT secret / SMTP password / Cloudinary key trong code (AGENT.md §6).
- ❌ Force-push `main` / `develop` (AGENT.md §6).

### 📋 Branch & Commit convention (AGENT.md §7)
- Branch: `feature/<US-ID>-<short-desc>` · `fix/<id>-<desc>` · `chore/...` · `docs/...`
- Commit: Conventional Commits → `feat(inventory): add FIFO endpoint (US-018)`
- PR target: `develop` (không push thẳng vào `main`)

---

## 3. Checklist khi thêm thành viên mới

Gửi cho người mới checklist này:

- [ ] Cài .NET 8 SDK (`dotnet --version` ≥ 8.0)
- [ ] Cài MySQL 8 và start service
- [ ] Tạo DB `PianoBeautyDb` (utf8mb4_unicode_ci)
- [ ] Clone repo
- [ ] Tạo user MySQL riêng (hoặc dùng root)
- [ ] `dotnet user-secrets set` cho connection string
- [ ] `dotnet build` → 0 errors
- [ ] `dotnet run --project PianoBeauty.API` → mở `/swagger`
- [ ] Test `/health` trả về `{"status":"healthy"}`
- [ ] Đọc `AGENT.md` để biết luật chơi

---

## 4. Khi có người hỏi "sao tao không chạy được?"

Chạy qua đúng thứ tự:

```bash
# 1. MySQL có chạy?
mysql -u pianobeauty -p -e "SHOW DATABASES;"

# 2. DB đã tạo?
mysql -u pianobeauty -p -e "USE PianoBeautyDb; SHOW TABLES;"

# 3. User secrets đã set?
cd backend/PianoBeauty.API && dotnet user-secrets list

# 4. Build OK?
dotnet build

# 5. Chạy và xem log
dotnet run --project PianoBeauty.API
```

Đưa người đó 4 output trên + screenshot console → debug trong 5 phút.

---

## 5. TL;DR (Quá lười đọc?)

```bash
git clone https://github.com/conqdinh94/SEP490_G99.git && cd SEP490_G99
mysql -u root -p -e "CREATE DATABASE PianoBeautyDb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cd backend/PianoBeauty.API
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=PianoBeautyDb;Uid=root;Pwd=YOUR_PWD;SslMode=None;"
cd ../..
dotnet run --project PianoBeauty.API
# → mở http://localhost:5050/swagger
```

---

*Quy tắc này tuân theo `AGENT.md` §6 (Forbidden list) và §2 (Hard rules).*
