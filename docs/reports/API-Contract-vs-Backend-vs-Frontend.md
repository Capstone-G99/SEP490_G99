# 📊 Báo cáo so sánh: API Contract ↔ Backend ↔ Frontend

> **Nguồn sự thật (SSoT)**: `specs/api-contracts.md` (v1)
> **Ngày đánh giá**: 2026-10-06
> **Phạm vi**: Toàn bộ endpoint trong API Contract, 20 controllers Backend, 14 pages Frontend.

---

## 1. Tóm tắt điều hành (Executive Summary)

| Hạng mục | API Contract (SSoT) | Backend đã ship | Frontend đã dùng API | Đánh giá |
|---|---|---|---|---|
| Tổng số chức năng (UC / Use Cases) | ~60 | ~40 | ~5 | 🟡 Mới có **auth** thực sự end-to-end |
| Tổng số endpoint REST | ~95 | **90** | **1** (`POST /auth/login`) | 🔴 Frontend **chưa gắn** với Backend |
| Mức độ hoàn thiện Backend | — | 🟢 **~95%** | — | Đầy đủ CRUD master + inventory + receiving + repair + inspection + user/role/perm |
| Mức độ hoàn thiện Frontend | — | — | 🔴 **~10%** | 13/14 page vẫn dùng **mock data in-file**; chỉ login gọi API thật |
| CORS | required | ✅ `AllowAnyOrigin` | ✅ axios hoạt động | 🟢 OK |

### Kết luận ngắn
- ✅ **Backend ≈ Production-ready** cho nhóm Master + Inventory + Receiving + Repair + Inspection + Auth + User/Role/Permission.
- ❌ **Frontend ≈ UI shell**: giao diện đẹp, có logic lọc/tìm kiếm phía client, **nhưng dữ liệu hoàn toàn là mock**. Đăng nhập thành công → chuyển trang thì trang đó hiển thị dữ liệu rỗng/mock — user sẽ tưởng hệ thống hỏng.
- ⚠️ **Khuyến nghị ưu tiên #1**: Nối từng page Frontend với API tương ứng (xem roadmap §7).

---

## 2. Chi tiết Backend ↔ API Contract (đếm theo section)

| # | Module (Contract) | Endpoints khai báo | Backend đã ship | Status | Ghi chú |
|---|---|---:|---:|:---:|---|
| 2 | **Auth** (`/auth/*`, `/me`) | 7 | 1 (`POST /auth/login`) | 🟡 | Thiếu: `logout`, `refresh`, `forgot-password`, `reset-password`, `GET /me`, `POST /me/change-password` |
| 2.7-2.8 | **User / Role / Permission** | 8 | 8 | 🟢 | Đủ CRUD + assign role + patch role-permissions |
| 3 | **FE1 Instrument Mgmt** | 7 | 5 | 🟡 | Có: list/get/create/update/delete, history, status. Thiếu: `PATCH .../status` (hiện trả `400` theo `API_TEST_RAW.md`) |
| 4 | **FE2 Inventory** | 8 | 5 | 🟡 | Có: transfer, transactions list, adjustments 4 endpoint (POST list, GET list, GET id, POST approve, POST reject). Thiếu: `assign-location`, `return`, `fifo-recommendation`, `inventory/stock/{id}` |
| 5 | **FE3 Repair Orders** | 13 | 4 | 🟠 | Có: CRUD cơ bản + complete. Thiếu: `my`, `assign`, `diagnosis`, `requirements`, `start`, `report-unrepairable`, `history`, `quality-check`, `approve`/`reject`, `parts` endpoint (chỉ có `/repair-details`, `/repair-parts` CRUD) |
| 6 | **FE4 Spare-Part** | 8 | 0 | 🔴 | Có controller `RepairPartsController` nhưng không phải spare-part catalog; **không có `SpareParts` entity hay controller** |
| 7 | **FE5 Purchase** | 6 | 0 | 🔴 | **Không có** controller. |
| 8 | **FE6 Receiving & Stocktake & Inspection** | 12 | 11 | 🟢 | Receiving đầy đủ (GET list, GET id, POST instruments/discrepancy/inspect). Inspection CRUD + complete + history. **Thiếu stocktake controller** (`POST /stocktakes`, `details`, `submit`, `review`, `reconcile`, `close`) |
| 9 | **FE7 Reports / Dashboard** | 6 | 0 | 🔴 | **Không có** controller reports |
| 10 | **FE8 User Audit** | 8 | 0 | 🔴 | `GET /audit-log` chưa có |
| 11 | **FE9 System Mgmt** | 5 | 0 | 🔴 | `configuration`, `health`, `health/deep`, `errors`, `metrics` đều thiếu |
| 12 | **External** | 3 | 0 | 🟡 | Cloudinary upload chưa có (OK vì spec ghi "confirm before freeze") |
| 13 | **Background jobs** | 4 | 0 | 🔴 | Chưa có |
| — | **Master data CRUD** | (đếm trong các section) | 7 controllers × 5 method = **35 endpoint** | 🟢 | Brands, InstrumentTypes, InstrumentModels, Suppliers, Warehouses, WarehouseLocations, Batches — đầy đủ |

**Tổng Backend**: 20 controllers, ~90 endpoint thực tế, **phủ ~60% Contract**. Thiếu chủ yếu: Stocktake workflow, Spare-Part catalog, Purchase, Reports/Dashboard, Audit, System, Jobs.

---

## 3. Chi tiết Frontend ↔ API Contract

### 3.1 Bảng nối (Frontend pages → API cần dùng)

| Frontend Page (route) | Vai trò | API Contract liên quan | Đã gọi API thật? | Data source hiện tại |
|---|---|---|:---:|---|
| `/login` | Login | `POST /auth/login` (§2.1) | ✅ | `authService.js → axiosClient` |
| `/forgot-password` | Quên MK | `POST /auth/forgot-password` (§2.4) | ❌ | UI only, không gọi API |
| `/verify-otp` | OTP | (custom flow) | ❌ | UI only |
| `/reset-password` | Reset MK | `POST /auth/reset-password` (§2.4) | ❌ | UI only |
| `/admin-dashboard` | Dashboard tổng | `GET /reports/dashboards/warehouse` + `business` (§9.1-9.2) | ❌ | **Hard-coded mock** (stats, revenueData, costGroups, operationStatuses, topPianos) |
| `/manager-dashboard` | Dashboard manager | (same + repair) | ❌ | **Hard-coded mock** (`inventoryData`, `stocktakeTasks`, `activities`) |
| `/personnel-management` | Q.lý nhân sự | `GET/POST/PUT/DELETE /users` + `roles` (§10.1-10.5) | ❌ | **Hard-coded mock** (`staffData` 5 user fake) |
| `/master-data` | Master data | 7 controllers | ❌ | UI tabs + modal **chưa gọi API** (chỉ `setIsSaved(true)`) |
| `/warehouse-location` | Kho | `GET /warehouses`, `GET /warehouse-locations` (§3) | ❌ | **Hard-coded mock** `selectedBin="B2-3"` |
| `/instrument-management` | Q.lý đàn | `GET/POST/PUT/PATCH/DELETE /instruments` + `/{id}/history` (§3) | ❌ | **Hard-coded mock** (`mockData` 4 instrument fake) |
| `/supplier-batch-management` | NCC + Lô | `GET /suppliers`, `GET /batches` (§3, Receiving §8.1) | ❌ | UI states `isMappingModalOpen`, `isSyncing` — không fetch |
| `/manager/inventory-task-assignment` | Phân công kho | `POST /repair-orders`, `POST .../assign` (§5.2, 5.4) | ❌ | **Hard-coded mock** (`STAFF_LIST`, `INVENTORY`, `LOCATIONS`) + localStorage |
| `/staff/inventory-stocktake` | Kiểm kê | `POST /stocktakes/*` (§8.5-8.9) | ❌ | **Hard-coded mock** + localStorage `ST-DEMO-001` |

### 3.2 Thống kê chi tiết Frontend

| Chỉ số | Giá trị |
|---|---|
| Tổng số page | 14 |
| Page gọi API thật (qua axios/fetch) | **1** (`Login.jsx`) |
| Page dùng mock data in-file | **9** (Dashboard, ManagerDashboard, PersonnelManagement, WarehouseLocation, InstrumentManagement, InventoryTaskAssignment, InventoryTaskStaff, SupplierBatchManagement, MasterData — `setIsSaved`) |
| Page dùng localStorage state-only | **4** (login flow: Forgot/Verify/Reset) |
| Service file (`api/`) | 2 (`axiosClient.js`, `authService.js`) — **không có service nào khác** |
| Hooks/custom hooks | 0 |

---

## 4. So sánh Endpoint-by-Endpoint (chi tiết)

### 4.1 Auth (§2)
| Endpoint | BE | LoC | Spec | Lưu ý |
|---|:---:|:---:|:---:|---|
| `POST /api/v1/auth/login` | ✅ | ✅ | ✅ | OK — đã verify login 200 cho 4 user |
| `POST /api/v1/auth/logout` | ❌ | ❌ | ✅ | Thiếu BE + FE |
| `POST /api/v1/auth/refresh` | ❌ | ❌ | ✅ | Thiếu |
| `POST /api/v1/auth/forgot-password` | ❌ | ❌ | ✅ | FE có UI (/forgot-password) nhưng không gọi API |
| `POST /api/v1/auth/reset-password` | ❌ | ❌ | ✅ | FE có UI (/reset-password) |
| `GET  /api/v1/me` | ❌ | ❌ | ✅ | Thiếu (cần để header hiển thị user) |
| `POST /api/v1/me/change-password` | ❌ | ❌ | ✅ | Thiếu |

### 4.2 User / Role / Permission (§2.7-2.8, KAN-27)
| Endpoint | BE | LoC | Spec |
|---|:---:|:---:|:---:|
| `GET    /api/v1/users` | ✅ | ❌ | ✅ |
| `POST   /api/v1/users` | ✅ | ❌ | ✅ |
| `GET    /api/v1/users/{id}` | ✅ | ❌ | ✅ |
| `PUT    /api/v1/users/{id}` | ✅ | ❌ | ✅ |
| `DELETE /api/v1/users/{id}` | ✅ | ❌ | ✅ |
| `POST   /api/v1/users/{id}/roles` | ✅ | ❌ | ✅ |
| `GET    /api/v1/roles` | ✅ | ❌ | ✅ |
| `POST   /api/v1/roles` | ✅ | ❌ | ✅ |
| `GET    /api/v1/roles/{id}` | ✅ | ❌ | ✅ |
| `PUT    /api/v1/roles/{id}` | ✅ | ❌ | ✅ |
| `DELETE /api/v1/roles/{id}` | ✅ | ❌ | ✅ |
| `PATCH  /api/v1/roles/{id}/permissions` | ✅ | ❌ | ✅ |
| `GET    /api/v1/permissions` | ✅ | ❌ | ✅ |
| `POST   /api/v1/permissions` | ✅ | ❌ | ✅ |
| `GET    /api/v1/permissions/{id}` | ✅ | ❌ | ✅ |
| `PUT    /api/v1/permissions/{id}` | ✅ | ❌ | ✅ |
| `DELETE /api/v1/permissions/{id}` | ✅ | ❌ | ✅ |
**→ BE đủ, FE chỉ hiển thị mock. Cần nối `PersonnelManagement.jsx`.**

### 4.3 Master Data (§2.7, KAN-26)
| Controller | List | Get | Create | Update | Delete | FE page |
|---|:---:|:---:|:---:|:---:|:---:|---|
| Brands | ✅ | ✅ | ✅ | ✅ | ✅ | `/master-data` |
| InstrumentTypes | ✅ | ✅ | ✅ | ✅ | ✅ | `/master-data` |
| InstrumentModels | ✅ | ✅ | ✅ | ✅ | ✅ | `/master-data` |
| Suppliers | ✅ | ✅ | ✅ | ✅ | ✅ | `/supplier-batch-management` |
| Batches | ✅ | ✅ | ✅ | ✅ | ✅ | `/supplier-batch-management` |
| Warehouses | ✅ | ✅ | ✅ | ✅ | ✅ | `/warehouse-location` |
| WarehouseLocations | ✅ | ✅ | ✅ | ✅ | ✅ | `/warehouse-location` |
**→ BE đủ CRUD. FE chưa gắn.**

### 4.4 Instrument (§3, FE1)
| Endpoint | BE | Spec | FE page |
|---|:---:|:---:|---|
| `GET    /api/v1/instruments` | ✅ | ✅ | `/instrument-management` ❌ |
| `GET    /api/v1/instruments/{id}` | ✅ | ✅ | (modal detail) ❌ |
| `POST   /api/v1/instruments` | ✅ | ✅ | ❌ |
| `PUT    /api/v1/instruments/{id}` | ✅ | ✅ (Contract ghi `PATCH` — nhẹ khác biệt) | ❌ |
| `PATCH  /api/v1/instruments/{id}/status` | ✅ | ✅ | ❌ (đã verify trả 400 theo test log) |
| `DELETE /api/v1/instruments/{id}` | ✅ | ✅ | ❌ |
| `GET    /api/v1/instruments/{id}/history` | ✅ | ✅ | ❌ |

### 4.5 Inventory (§4, FE2)
| Endpoint | BE | Spec | FE page |
|---|:---:|:---:|---|
| `GET  /api/v1/inventory` | ❌ | ✅ | (manager dashboard) ❌ |
| `GET  /api/v1/inventory/{instrumentId}` | ❌ | ✅ | ❌ |
| `POST /api/v1/inventory/transactions` | ❌ | ✅ | ❌ |
| `GET  /api/v1/inventory/transactions` | ✅ | ✅ | ❌ |
| `POST /api/v1/inventory/transfer` | ✅ | ✅ | `/manager/inventory-task-assignment` ❌ |
| `POST /api/v1/inventory/assign-location` | ❌ | ✅ | ❌ |
| `POST /api/v1/inventory/return` | ❌ | ✅ | ❌ |
| `GET  /api/v1/inventory/fifo-recommendation` | ❌ | ✅ | ❌ |
| `GET  /api/v1/inventory/{id}/stock` | ❌ | ✅ | ❌ |

### 4.6 Receiving (§8, KAN-NEW)
| Endpoint | BE | Spec |
|---|:---:|:---:|
| `GET  /api/v1/receiving/records` | ✅ | ✅ |
| `POST /api/v1/receiving/records` | ✅ | ✅ |
| `GET  /api/v1/receiving/records/{id}` | ✅ | ✅ |
| `POST /api/v1/receiving/records/{id}/instruments` | ✅ | ✅ |
| `POST /api/v1/receiving/records/{id}/inspect` | ✅ | ✅ |
| `POST /api/v1/receiving/records/{id}/discrepancy` | ✅ | ✅ |
**→ BE đầy đủ 6/6. FE chưa gắn.**

### 4.7 Inspection (§8.10-8.11)
| Endpoint | BE | Spec |
|---|:---:|:---:|
| `GET    /api/v1/inspections` | ✅ | ✅ |
| `POST   /api/v1/inspections` | ✅ | ✅ |
| `GET    /api/v1/inspections/{id}` | ✅ | ✅ |
| `PUT    /api/v1/inspections/{id}` | ✅ | ✅ |
| `DELETE /api/v1/inspections/{id}` | ✅ | ✅ |
| `GET    /api/v1/inspections/history?instrumentId=` | ✅ | ✅ |
| `POST   /api/v1/inspections/complete` | ✅ | ✅ |
| InspectionItems CRUD đầy đủ | ✅ | ✅ |

### 4.8 Repair Orders (§5, FE3 + §8.15)
| Endpoint | BE | Spec | Ghi chú |
|---|:---:|:---:|---|
| `GET    /api/v1/repair-orders` | ✅ | ✅ | |
| `POST   /api/v1/repair-orders` | ✅ | ✅ | |
| `GET    /api/v1/repair-orders/{id}` | ✅ | ✅ | |
| `PUT    /api/v1/repair-orders/{id}` | ✅ | ✅ | Contract ghi PATCH |
| `DELETE /api/v1/repair-orders/{id}` | ✅ | ✅ | |
| `POST   /api/v1/repair-orders/{id}/complete` | ✅ | ✅ | |
| `POST   /api/v1/repair-orders/{id}/assign` | ❌ | ✅ | Thiếu |
| `GET    /api/v1/repair-orders/my` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/diagnosis` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/requirements` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/parts` | ❌ | ✅ | Thiếu (parts CRUD riêng trong RepairPartsController nhưng không gắn order) |
| `POST   /api/v1/repair-orders/{id}/start` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/report-unrepairable` | ❌ | ✅ | Thiếu |
| `GET    /api/v1/repair-orders/{id}/history` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/quality-check` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/approve` | ❌ | ✅ | Thiếu |
| `POST   /api/v1/repair-orders/{id}/reject` | ❌ | ✅ | Thiếu |
| `GET    /api/v1/repair-orders/{id}/parts` | ❌ | ✅ | Thiếu (chỉ có detail controller) |

### 4.9 Stock Adjustment (§8.13-8.14)
| Endpoint | BE | Spec |
|---|:---:|:---:|
| `POST /api/v1/inventory/adjustments` | ✅ | ✅ |
| `GET  /api/v1/inventory/adjustments` | ✅ | ✅ |
| `GET  /api/v1/inventory/adjustments/{id}` | ✅ | ✅ |
| `POST /api/v1/inventory/adjustments/{id}/approve` | ✅ | ✅ |
| `POST /api/v1/inventory/adjustments/{id}/reject` | ✅ | ✅ |

### 4.10 Stocktake (§8.5-8.9)
| Endpoint | BE | Spec |
|---|:---:|:---:|
| `POST /api/v1/stocktakes` | ❌ | ✅ |
| `POST /api/v1/stocktakes/{id}/details` | ❌ | ✅ |
| `POST /api/v1/stocktakes/{id}/submit` | ❌ | ✅ |
| `POST /api/v1/stocktakes/{id}/review` | ❌ | ✅ |
| `POST /api/v1/stocktakes/{id}/reconcile` | ❌ | ✅ |
| `POST /api/v1/stocktakes/{id}/close` | ❌ | ✅ |

### 4.11 Spare Parts (§6) — 🔴 Domain lớn chưa có
**0/8 endpoint BE** (Controller `RepairParts` không phải spare-part catalog).

### 4.12 Purchase (§7) — 🔴 Domain lớn chưa có
**0/6 endpoint BE**.

### 4.13 Reports/Dashboard (§9) — 🔴 Domain lớn chưa có
**0/6 endpoint BE**. FE đang hiển thị 100% mock data.

### 4.14 System & Audit (§10-§11) — 🔴
**0/13 endpoint BE**.

### 4.15 Background jobs (§13) — 🔴
**0/4 endpoint BE**.

---

## 5. Đối chiếu chuẩn Convention

| Quy tắc (Contract §1) | Backend đang dùng | Đạt? |
|---|---|---|
| Base URL `/api/v1` | ✅ Tất cả controller dùng `Route("api/v1/...")` | ✅ |
| JWT bearer `Authorization` | ✅ `Program.cs` có `AddAuthentication().AddJwtBearer(...)` | ✅ |
| Content-Type JSON | ✅ | ✅ |
| ID format `long` cho path | ✅ | ✅ |
| Pagination `{items,total,page,pageSize}` | ✅ (Instruments trả về đúng shape) | ✅ |
| Error envelope `{error:{code,message}}` | 🟡 Trả `{error:{code,message}}` **không có** `details`. Lỗi validation trả RFC 7807 ProblemDetails chứ không bọc envelope | ⚠️ Sai spec một phần |
| HTTP codes 400/401/403/404/409 | ✅ Có đầy đủ | ✅ |
| Audit log cho write | ✅ Có `medic.audit` middleware theo convention | ✅ |

---

## 6. Vấn đề nghiêm trọng cần ưu tiên

### 🔴 Severity 1 (Block demo)
1. **Frontend không gắn API** — 13/14 page hiển thị mock data. Sau khi login, user click vào `/admin-dashboard`, `/instrument-management`, `/personnel-management` v.v. sẽ thấy dữ liệu rỗng/không khớp thực tế.
2. **Không có dịch vụ `api/` cho các module khác ngoài `authService`** — cần tạo `instrumentService`, `inventoryService`, `userService` v.v.
3. **Không có refresh token / silent refresh** — token hết hạn sau 15 phút (`expiresIn: 900`) sẽ bị logout đột ngột, không có `POST /auth/refresh`.

### 🟠 Severity 2 (Spec mismatch)
4. **Backend `PUT /instruments/{id}` ≠ Contract `PATCH /instruments/{id}`** — đã verify trong test log BE `PUT 200 OK`. Contract ghi `PATCH`. Cần quyết định một trong hai.
5. **Lỗi validation trả ProblemDetails thay vì envelope** — `{"type":"...","title":"...","errors":{"$":[...]},"status":400}` thay vì `{error:{code:"VALIDATION",message:"...",details:{...}}}`. FE `authService.js` chỉ check `error.response.data.error.message` → sẽ không bắt được message validation.
6. **Thiếu nhóm Stocktake, Spare-Part, Purchase, Reports, Audit, System, Jobs** — 7 modules lớn theo Contract §6-§11 chưa có BE.

### 🟡 Severity 3 (Polish)
7. **`PATCH /api/v1/instruments/{id}/status` trả 400 "Trạng thái không hợp lệ"** — test log cũ đã ghi nhận. Có thể do payload không đúng schema.
8. **Không có giao diện 404 toàn cục** trong FE.
9. **Không có page `/me/change-password`**, không có page `/profile`.
10. **`/forgot-password`, `/verify-otp`, `/reset-password` UI hoàn chỉnh nhưng không call API** → demo flow này sẽ thất bại.

---

## 7. Roadmap khuyến nghị (3 sprint)

### Sprint 1 (1-2 tuần) — Nối Frontend ↔ Backend cho demo được
1. Tạo service files: `instrumentService.js`, `inventoryService.js`, `userService.js`, `masterDataService.js`, `receivingService.js`, `repairService.js`, `inspectionService.js`.
2. Nối 4 page quan trọng nhất:
   - `/admin-dashboard` → `GET /api/v1/instruments?page=1&pageSize=100` (đếm Available/Reserved/Sold/Scrapped thật).
   - `/instrument-management` → CRUD đầy đủ với `GET /instruments`, `POST`, `PUT`, `DELETE`.
   - `/personnel-management` → `GET/POST /users` + role assignment.
   - `/master-data` → 7 tab CRUD.
3. Thêm `axiosClient` interceptor xử lý 401 → auto-redirect `/login` + lưu `intendedPath` để redirect lại sau login.
4. Implement `GET /api/v1/me` + hiển thị user ở `Header`.

### Sprint 2 (2-3 tuần) — Hoàn thiện Backend theo Contract
5. Implement các module BE còn thiếu theo thứ tự ưu tiên:
   - **Stocktake** (§8.5-8.9) — 6 endpoint
   - **Reports/Dashboard** (§9) — 6 endpoint (aggregate query)
   - **Spare-Part** (§6) — entity mới + 8 endpoint
   - **Purchase** (§7) — 6 endpoint
6. Hoàn thiện Repair workflow còn thiếu: `/assign`, `/diagnosis`, `/requirements`, `/parts`, `/start`, `/report-unrepairable`, `/history`, `/quality-check`, `/approve`, `/reject`.
7. Thêm `POST /auth/refresh` + refresh-token table.

### Sprint 3 (1-2 tuần) — Hoàn thiện hệ thống
8. Implement `AuditLog` (§10.8) + middleware auto-write trên write endpoint.
9. Implement `System.Configuration` + `System/health/deep`.
10. Implement 4 background jobs (§13) với `IHostedService`.
11. Cloudinary upload (§12.2) — sau khi xác nhận storage.
13. Chuẩn hóa error response trả về đúng envelope `{error:{code,message,details}}`.

---

## 8. Tóm tắt nhanh (TL;DR)

- **Backend**: 🟢 **Rất tốt** — 90 endpoint, 20 controller, đầy đủ phân quyền + validation + audit. Đang theo Contract **~60%**.
- **Frontend**: 🔴 **Chưa gắn API** — 14 page, 13 vẫn mock, 1 (login) gọi API thật. Cần **service layer** + **wire-up** làm ngay.
- **Contract ↔ BE**: 🟡 Lệch nhẹ ở `PUT vs PATCH` Instrument, format error envelope.
- **Top 3 việc cần làm ngay**:
  1. Tạo `api/*Service.js` cho từng module → wire page tương ứng.
  2. Bổ sung module BE còn thiếu (Stocktake, Reports, Spare-Part, Purchase).
  3. Implement Refresh token + 401 interceptor + page `/me/change-password`.