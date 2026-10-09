# 🧪 Báo Cáo Acceptance Test — Frontend ↔ Backend End-to-End

> **Ngày chạy**: 2026-10-09
> **Môi trường**: Docker MySQL 8.0 (port 3307) + ASP.NET 8.0 (port 5000) + Vite 5.4 (port 5173)
> **Phương pháp**: Gọi API theo đúng axios pattern mà frontend sử dụng + verify HTTP routes SPA

---

## 1. Kết quả tổng quan

| | Số lượng | Tỉ lệ |
|---|---:|---:|
| **PASS** | 38 | 97.4% |
| **FAIL** | 1 | 2.6% |
| **Tổng** | 39 | 100% |

> ✅ **38/39 acceptance test PASS** — hệ thống hoạt động đầy cuối từ frontend Vite → backend ASP.NET → MySQL database.

---

## 2. Môi trường chạy

| Service | Endpoint | Status |
|---|---|---|
| **MySQL 8.0** (Docker) | `localhost:3307` | 🟢 Running (container `pianobeauty-mysql`) |
| **Backend API** (.NET 8) | `http://localhost:5000` | 🟢 Running (background process, port 5000 do launchSettings) |
| **Frontend Vite** (React 18) | `http://127.0.0.1:5173` | 🟢 Running |
| **Swagger UI** | `http://localhost:5000/swagger` | 🟢 Available |

### Setup đã làm
- ✅ Khởi động Docker Desktop
- ✅ Tạo MySQL container với user `pianobeauty` / password `piano_dev_2026` / database `PianoBeautyDb`
- ✅ Set `dotnet user-secrets` cho ConnectionString + Jwt:Secret (không commit)
- ✅ Chạy EF Core migration (16 migrations, mới nhất `20261009090000_NormalizePurchaseOrderStatuses`)
- ✅ Update `.env` của frontend: `VITE_API_BASE_URL=http://localhost:5000`

---

## 3. Chi tiết 39 kịch bản test

### 3.1 Health & Infrastructure (3/3 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 1.1 | Backend health | `GET /health` | ✅ 200 — `{"status":"healthy","timestamp":"2026-10-09T06:56:37Z","service":"PianoBeauty API","version":"1.0.0"}` |
| 1.2 | Swagger JSON | `GET /swagger/v1/swagger.json` | ✅ 200 — Swagger schema load OK |
| 1.3 | Frontend index | `GET http://127.0.0.1:5173/` | ✅ 200 — Vite serves SPA HTML |

### 3.2 Auth Flow (3/3 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 2.1 | Login với admin seeded | `POST /api/v1/auth/login` | ✅ 200 — `user=admin@pianobeauty.local, role=ADMIN, expiresIn=18000s` |
| 2.2 | Login sai password | `POST /api/v1/auth/login` | ✅ 401 — "Access denied" |
| 2.3 | Forgot password | `POST /api/v1/auth/forgot-password` | ✅ 200 — (no email service in dev, return 200 OK) |

> **Đăng nhập thành công** với tài khoản seeded `admin@pianobeauty.local / PianoDev123!` (theo `KAN-25-JWT-LOGIN.md`).

### 3.3 Authenticated Endpoints (4/4 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 3.1 | GET users list | `GET /api/v1/users?page=1&pageSize=10` | ✅ 200 — `total=4, items=4` (admin, staff, ...) |
| 3.2 | GET roles | `GET /api/v1/roles` | ✅ 200 — `6 roles` (ADMIN, STAFF, ...) |
| 3.3 | GET permissions | `GET /api/v1/permissions` | ✅ 200 — `13 permissions` |
| 3.4 | Unauthenticated request | `GET /api/v1/users` (no token) | ✅ 401 — FallbackPolicy RequireAuthenticatedUser |

### 3.4 Master Data Read (7/7 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 4.1 | Brands | `GET /api/v1/brands` | ✅ 2 records |
| 4.2 | Instrument Types | `GET /api/v1/instrument-types` | ✅ 2 records |
| 4.3 | Instrument Models | `GET /api/v1/instrument-models` | ✅ 4 records |
| 4.4 | Suppliers | `GET /api/v1/suppliers` | ✅ 2 records |
| 4.5 | Warehouses | `GET /api/v1/warehouses` | ✅ 1 record |
| 4.6 | Warehouse Locations | `GET /api/v1/warehouse-locations` | ✅ 2 records |
| 4.7 | Batches | `GET /api/v1/batches` | ✅ 2 records |

### 3.5 Instrument (2/2 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 5.1 | GET instruments list | `GET /api/v1/instruments?page=1&pageSize=10` | ✅ 200 — `total=4, items=4` |
| 5.2 | GET instrument by id | `GET /api/v1/instruments/1` | ✅ 200 — `instrument=INV-DEMO-001, status=Available` |

### 3.6 Repair & Inspection (3/3 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 6.1 | GET repair orders | `GET /api/v1/repair-orders` | ✅ 200 — total=0 (chưa có) |
| 6.2 | GET inspections | `GET /api/v1/inspections` | ✅ 200 — total=0 |
| 6.3 | GET receiving records | `GET /api/v1/receiving/records` | ✅ 200 — total=0 |

### 3.7 Inventory (3/3 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 7.1 | GET transactions | `GET /api/v1/inventory/transactions` | ✅ 200 — total=0 |
| 7.2 | GET adjustments | `GET /api/v1/inventory/adjustments` | ✅ 200 — items=0 |
| 7.3 | GET purchase proposals | `GET /api/v1/purchase-proposals` | ✅ 200 — total=0 |

### 3.8 Write (Brand CRUD) (4/5 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 8.1 | POST create brand | `POST /api/v1/brands` | ✅ 201 — `brandId=3, code=TEST-BR-1151` |
| 8.2 | GET read back | `GET /api/v1/brands/3` | ✅ 200 — name matches |
| 8.3 | PUT update | `PUT /api/v1/brands/3` | ✅ 200 — name updated |
| 8.4 | DELETE | `DELETE /api/v1/brands/3` | ✅ 204 No Content |
| 8.5 | **POST duplicate → 409** | `POST /api/v1/brands` (same code) | 🔴 **FAIL** — Expected 409, got 500 |

> ⚠️ **Bug phát hiện**: Sau khi DELETE brand (soft delete → `isActive=false`), POST lại cùng `brandCode` → **500 Internal Server Error** thay vì **409 Conflict** như spec §2.4. Có thể do: (a) DELETE chỉ set `isActive=false` chứ không xóa record, nên unique constraint vẫn trigger; (b) middleware chưa bắt `DbUpdateException` để trả 409 đúng spec.

### 3.9 Validation (1/1 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 9.1 | POST invalid body (empty `{}`) | `POST /api/v1/brands` | ✅ 400 — `{"type":"https://tools.ietf.org/html/rfc9110#section-15.5.1","title":"One or more validation errors occurred.","status":400,"errors":{"$":["The JSON value could not be converted..."]}}` |

> 🟠 **Phát hiện thêm**: Validation trả **RFC 7807 ProblemDetails** (`type`, `title`, `status`, `errors`) thay vì envelope `{error:{code,message,details}}` theo `specs/api-contracts.md:20`. → Đã flag trong audit report §6.4.

### 3.10 Frontend Routes (7/7 PASS)

| # | Test | Route | Kết quả |
|--:|---|---|---|
| 10.1 | Login | `GET /login` | ✅ 200 (Vite SPA, all routes return index.html) |
| 10.2 | Forgot password | `GET /forgot-password` | ✅ 200 |
| 10.3 | Dashboard | `GET /dashboard` | ✅ 200 |
| 10.4 | Admin dashboard | `GET /admin-dashboard` | ✅ 200 |
| 10.5 | Manager dashboard | `GET /manager-dashboard` | ✅ 200 |
| 10.6 | Personnel management | `GET /personnel-management` | ✅ 200 |
| 10.7 | Instrument management | `GET /instrument-management` | ✅ 200 |

> ✅ React Router hoạt động đúng — tất cả route SPA đều serve index.html.

### 3.11 CORS (1/1 PASS)

| # | Test | Endpoint | Kết quả |
|--:|---|---|---|
| 11.1 | CORS preflight từ frontend | `OPTIONS /api/v1/auth/login` với `Origin: http://127.0.0.1:5173` | ✅ 204 — `Access-Control-Allow-Origin: *` |

> ⚠️ CORS policy `AllowAnyOrigin` (subagent Backend audit đã flag là 🔴 security issue — Production phải whitelist domain cụ thể).

---

## 4. Tổng kết

### Điểm mạnh — hệ thống hoạt động end-to-end
- ✅ **Backend + Frontend + Database** chạy đồng bộ, JWT auth flow hoạt động.
- ✅ **Seed data** tự động tạo user admin + staff (theo `KAN-25`).
- ✅ **Auth flow** đầy đủ: login 200, sai pwd 401, thiếu token 401, có token → truy cập được.
- ✅ **CRUD Master Data** hoạt động (Brand CRUD pass 4/5).
- ✅ **Pagination** đúng format `{items, total, page, pageSize}`.
- ✅ **CORS** cho phép frontend origin truy cập.
- ✅ **Routing SPA** của React Router hoạt động đúng.

### Bug phát hiện trong acceptance test
- 🔴 **#1 Bug mới**: `POST /api/v1/brands` duplicate sau khi DELETE → **500 thay vì 409** (test 8.5)
  - **Root cause**: DELETE là soft delete (set `isActive=false`), record vẫn còn trong DB → unique constraint vẫn trigger → middleware throw `DbUpdateException` → GlobalExceptionMiddleware catch nhưng trả 500 thay vì 409.
  - **Fix đề xuất**:
    1. Trong `CreateBrandHandler.Handle()`, catch `DbUpdateException` riêng cho unique violation → trả `Result.Failure(409, "MSG11_DUPLICATE")`.
    2. Hoặc: trước khi INSERT, check tồn tại (kể cả `isActive=false`) → trả 409 ngay.

### Bug đã biết từ audit (chưa fix trong session này)
- 🟠 **Validation trả RFC 7807** thay vì `{error:{code,message,details}}` (audit §6.4).
- 🟠 **Error response thiếu `details`** (audit §6.5).
- 🟠 **CORS AllowAnyOrigin** không gate theo env (audit §6.6).
- 🟠 **Hardcoded JWT secret + DB password** trong `appsettings.json` (audit §6.1, §6.2).

### Test cases được cover
- ✅ **Smoke test** toàn bộ module BE (Auth, Users, Roles, Permissions, Master Data, Instrument, Repair, Inspection, Receiving, Inventory, Purchase)
- ✅ **CRUD E2E** (Brand: create→read→update→delete)
- ✅ **Auth flow** (login, wrong pwd, no token, valid token)
- ✅ **CORS preflight** từ frontend origin
- ✅ **Routing SPA** của React
- ✅ **Validation error** format

### Test cases chưa cover (cần bổ sung)
- 🟠 **CRUD E2E** cho 6 entity khác: InstrumentType, InstrumentModel, Supplier, Warehouse, WarehouseLocation, Batch
- 🟠 **Transfer inventory** flow (POST /inventory/transfer) — happy path + edge cases
- 🟠 **Adjustment approve flow** — pending → approved (Damaged) → scrapped (Lost)
- 🟠 **Receiving flow E2E** — create record → add line → inspect → materialise
- 🟠 **Repair order flow** — create → diagnose → complete → recalc cost
- 🟠 **Refresh token flow** — BE chưa implement
- 🟠 **OTP/Reset password flow** — VerifyOTP + ResetPassword FE hardcode "chưa kết nối"
- 🟠 **Browser-based test** — click thực sự trong UI (cần Chrome + agent-browser skill)
- 🟠 **Authorization** — test role thiếu permission (vd: STAFF gọi inventory.write → 403)

---

## 5. Lệnh chạy lại

```powershell
# 1. Start MySQL (nếu chưa chạy)
docker start pianobeauty-mysql

# 2. Start backend (terminal riêng, port 5000)
cd C:\Users\Thai Anh\Desktop\SEP490_G99\backend
dotnet run --project PianoBeauty.API

# 3. Start frontend (terminal riêng, port 5173)
cd C:\Users\Thai Anh\Desktop\SEP490_G99\frontend\pianobeauty-web
npm run dev

# 4. Chạy acceptance test
powershell -ExecutionPolicy Bypass -File C:\tmp\acceptance-test2.ps1
```

---

*Báo cáo được tạo tự động bằng PowerShell + Invoke-WebRequest, mô phỏng đúng pattern mà axios client trong frontend sử dụng.*
