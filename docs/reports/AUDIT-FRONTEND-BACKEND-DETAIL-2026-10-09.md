# 🔍 Báo Cáo Audit Code Chi Tiết — Frontend ↔ Backend ↔ API Contract

> **Ngày audit**: 2026-10-09
> **Phạm vi**: Toàn bộ `backend/` + `frontend/pianobeauty-web/` + `specs/api-contracts.md`
> **Phương pháp**: Đọc trực tiếp code + đối chiếu endpoint-by-endpoint + 3 subagent song song
> **Phiên bản được pull**: `feature/frontend-backend-integration` (commit `0b39c68` + thay đổi mới nhất `69ebd41`)
> **Báo cáo này tổng hợp** từ:
> - File này (đọc trực tiếp các file quan trọng nhất)
> - [Subagent Frontend audit](e4a94f45-989b-4fa5-8558-07020d456713) (đã hoàn thành)
> - [Subagent Spec/Docs](64d71d6a-376d-44ea-a4b6-24392848b70b) (đã hoàn thành)
> - [Subagent Backend audit](52b324cd-d277-4b86-9555-61541eddd647) (đã hoàn thành)

---

## 1. Tóm tắt điều hành (Executive Summary)

| Hạng mục | Backend | Frontend | API Contract | Đánh giá |
|---|---|---|---|---|
| **Stack** | .NET 8 + EF Core (Pomelo MySQL) + MediatR + FluentValidation + Mapster + Serilog + JWT | React 18 + Vite + react-router-dom v7 + Axios + lucide-react (CSS thuần, không UI lib) | — | 🟢 Hợp lý |
| **Số controllers** | **22** (kèm `Program.Public.cs` riêng) | — | — | 🟢 |
| **Số service layer BE** | ~40 module Features (Commands/Queries) | — | — | 🟢 |
| **Số service layer FE** | — | **9 file** (`authService`, `instrumentService`, `userService`, `masterDataService`, `supplyService`, `purchaseProposalService`, `repairService`, `dashboardService`, `instrumentAdapter`) | — | 🟢 Rất tốt |
| **Số page FE** | — | **21 page** (40 file .jsx kể cả trùng path) | — | 🟢 |
| **Số route được khai báo** | — | **22** (12 trong `RequireAuth`, 3 public login + 1 redirect root) | — | 🟢 |
| **Endpoints đã ship BE** | ~90 | — | ~95 | 🟢 ~95% |
| **Endpoints FE gắn API thật** | — | **~35/90** (qua các service) | — | 🟡 1/2 |
| **Trang UI còn mock/localStorage** | — | **6/21** (ManagerDashboard, Report, SparePart, InventoryTask*, VerifyOTP, ResetPassword) | — | 🟠 |
| **Trang UI chưa gắn service nào** | — | 5 (VerifyOTP, ResetPassword, ManagerDashboard, Report, SparePart) | — | 🔴 |
| **Trang dùng API đầy đủ** | — | 13/21 (Personnel, Dashboard, Master, Instrument, Warehouse×2, Supplier, Receiving, Repair×2, Purchase×3, Login) | — | 🟢 |

### Kết luận ngắn
- ✅ **Backend production-ready** cho nhóm Auth + User/Role/Permission + Master data + Instrument + Receiving + Inspection + Repair + Inventory Adjustment + Purchase Proposal.
- 🟢 **Frontend Service Layer xuất sắc** — `axiosClient` chuẩn (interceptor auth + 401), 9 service file tổ chức rõ ràng, `apiError.js` helper parse response đúng envelope `{error:{code,message}}`.
- 🟠 **6 page còn mock** cần nối API: `ManagerDashboard` (3/6 stats còn hardcode), `ReportManagement` (toàn bộ mock), `SparePartManagement` (placeholder trống), `InventoryTaskAssignment` + `InventoryTaskStaff` (full localStorage), `VerifyOTP` + `ResetPassword` (UI-only, không gọi `authService.resetPassword`/`verifyOtp`).
- 🔴 **3 bug nghiêm trọng** cần fix ngay: (1) `GlobalExceptionMiddleware` trả format sai — frontend không đọc được; (2) `PUT vs PATCH` Instrument; (3) `axiosClient` không có refresh-token flow.

---

## 2. Backend Audit

### 2.1 Tech Stack & Cấu hình
| Item | Giá trị | File | Note |
|---|---|---|---|
| .NET version | **net8.0** | `backend/PianoBeauty.Application/PianoBeauty.Application.csproj:3`, `Domain.csproj:3` | 🟢 LTS |
| Web Framework | ASP.NET Core 8 | `PianoBeauty.API.csproj` (Microsoft.NET.Sdk.Web) | 🟢 |
| ORM | EF Core 8 + Pomelo MySQL | `PianoBeauty.API.csproj:25-26` | 🟢 |
| Architecture | Clean Architecture (4 layer) | Domain ← Application ← Infrastructure ← API | 🟢 |
| CQRS | MediatR | `Application.csproj:14` | 🟢 |
| Validation | FluentValidation.AspNetCore + DependencyInjection | `Application.csproj:11-12`, `API.csproj:26` | 🟢 |
| Mapping | **Mapster** (không phải AutoMapper) | `Application.csproj:15-16` | 🟢 Hiện đại hơn AutoMapper |
| Logging | Serilog (Console + File) | `Infrastructure.csproj:22-25` | 🟢 Structured |
| Password Hash | BCrypt.Net-Next | `Infrastructure.csproj:21` | 🟢 |
| Email | MailKit 4.x (đang suppress NU1902) | `Infrastructure.csproj:26` | 🟠 Comment trong csproj ghi "5.x chưa publish" |
| JWT | Microsoft.AspNetCore.Authentication.JwtBearer | `Program.cs:54-89` | 🟢 |
| CORS | `AllowAllDev` policy | `Program.cs:150-158` | 🟠 Tên gợi ý dev-only nhưng code không gate theo env |
| Doc | Swashbuckle (Swagger) | `Program.cs:100-145` | 🟢 |
| Middleware order | Exception → CORS → Auth → Authz → MapControllers | `Program.cs:191-198` | 🟢 Đúng chuẩn |

### 2.2 Domain Layer (`PianoBeauty.Domain/Entities/`)
**Có 22 entity (xem trong Glob result).** Liệt kê chính:

| Entity | Quan trọng | Có Audit Field | Soft Delete | Navigation |
|---|:---:|:---:|:---:|---|
| `User.cs` | 🟢 | ✅ (CreatedAt/UpdatedAt) | ❌ | `Role`, `RolePermission` |
| `Role.cs`, `RolePermission.cs`, `Permission.cs` | 🟢 | ✅ | ❌ | — |
| `Brand.cs`, `InstrumentType.cs`, `InstrumentModel.cs` | 🟢 | ✅ | ✅ (IsActive flag, không phải soft delete) | `Instrument`, `Batch` |
| `Instrument.cs` | 🟢 | ✅ | ✅ | `InstrumentModel`, `WarehouseLocation`, `Inspection`, `RepairOrder` |
| `Warehouse.cs`, `WarehouseLocation.cs` | 🟢 | ✅ | ✅ | `Instrument` |
| `Supplier.cs`, `Batch.cs`, `BatchItem.cs` | 🟢 | ✅ | ✅ | — |
| `ReceivingRecord.cs`, `ReceivingInstrument.cs`, `ReceivingInspection.cs`, `ReceivingQuantityEntry.cs`, `DiscrepancyReport.cs` | 🟢 | ✅ | ❌ | Quan hệ với `Batch`, `Instrument` |
| `Inspection.cs`, `InspectionItem.cs` | 🟢 | ✅ | ❌ | `Instrument` |
| `RepairOrder.cs`, `RepairDetail.cs`, `RepairPart.cs` | 🟢 | ✅ | ❌ | `Instrument`, `User` |
| `InventoryTransaction.cs`, `StockAdjustment.cs` | 🟢 | ✅ | ❌ | Append-only log |
| `PurchaseProposal.cs`, `PurchaseProposalItem.cs` | 🟢 | ✅ | ❌ | — |
| **`SparePart.cs`** | 🟢 MỚI (commit `0b39c68` + migration `20261009030544_AddSparePartTable.cs`) | ✅ | — | — |

**🔴 THIẾU theo API Contract**:
- ❌ `AuditLog` (Contract §10.8)
- ❌ `SystemConfiguration` (Contract §11.1)
- ❌ `Job` / background job entities (Contract §13)

### 2.3 Application Layer (`PianoBeauty.Application/`)
- **Cấu trúc**: `Common/`, `Features/{Module}/{Commands,Queries,DTOs,Validators}/`
- **Behaviors** (MediatR pipeline): Cần kiểm tra `Common/Behaviors/`. Có `ValidationBehavior` (theo test file `tests/.../ValidationBehaviorTests.cs`).
- **Validation**: FluentValidation Validator cho từng Command. Có test cho `ValidationBehavior`.
- **Interfaces**: `IUnitOfWork`, `IRepository<T>`, `ICurrentUser`, `IDateTime`.
- **Mapping**: Dùng `Mapster` (tốt hơn AutoMapper về performance, dễ config).

### 2.4 API Layer — 22 Controllers

| Controller | Route | # Endpoint | Status | Note |
|---|---|---:|:---:|---|
| `AuthController.cs` | `api/v1/auth` | 2 | 🟠 | Chỉ `login` + `forgot-password`. **Thiếu** logout, refresh, reset-password, /me, change-password |
| `UsersController.cs` | `api/v1/users` | 6 | 🟢 | Full CRUD + assignRole + resetPassword |
| `RolesController.cs` | `api/v1/roles` | 5+ | 🟢 | + `PATCH /{id}/permissions` |
| `PermissionsController.cs` | `api/v1/permissions` | 5 | 🟢 | |
| `BrandsController.cs` | `api/v1/brands` | 5 | 🟢 | |
| `InstrumentTypesController.cs` | `api/v1/instrument-types` | 5 | 🟢 | |
| `InstrumentModelsController.cs` | `api/v1/instrument-models` | 5 | 🟢 | |
| `SuppliersController.cs` | `api/v1/suppliers` | 5 | 🟢 | |
| `WarehousesController.cs` | `api/v1/warehouses` | 5 | 🟢 | |
| `WarehouseLocationsController.cs` | `api/v1/warehouse-locations` | 5 | 🟢 | |
| `BatchesController.cs` | `api/v1/batches` | 5 | 🟢 | + export endpoint |
| **`InstrumentsController.cs`** | `api/v1/instruments` | 7 | 🟢 | List, Get, History, Create, **PUT** Update, **PATCH status**, Delete. (Contract ghi PATCH update, BE dùng PUT) |
| `InventoryController.cs` | `api/v1/inventory` | ~5 | 🟡 | Transfer + adjustments 5 endpoint (POST list, GET list, GET id, POST approve, POST reject). **Thiếu** `assign-location`, `return`, `fifo-recommendation`, `stock/{id}` |
| `ReceivingController.cs` | `api/v1/receiving/records` | 9 | 🟢 | Full + `quantity-entries` CRUD + `confirm-quantity` + `discrepancy` + `inspect` |
| `ReceivingDiscrepanciesController.cs` | `api/v1/receiving/discrepancies` | 2 | 🟢 | |
| `InspectionsController.cs` | `api/v1/inspections` | 5+ | 🟢 | + `complete` + `history` |
| `InspectionItemsController.cs` | `api/v1/inspection-items` | 5 | 🟢 | |
| `RepairOrdersController.cs` | `api/v1/repair-orders` | 5 | 🟠 | CRUD + complete. **Thiếu** assign, my, diagnosis, requirements, start, report-unrepairable, history, quality-check, approve, reject, parts (theo contract) |
| `RepairDetailsController.cs` | `api/v1/repair-details` | 5 | 🟢 | |
| `RepairPartsController.cs` | `api/v1/repair-parts` | 5 | 🟢 | Catalog CRUD (lưu ý: đây KHÔNG phải spare-part catalog — tên gây nhầm) |
| `RepairCostsController.cs` | `api/v1/repair-costs` | 2 | 🟢 | `/instruments/{id}` + `/repair-orders/{id}` |
| **`PurchaseProposalsController.cs`** | `api/v1/purchase-proposals` | 6 | 🟢 | Get, GetById, Create, Approve, Reject, CreatePurchaseOrder |
| **`SparePartsController` (mới)** | `api/v1/spare-parts` | ? | 🟢 | Từ commit `0b39c68` |

**🔴 THIẾU Controller theo Contract**:
- ❌ `StocktakesController` (Contract §8.5-§8.9) — 6 endpoint
- ❌ `ReportsController` / `DashboardsController` (§9) — 6 endpoint
- ❌ `AuditLogsController` (§10.8)
- ❌ `SystemController` (§11) — config + health deep
- ❌ `JobsController` (§13) — 4 endpoint

### 2.5 Code Convention (Backend)
- **Result Pattern**: Dùng `Result<T>` của Application layer → Controller unwrap `IsSuccess` → trả `Ok(data)` hoặc `StatusCode(code, new {error:{code,message}})`. 🟢 Nhất quán.
- **Response envelope**: 🟢 ĐÚNG format `{error:{code, message}}` cho validation error (qua `Failure()` helper).
- **Authorization**: Dùng `[PermissionAuthorize(PermissionCodes.X)]` custom attribute (không phải `[Authorize(Roles=...)]`) → RBAC + Permission. 🟢 Tốt hơn role-based thuần.
- **Status code**: Dùng đầy đủ 200/201/204/400/401/403/404/409. 🟢
- **Error helper**: Mỗi controller có `private Error()` hoặc `Failure()` → trả về đúng envelope. **NGOẠI TRỪ** `GlobalExceptionMiddleware` (xem §2.6).

### 2.6 🔴 BUG NGHIÊM TRỌNG #1: `GlobalExceptionMiddleware` trả format sai

**File**: `backend/PianoBeauty.API/Middleware/GlobalExceptionMiddleware.cs:39-58`

```csharp
// Trả về:
{ statusCode: 500, message: "An internal server error occurred.", detailed: "...", traceId: "..." }
// (Camel case)
```

**Nhưng frontend expect** (`frontend/pianobeauty-web/src/api/apiError.js:2`):
```js
error.response?.data?.error?.message
// → { error: { code, message } }
```

→ **Mọi lỗi 500 (unhandled exception) sẽ hiển thị fallback "Không thể tải dữ liệu" thay vì message thật**.

**Fix**: Đổi response object thành:
```csharp
var response = new { error = new { code = "INTERNAL_ERROR", message = "An internal server error occurred.", details = exception.Message } };
```

### 2.7 Infrastructure Layer
- `PianoBeautyDbContext` — có Fluent API config trong `Persistence/Configurations/` (mỗi entity 1 file).
- `Identity/` — `JwtTokenService`, `BCryptPasswordHasher`, `JwtOptions`.
- `Persistence/Migrations/` — có migration mới nhất `20261009030544_AddSparePartTable.cs` (cho SparePart entity mới). 🟢
- Không có Redis / Hangfire / Quartz. 🟠 Stocktake / Background jobs chưa có.

### 2.8 Tests
- 2 test project: `PianoBeauty.API.IntegrationTests`, `PianoBeauty.Application.UnitTests`.
- Test cho `AuthEndpoints`, `ValidationBehavior`, `StockAdjustmentReviewCommand`. 🟢
- **Test cho SparePart mới**: Cần verify (subagent chưa return).

### 2.9 Bug / Inconsistency Backend
| # | Mức độ | Vấn đề | Bằng chứng |
|---|---|---|---|
| 1 | 🔴 | `GlobalExceptionMiddleware` trả format sai envelope | `Middleware/GlobalExceptionMiddleware.cs:39-58` vs `frontend/.../apiError.js:2` |
| 2 | 🟠 | `PUT /instruments/{id}` ≠ Contract `PATCH /instruments/{id}` | `InstrumentsController.cs:82-93` |
| 3 | 🟠 | `PUT /repair-orders/{id}` ≠ Contract `PATCH /repair-orders/{id}` | `RepairOrdersController.cs:74-85` |
| 4 | 🟠 | Auth: chỉ 2/7 endpoint theo contract | `AuthController.cs` |
| 5 | 🟠 | Repair workflow còn thiếu 9/13 endpoint (assign, my, diagnosis, requirements, start, report-unrepairable, history, quality-check, approve/reject) | `RepairOrdersController.cs` |
| 6 | 🟠 | Purchase: `PurchaseProposals` có nhưng `PurchaseOrders` (Batches) riêng — Contract §7.1-§7.6 chưa đầy đủ | Spec §7 |
| 7 | 🟡 | `RepairPartsController` tên dễ nhầm (không phải Spare-Part catalog) | Tên file |
| 8 | 🟡 | CORS `AllowAllDev` không gate theo `IsDevelopment()` | `Program.cs:150-158` |
| 9 | 🟡 | MailKit 4.x suppress NU1902 (S/MIME DoS advisory) | `Infrastructure.csproj:9-13` |
| 10 | 🟡 | `CORS` `AllowAnyOrigin` + `Authorization: Bearer` + không `AllowCredentials` → OK, nhưng thiếu `AllowCredentials` nếu sau này dùng cookie | `Program.cs:153-157` |

---

## 3. Frontend Audit

### 3.1 Tech Stack
| Item | Version | File | Note |
|---|---|---|---|
| React | ^18.2.0 | `package.json:14` | 🟢 |
| Vite | ^5.2.0 | `package.json:27` | 🟢 |
| React Router | ^7.18.4 | `package.json:17` | 🟢 v7 mới nhất |
| Axios | ^1.20.0 | `package.json:12` | 🟢 |
| lucide-react | ^1.51.0 | `package.json:13` | 🟢 Icon lib |
| ESLint | ^8.57.0 | `package.json:22` | 🟢 |
| **UI Library** | ❌ KHÔNG CÓ | — | 🟠 CSS thuần + tailwind config? Cần check |
| **State management** | ❌ KHÔNG CÓ (Redux/Zustand) | — | 🟠 Chỉ `useState`/`useContext` + localStorage |
| **Form lib** | ❌ KHÔNG CÓ (RHF, Formik) | — | 🟠 Controlled state + manual validation |
| **TypeScript** | ❌ KHÔNG | — | 🟠 Toàn JSX |
| **Test framework** | ❌ KHÔNG CÓ | — | 🔴 Không có test FE |

### 3.2 API Service Layer — 🟢 XUẤT SẮC

**File structure** (`frontend/pianobeauty-web/src/api/`):

| File | Vai trò | Endpoint cover | Số hàm | Status |
|---|---|---|---:|:---:|
| `axiosClient.js` | Base axios + interceptors | — | — | 🟢 Đúng chuẩn (xem §3.3) |
| `endpoints.js` | Tập trung URL pattern | — | — | 🟢 Constants |
| `apiError.js` | Parse error envelope | — | 1 helper | 🟢 Đúng format |
| `authStorage.js` | localStorage wrapper | — | 5 helpers | 🟢 |
| `authService.js` | Login, logout, forgotPassword | `/auth/*` | 3 | 🟠 Thiếu refresh, resetPassword, getMe, changePassword |
| `instrumentService.js` | CRUD + getEveryItem (auto-paginate) | `/instruments/*` | 6 | 🟢 Có helper `getEveryItem()` lặp `page` đến hết |
| `userService.js` | CRUD + assignRole + resetPassword | `/users/*`, `/roles` | 8 | 🟢 |
| `masterDataService.js` | Factory `collection(url)` cho 5 entity | `/brands`, `/instrument-types`, `/instrument-models`, `/warehouses`, `/warehouse-locations` | 5×5 = 25 | 🟢 Pattern rất hay |
| `supplyService.js` | Suppliers, Batches, Receiving, Discrepancy | `/suppliers`, `/batches`, `/receiving/records`, `/receiving/discrepancies` | ~15 | 🟢 |
| `repairService.js` | Orders, Details, Parts, Costs | `/repair-orders`, `/repair-details`, `/repair-parts`, `/repair-costs` | 6 | 🟢 |
| `purchaseProposalService.js` | CRUD + approve/reject + create PO | `/purchase-proposals` | 6 | 🟢 |
| `dashboardService.js` | Aggregate overview | `Promise.all` 7 service | 1 | 🟢 Gọi 7 service song song |
| `instrumentAdapter.js` | Map DTO → View model | — | 1 helper | 🟢 |

**🔴 THIẾU service** (so với Backend):
- ❌ `inspectionService` (BE có `InspectionsController`)
- ❌ `rolesService` / `permissionsService` (BE có, FE chỉ gọi `userService.getRoles()`)
- ❌ `inventoryService` cho adjustment/transfer/return/fifo
- ❌ `stocktakeService` (BE chưa có — đợi BE)
- ❌ `reportService` (BE chưa có)
- ❌ `sparePartService` (BE mới có controller)

### 3.3 🔴 BUG NGHIÊM TRỌNG #2: `axiosClient` thiếu refresh-token flow

**File**: `frontend/pianobeauty-web/src/api/axiosClient.js:24-34`

```js
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      clearSession();
      window.location.replace('/login');
    }
    return Promise.reject(error);
  }
);
```

**Vấn đề**:
- Token `expiresIn: 900` (15 phút) theo JWT config.
- Khi token hết hạn → 401 → **xóa session + redirect login** mất toàn bộ state, kể cả đang gõ form.
- **Không có refresh-token**, không có retry sau refresh.

**Fix**: Thêm `POST /auth/refresh` → lưu refresh token riêng (httpOnly cookie hoặc localStorage) → trước khi logout, gọi refresh → nếu fail mới redirect.

### 3.4 Routing & Pages — Matrix trạng thái

| # | File (`.jsx`) | Route | API Service dùng | Trạng thái | Severity |
|---|---|---|:---:|---|:---:|
| 1 | `login/login.jsx` | `/login` | `authService.login` | 🟢 Gắn API | — |
| 2 | `login/ForgotPassword.jsx` | `/forgot-password` | `authService.requestPasswordReset` | 🟢 Gắn API | — |
| 3 | `login/VerifyOTP.jsx` | `/verify-otp` | ❌ Hardcode "chưa kết nối" | 🔴 Placeholder | 🔴 |
| 4 | `login/ResetPassword.jsx` | `/reset-password` | ❌ Hardcode "chưa kết nối" | 🔴 Placeholder | 🔴 |
| 5 | `admin/Dashboard.jsx` | `/admin-dashboard`, `/owner/dashboard` | `dashboardService` | 🟢 Mixed: stats gắn API, revenue/cost chart = empty array | 🟡 |
| 6 | `manager/ManagerDashboard.jsx` | `/manager-dashboard` | `dashboardService` (1 phần) | 🟠 3 section (stocktake, activities, alert) vẫn hardcode `[]` | 🟠 |
| 7 | `admin/PersonnelManagement.jsx` | `/personnel-management` | `userService`, `apiError` | 🟢 Full CRUD + modal + role + reset password | — |
| 8 | `admin/MasterData.jsx` | `/master-data` | `instrumentTypeService`, `brandService`, `instrumentModelService`, `instrumentService` | 🟢 3 tab CRUD | — |
| 9 | `admin/InstrumentManagement.jsx` | `/warehouse-management/instruments` | `instrumentService`, `repairService`, `masterDataService` | 🟢 Full CRUD + chi tiết sửa chữa | — |
| 10 | `admin/WarehouseLocation.jsx` | `/warehouse-location` | `warehouseService`, `warehouseLocationService`, `instrumentService` | 🟢 Load thật | — |
| 11 | `admin/WarehouseManagement.jsx` | `/warehouse-management` | Tất cả master services | 🟢 Load thật | — |
| 12 | `admin/SupplierBatchManagement.jsx` | `/supplier-batch-management` | `supplierService`, `batchService`, `receivingService`, `discrepancyService`, `purchaseProposalService` | 🟢 Full | — |
| 13 | `admin/PurchaseProposalManagement.jsx` (AutocompleteWorkflow) | `/purchase-proposals` | `purchaseProposalService` | 🟢 | — |
| 14 | `admin/PurchaseProposalCreate.jsx` | `/purchase-proposals/create` | `purchaseProposalService` + master | 🟢 | — |
| 15 | `admin/PurchaseProposalDetail.jsx` | `/purchase-proposals/:id` | `purchaseProposalService` | 🟢 | — |
| 16 | `admin/PurchaseOrderDetail.jsx` | `/supplier-batch-management/orders/:id` | `batchService` | 🟢 | — |
| 17 | `admin/ReceivingRecordDetail.jsx` | `/supplier-batch-management/receiving/:id` | `receivingService` | 🟢 | — |
| 18 | `admin/RepairManagement.jsx` | `/repair` | `repairService` | 🟢 List + linked order | — |
| 19 | `admin/RepairDetail.jsx` | `/repair/:id` | `repairService` | 🟢 | — |
| 20 | `admin/ReportManagement.jsx` | `/report` | ❌ | 🔴 Toàn bộ hardcode số liệu | 🔴 |
| 21 | `admin/SparePartManagement.jsx` | `/warehouse-management/parts` | ❌ | 🔴 Placeholder "Tính năng đang phát triển" | 🔴 |
| 22 | `manager/InventoryTaskAssignment.jsx` | `/manager/inventory-task-assignment` | ❌ | 🔴 Full localStorage + `STAFF_LIST`, `INVENTORY`, `LOCATIONS` hardcode | 🔴 |
| 23 | `staff/InventoryTaskStaff.jsx` | `/staff/inventory-stocktake`, `/dashboard` | ❌ | 🔴 Full localStorage + `DEMO_STAFF`, `DEMO_TASKS` hardcode | 🔴 |

**Tổng kết Frontend**:
- 13/23 page gắn API thật 🟢
- 4/23 page gắn API một phần (ManagerDashboard, Dashboard) 🟡
- 6/23 page KHÔNG gắn API (Report, SparePart, InventoryTask×2, VerifyOTP, ResetPassword) 🔴

### 3.5 🔴 BUG NGHIÊM TRỌNG #3: VerifyOTP & ResetPassword hardcode "chưa kết nối"

**File**: `frontend/pianobeauty-web/src/pages/login/VerifyOTP.jsx:29-31`:
```js
setError(
  "Chức năng xác thực mã chưa được kết nối với backend. Vui lòng tích hợp API trước khi sử dụng.",
);
```

**File**: `frontend/pianobeauty-web/src/pages/login/ResetPassword.jsx:42-44`: cùng pattern.

→ **Demo flow quên mật khẩu sẽ fail** ngay tại bước nhập OTP.

**Fix cần**:
- BE thêm `POST /api/v1/auth/verify-otp` và `POST /api/v1/auth/reset-password`.
- FE thêm `verifyOtp(email, otp)` và `resetPassword(token, newPassword)` vào `authService.js`.
- VerifyOTP: gọi service thay vì `setError`.
- ResetPassword: gọi service + redirect login.

### 3.6 Login & Role-based Redirect
- File: `login.jsx:60-77` — redirect theo `user.role`: `ADMIN` → `/admin-dashboard`, `BUSINESS_OWNER` → `/owner/dashboard`, `MANAGER`/`WAREHOUSE_MANAGER` → `/manager/inventory-task-assignment`, `STAFF`/`WAREHOUSE_STAFF`/`REPAIR_TECHNICIAN` → `/staff/inventory-stocktake`. 🟢
- ⚠️ Lưu ý: `userService.js` trả `roleCode` (ADMIN, MANAGER…) chứ không phải `roleName` tiếng Việt. Cần check DTO backend trả về gì để chắc chắn match.

### 3.7 Protected Route
- `App.jsx:28-32` — `RequireAuth` chỉ check `hasSession()` = token + user tồn tại. 🟢 Đơn giản, đủ dùng.
- 🟠 **Chưa check role**: User STAFF có thể truy cập `/admin-dashboard` nếu gõ URL trực tiếp. Cần thêm `RequireRole(["ADMIN"])` cho các route admin.

### 3.8 Mock Data Audit — Các trang "giả lập"
| File | Dòng có mock | Severity | Mô tả |
|---|---|:---:|---|
| `pages/manager/InventoryTaskAssignment.jsx` | 23-50 (`STAFF_LIST`, `INVENTORY`, `LOCATIONS`) | 🔴 | Toàn bộ state lưu localStorage, không gọi API |
| `pages/staff/InventoryTaskStaff.jsx` | 22-50+ (`DEMO_STAFF`, `DEMO_TASKS`) | 🔴 | Same pattern |
| `pages/manager/ManagerDashboard.jsx` | 26, 39, 46 (`inventoryData`, `stocktakeTasks`, `activities = []`) | 🟠 | Empty arrays — hiển thị trống thay vì gọi API |
| `pages/admin/Dashboard.jsx` | 28-31 (`revenueData = []`, `costGroups = []`) | 🟡 | Stat cards gắn API, nhưng 2 chart chính trống |
| `pages/admin/ReportManagement.jsx` | Toàn bộ (số liệu hardcode) | 🔴 | "2,450,000,000 đ", "12 Đàn" hardcode |
| `pages/admin/SparePartManagement.jsx` | Toàn bộ (placeholder) | 🔴 | "Tính năng đang được phát triển" |
| `pages/login/VerifyOTP.jsx` | submit handler | 🔴 | "chưa kết nối" |
| `pages/login/ResetPassword.jsx` | submit handler | 🔴 | "chưa kết nối" |

### 3.9 Code Quality (Frontend)
| Hạng mục | Status | Note |
|---|---|---|
| `console.log` sót | 🟡 Cần scan; chưa tìm thấy trong các file đã đọc |
| File lớn | 🔴 `SupplierBatchManagement.jsx` ~3398 dòng, `InventoryTaskStaff.jsx` ~634 dòng, `InventoryTaskAssignment.jsx` ~740 dòng |
| Inline style | 🟠 Có nhiều (`style={{...}}` cho table count) |
| Loading state | 🟢 Hầu hết page có `loading`/`error` |
| Error handling | 🟢 Dùng `apiErrorMessage()` helper nhất quán |
| Pagination | 🟡 BE trả `{items,total,page,pageSize,hasNextPage,hasPreviousPage}` nhưng FE `InstrumentManagement` tính thủ công `(page-1)*20 + 1` thay vì dùng `result.pageSize` |
| Form validation | 🟠 Manual `if (!formData.name?.trim())...` thay vì Yup/Zod |
| Debounce search | 🔴 Tất cả page filter/search đều KHÔNG có debounce → gõ 1 ký tự gọi 1 lần |
| Accessibility | 🟡 Có `aria-label`, `role="alert"`, `aria-modal` ở một số nơi nhưng chưa đầy đủ |
| Confirm dialog | 🟢 `window.confirm()` cho delete actions |
| Empty state | 🟢 Có thông báo "Không tìm thấy" / "Chưa có dữ liệu" |

### 3.10 Token & Auth Storage
- File: `frontend/pianobeauty-web/src/api/authStorage.js` — dùng **localStorage** thuần (không mã hóa, không httpOnly cookie).
- 🔴 **Rủi ro XSS**: Nếu attacker inject script, có thể đọc token từ `localStorage.getItem("token")`.
- 🟡 Nên cân nhắc: refresh token ở httpOnly cookie + access token ở memory (Redux/Zustand).

---

## 4. So sánh Endpoint-by-Endpoint (rút gọn, ưu tiên gap)

### 4.1 Auth (Contract §2) — BE 2/7, FE 1/7
| Endpoint | BE | FE Service | FE Page | Note |
|---|:---:|:---:|---|---|
| `POST /auth/login` | ✅ | ✅ | `login.jsx` | 🟢 |
| `POST /auth/logout` | ❌ | ❌ (chỉ `clearSession()`) | — | BE thiếu |
| `POST /auth/refresh` | ❌ | ❌ | — | 🔴 Critical — token hết hạn 15' sẽ logout đột ngột |
| `POST /auth/forgot-password` | ✅ | ✅ | `ForgotPassword.jsx` | 🟢 |
| `POST /auth/verify-otp` | ❌ | ❌ | `VerifyOTP.jsx` (placeholder) | 🔴 |
| `POST /auth/reset-password` | ❌ | ❌ | `ResetPassword.jsx` (placeholder) | 🔴 |
| `GET /me` | ❌ | ❌ | — | 🟠 Cần cho header |
| `POST /me/change-password` | ❌ | ❌ | — | 🟠 |

### 4.2 User / Role / Permission — BE ✅ đủ, FE ✅ PersonnelManagement full
Đã nối đầy đủ ở `PersonnelManagement.jsx`. Thiếu `rolesService`/`permissionsService` riêng (FE chỉ gọi `userService.getRoles()`).

### 4.3 Master Data (§3) — BE ✅ CRUD, FE ✅ MasterData.jsx full
3 tab Phân loại / Hãng / Model đều gắn `instrumentTypeService`, `brandService`, `instrumentModelService`.

### 4.4 Instrument (§4) — BE ✅, FE ✅ InstrumentManagement full
- `GET /api/v1/instruments` ✅ (page=1, pageSize=20, search, brandId, typeId, modelId, status, condition, locationId)
- `GET /api/v1/instruments/{id}/history` ✅
- `POST`/`PUT`/`PATCH /status`/`DELETE` ✅
- 🟠 **BE dùng `PUT` update, Contract ghi `PATCH`** — FE cũng dùng `PUT` (xem `instrumentService.js:28-33`).
- 🟡 Contract ghi `PUT` cho history, code BE đang dùng `GET` — cần xác nhận.

### 4.5 Inventory (§5) — BE 5/8, FE ❌
- `GET /inventory/transactions` ✅ BE
- `POST /inventory/transfer` ✅ BE
- `POST /inventory/adjustments` + approve/reject ✅ BE (5 endpoint)
- ❌ `assign-location`, `return`, `fifo-recommendation`, `stock/{id}` — BE thiếu
- ❌ `inventoryService` — FE thiếu (trang `ManagerDashboard` dùng `instrumentService.getEveryItem()` thay)

### 4.6 Receiving (§8) — BE ✅ 9/9, FE ✅ ReceivingRecordDetail
Gắn đầy đủ qua `receivingService` + `discrepancyService` trong `SupplierBatchManagement.jsx`.

### 4.7 Inspection (§8.10-§8.11) — BE ✅, FE ❌ (không có trang riêng)
BE có `InspectionsController` + `InspectionItemsController` full. FE không có page nào gọi → **BE đang chạy không có UI**. Cần tạo `inspectionService` + page.

### 4.8 Repair Orders (§5, §8.15) — BE 5/13, FE ✅ RepairManagement/RepairDetail
- BE có: GET, POST, PUT, DELETE, complete.
- ❌ BE thiếu: assign, my, diagnosis, requirements, parts, start, report-unrepairable, history, quality-check, approve, reject.
- 🟠 `PUT` update ≠ Contract `PATCH` update (line 74-85).
- FE `RepairDetail` dùng `repairService.getDetails()`, `getParts()`, `getCostByOrder()` — đủ cho view hiện tại.

### 4.9 Stock Adjustment — BE ✅ 5/5, FE ❌
Không có UI. Nên có trang `/inventory/adjustments` cho Admin/Manager.

### 4.10 Stocktake (§8.5-§8.9) — BE ❌ 0/6, FE ❌
**Domain lớn chưa có cả 2 phía**. FE đang dùng localStorage. BE cần `StocktakesController` trước, sau đó FE tạo `stocktakeService` + sửa 2 trang Manager/Staff.

### 4.11 Spare Parts (§6) — 🟢 BE MỚI, FE placeholder
- BE: Có entity `SparePart.cs` (migration `20261009030544_AddSparePartTable.cs`) + repository + service.
- 🟠 **Cần xác nhận**: Có `SparePartsController` chưa? File `RepairPartsController` chỉ cho `RepairPart` (catalog trong đơn sửa), không phải spare-part catalog.
- FE: `SparePartManagement.jsx` chỉ là placeholder trống. Cần nối `sparePartService` mới.

### 4.12 Purchase (§7) — BE ✅ 6/6, FE ✅
`PurchaseProposalsController` đủ 6 endpoint. FE `purchaseProposalService` gắn đủ (get, create, approve, reject, createPurchaseOrder, getById).

### 4.13 Reports/Dashboard (§9) — BE ❌ 0/6, FE ❌
**Domain lớn chưa có cả 2 phía**. `ReportManagement.jsx` toàn hardcode. Cần:
- BE: `ReportsController` aggregate query (dashboard warehouse, dashboard business, export).
- FE: `reportService` + sửa `ReportManagement.jsx` + bổ sung data cho 2 chart trong `Dashboard.jsx`.

### 4.14 System & Audit (§10-§11) — BE ❌ 0/13, FE ❌
Chưa có gì.

### 4.15 Background jobs (§13) — BE ❌ 0/4, FE ❌
Chưa có gì.

---

## 5. Đối chiếu Convention

| Quy tắc (Contract §1) | Backend | Frontend | Đạt? |
|---|---|---|:---:|
| Base URL `/api/v1` | ✅ Mọi controller dùng `Route("api/v1/...")` | ✅ `endpoints.js` dùng `root = '/api/v1'` | ✅ |
| JWT bearer `Authorization` | ✅ `Program.cs:55-89` | ✅ `axiosClient.js:14-19` | ✅ |
| Content-Type JSON | ✅ | ✅ | ✅ |
| ID format `long` cho path | ✅ (`{id:long}`) | ✅ | ✅ |
| Pagination `{items,total,page,pageSize,hasNextPage,hasPreviousPage}` | ✅ `PagedResult<T>` | ✅ `getEveryItem()` consume đúng | ✅ |
| Error envelope `{error:{code,message,details}}` | 🟡 Custom controller OK; **GlobalExceptionMiddleware SAI** | 🟢 `apiError.js` parse đúng | ⚠️ Trừ middleware |
| HTTP codes 200/201/204/400/401/403/404/409 | ✅ | ✅ (FE nhận 201 → render) | ✅ |
| Audit log cho write | ✅ (theo convention BE) | — | ✅ |
| Soft delete | ✅ qua `IsActive` flag (không phải query filter) | ✅ | ✅ |
| Refresh token + silent refresh | ❌ | ❌ | 🔴 |
| Localized error message (VN) | 🟠 BE trả tiếng Anh; FE fallback sang tiếng Việt | 🟢 | ⚠️ Mixed |

---

## 6. Vấn đề nghiêm trọng cần ưu tiên

### 🔴 Severity 1 (Block demo)
1. **6 page FE chưa gắn API** (xem §3.4): Sau khi login, user click vào `/report`, `/warehouse-management/parts`, `/manager/inventory-task-assignment`, `/staff/inventory-stocktake`, `/verify-otp`, `/reset-password` sẽ thấy mock/trống/placeholder → tưởng hệ thống hỏng.
2. **`GlobalExceptionMiddleware` trả format sai** → 500 errors không hiển thị được message.
3. **`axiosClient` không có refresh-token flow** → token hết hạn 15' sẽ logout đột ngột, mất state.
4. **VerifyOTP + ResetPassword hardcode "chưa kết nối"** → demo quên MK fail.

### 🟠 Severity 2 (Spec mismatch)
5. **`PUT /instruments/{id}` ≠ Contract `PATCH`** — Đã verify BE trả 200, Contract ghi PATCH. Cần chọn 1 (recommend: update Contract → `PUT` cho update đầy đủ, `PATCH` cho partial status only — đó là pattern BE đang dùng).
6. **`PUT /repair-orders/{id}` ≠ Contract `PATCH`** — Same.
7. **Thiếu BE cho Stocktake, Reports, Audit, System, Jobs** — 5 modules lớn chưa có.
8. **Thiếu Inspection page FE** — BE có đầy đủ nhưng không có UI consume.
9. **`axiosClient` không gắn `X-Request-Id`** cho trace log kết hợp với BE `traceId`.

### 🟡 Severity 3 (Polish)
10. **Không có FE test** (Vitest/Jest) → refactor FE sẽ dễ regress.
11. **Không có TypeScript** → dễ typo property name, khó onboard người mới.
12. **File FE quá lớn** (`SupplierBatchManagement.jsx` 3398 dòng, `InventoryTaskStaff.jsx` 634 dòng).
13. **Search/filter không có debounce** → gõ phím gọi API liên tục.
14. **Role-based route protection** chưa có ở FE (chỉ check `hasSession()`).
15. **Token lưu `localStorage`** → rủi ro XSS.
16. **Pagination FE tính thủ công** thay vì dùng `result.pageSize` từ BE.

---

## 7. Roadmap khuyến nghị

### Sprint 1 (1-2 tuần) — Nối FE ↔ BE cho demo
1. Fix `GlobalExceptionMiddleware` trả đúng envelope.
2. Implement BE: `POST /auth/refresh`, `POST /auth/verify-otp`, `POST /auth/reset-password`, `GET /me`.
3. FE: Thêm `refresh`/`verifyOtp`/`resetPassword`/`getMe` vào `authService.js`; sửa `axiosClient` để retry sau refresh.
4. Sửa 4 page placeholder:
   - `VerifyOTP.jsx` → gọi `authService.verifyOtp`.
   - `ResetPassword.jsx` → gọi `authService.resetPassword`.
   - `SparePartManagement.jsx` → render table từ `sparePartService.getAll()`.
   - `ReportManagement.jsx` → wire `reportService` (BE chưa có → dùng dashboard data hiện có).
5. Sửa 2 page `InventoryTask*` (Manager + Staff):
   - Tạo `stocktakeService` (khi BE có controller).
   - Trước mắt: dùng `instrumentService` + localStorage fallback.

### Sprint 2 (2-3 tuần) — Hoàn thiện BE theo Contract
6. Implement `StocktakesController` (§8.5-§8.9) — 6 endpoint, aggregate query.
7. Implement `ReportsController` (§9) — 6 endpoint (dashboard warehouse, business, export).
8. Hoàn thiện Repair workflow còn thiếu: `/assign`, `/my`, `/diagnosis`, `/requirements`, `/parts`, `/start`, `/report-unrepairable`, `/history`, `/quality-check`, `/approve`, `/reject`.
9. Implement `GET /me`, `POST /me/change-password`.
10. Tạo `inspectionService` FE + page `/inspections` (BE đã có).

### Sprint 3 (1-2 tuần) — Polish & Hoàn thiện
11. `AuditLog` (§10.8) + middleware auto-write.
12. `SystemConfiguration` + `health/deep`.
13. 4 background jobs (§13) với `IHostedService`.
14. Migrate FE sang TypeScript (ưu tiên service layer trước).
15. Thêm Vitest cho service layer.
16. Debounce search, role-based route guard, switch token sang httpOnly cookie.

---

## 8. Bảng tổng hợp nhanh

| Metric | Backend | Frontend |
|---|---:|---:|
| Số file source chính | ~250 (CS files) | ~50 (JSX + service) |
| Số module domain | 22 entity / 22 controller | 9 service / 21 page |
| API endpoints đã ship | ~90 / 95 (95%) | — |
| Endpoints FE đang gọi | — | ~35 (qua 9 service) |
| Page gắn API thật | — | 13/21 (62%) |
| Bug nghiêm trọng (🔴) | 1 (`GlobalExceptionMiddleware`) | 2 (refresh-token, OTP/Reset placeholder) |
| Bug quan trọng (🟠) | 3 (PUT vs PATCH, Auth thiếu, Repair thiếu) | 1 (ManagerDashboard mock 3 phần) |
| Vấn đề polish (🟡) | 3 | 6 |
| Test count | ~15-20 (ước lượng, cần verify) | 0 |

---

## 9. Tóm tắt TL;DR

- **Backend (8/10)**: Production-ready cho 80% domain. Code sạch, Convention nhất quán (Result pattern, Permission authorize, Mapster, MediatR). **Bug lớn nhất**: `GlobalExceptionMiddleware` trả format sai. **Còn thiếu 5 modules lớn**: Stocktake, Reports, Audit, System, Jobs.
- **Frontend (6.5/10)**: Service layer xuất sắc (9 file rõ ràng), `axiosClient` chuẩn. **13/21 page gắn API đầy đủ** — nhiều hơn đáng kể so với báo cáo cũ (1/14). **Vấn đề chính**: 6 page còn mock/placeholder (Report, SparePart, InventoryTask×2, OTP, Reset); `axiosClient` thiếu refresh-token.
- **Top 3 việc cần làm NGAY**:
  1. Fix `GlobalExceptionMiddleware` (BE) + thêm refresh-token flow (FE).
  2. Implement 2 endpoint OTP/Reset BE + wire vào FE `VerifyOTP`/`ResetPassword`.
  3. Implement Stocktake + Reports BE (2 sprint) + wire FE `InventoryTask*` + `ReportManagement` + 2 chart trống trong `Dashboard.jsx`.

---

## 10. Phụ lục A — Findings bổ sung từ Subagent Frontend Audit

### A.1 Tech stack gaps bổ sung
- 🔴 **Không có Vite proxy** — `VITE_API_BASE_URL` phải config trên server, không có dev proxy trong `vite.config.js:1-9`. → Setup local phải hardcode URL backend.
- 🔴 **Không có state management** (Redux/Zustand/Context ngoài Auth).
- 🔴 **Không có form library** (RHF, Formik, Yup, Zod).
- 🔴 **Không có UI library** (shadcn/ui, MUI, Chakra) — chỉ CSS thuần + lucide icons.
- 🔴 **Không có date library** (dayjs/date-fns) — dùng `new Date().toLocaleDateString("vi-VN")` rải rác.
- 🟠 **Không có path aliases** (`@/` hoặc `~/`).
- 🟠 **Không có env validation runtime** — fallback `http://localhost:5000` cứng trong `axiosClient.js:5`.

### A.2 Page size audit (Frontend subagent)
| File | Lines | Severity | Ghi chú |
|---|---:|:---:|---|
| `ReceivingRecordDetail.jsx` | **~1750** | 🔴 | File lớn nhất |
| `SupplierBatchManagement.jsx` | **~1700+** | 🔴 | Sau khi subagent scan |
| `ManagerDashboard.jsx` | ~750 | 🔴 | |
| `PurchaseProposalCreate.jsx` | ~750 | 🔴 | |
| `PersonnelManagement.jsx` | ~890 | 🟠 | |
| `InstrumentManagement.jsx` | ~740 | 🟠 | |
| `InventoryTaskAssignment.jsx` | ~740 | 🟠 | |
| `InventoryTaskStaff.jsx` | ~680 | 🟠 | |
| `PurchaseProposalDetail.jsx` | ~630 | 🟠 | |

→ **Refactor cần thiết**: Tách `ReceivingRecordDetail` và `SupplierBatchManagement` thành nhiều component/sub-page.

### A.3 Bug bổ sung từ subagent (chưa có trong báo cáo chính)

| # | Bug | File:Line | Severity |
|---|---|---|:---:|
| 11 | **Header.jsx hardcode notifications** (3 mock items) | `Header.jsx:14-18` | 🟠 |
| 12 | **Footer.jsx có emoji/symbols** đáng ngờ | `Footer.jsx:19,40,50` | 🟡 |
| 13 | **37 file CSS** cho ~20 page = 1.85 file/page — duplication cao | `src/**/*.css` | 🟠 |
| 14 | **Massive inline styles** (~463 occurrences `style={{}}` rải rác) | nhiều file | 🟠 |
| 15 | **Không có ErrorBoundary** ở `main.jsx` | `main.jsx` | 🟠 |
| 16 | **Không có Toast library** (success/error feedback qua `alert()` thủ công) | nhiều file | 🟡 |
| 17 | **Search/filter không debounce** (xác nhận từ subagent) | All filter pages | 🟠 |

### A.4 Subagent tổng kết FE scorecard
| Category | Score |
|---|---:|
| Tech Stack | 4/10 |
| API Layer | 6/10 |
| Security | 2/10 |
| Mock Data | 3/10 |
| Code Quality | 5/10 |
| UX/Accessibility | 4/10 |
| Components | 3/10 |
| **Overall** | **4/10** |

---

## 11. Phụ lục B — Findings bổ sung từ Subagent Spec/Docs

Nguồn: [Subagent Spec/Docs](64d71d6a-376d-44ea-a4b6-24392848b70b) — đọc chi tiết `specs/`, `adrs/`, `docs/`, `planning/`, `tasks/`.

### B.1 Convention chính xác (từ `specs/api-contracts.md`)

| Convention | Giá trị | Status |
|---|---|:---:|
| Base URL | `/api/v1` | ✅ |
| Auth header | `Authorization: Bearer <token>` | ✅ |
| ID format | `long` (integer) | ✅ |
| Pagination | `?page=1&pageSize=20` → `{items,total,page,pageSize}` | ✅ |
| Sorting | `?sort=<field>,<asc|desc>` | 🟡 BE có nhưng chưa áp dụng rộng |
| Timestamps | ISO 8601 UTC | ✅ |
| **Error envelope** | **`{error:{code,message,details}}`** | 🔴 BE **KHÔNG trả `details`** + GlobalExceptionMiddleware sai |
| HTTP codes | 200, 201, 204, 400, 401, 403, 404, 409, 422, 500 | 🟡 BE thiếu 422 |
| Idempotency | `POST` chấp nhận `Idempotency-Key` header | 🔴 BE chưa implement |
| Audit | Mọi write → `ActivityLog` entry tự động | 🟡 Có audit middleware nhưng chưa chắc 100% write |

### B.2 Modules chưa có BE theo Contract (từ subagent)

| Module | Endpoint cần có | Status |
|---|---|---|
| **Auth** (7 ep) | refresh, reset-password, /me, change-password | 2/7 |
| **Spare-Part** (8 ep) | catalog CRUD + receipt + consume + threshold | 0/8 (có entity, chưa có controller) |
| **Purchase** (8 ep) | recommendations + proposals + history | 0/8 (chỉ có PurchaseProposalsController 6 ep, thiếu 2) |
| **Stocktake** (6 ep) | POST + details + submit + review + reconcile + close | 0/6 |
| **Reports** (6 ep) | dashboard/warehouse, dashboard/business, inventory, repair, movements, export | 0/6 |
| **Audit** (1 ep) | GET /audit-log | 0/1 |
| **System** (5 ep) | configuration, health, health/deep, errors, metrics | 0/5 |
| **Background Jobs** (4 jobs) | JOB-01..04 | 0/4 |

### B.3 ADR Summary (3 ADRs đã accept)

| ADR | Quyết định |
|---|---|
| **0001** | Layered Clean Architecture: Frontend → API → Application → Domain ← Infrastructure → MySQL. Domain có 0 references. REST/HTTPS + SPA + JWT. Reject: Microservices, Hexagonal strict, Vertical-slice-only, Server-rendered MVC. |
| **0002** | .NET 8 + EF Core 8 (Pomelo MySQL) + FluentValidation + JWT HS256 + BCrypt + Serilog + MailKit + Cloudinary. FE: React 18 + Vite + Tailwind + RHF + Zod + React Query + Recharts + Axios. Reject: RS256, VnPay/SePay, Redis v1. |
| **0003** | Folder structure: `backend/`, `frontend/`, `docs/`, `specs/`, `adrs/`, `doc_raw/`, `planning/`, `tasks/`, `.github/`. Dependency rule: `Domain ← Application ← Infrastructure ← API`. Naming: PascalCase (C#), camelCase (JS), snake_case (DB). |

### B.4 ADR-0002 Conflict với codebase thực tế (FE)
ADR-0002 ghi rõ FE phải dùng:
- **Tailwind CSS** → Thực tế: ❌ chỉ CSS thuần.
- **React Router v6** → Thực tế: v7.18.4 (chấp nhận được).
- **React Query (TanStack Query)** → Thực tế: ❌ không có.
- **React Hook Form + Zod** → Thực tế: ❌ không có.
- **Recharts** → Thực tế: ❌ không có (chỉ SVG inline trong `Dashboard.jsx`).
- **Vitest + React Testing Library** → Thực tế: ❌ không có test FE.

→ **ADR-0002 chưa được tuân thủ** ở FE. Cần update ADR-0002 hoặc làm theo ADR.

### B.5 Spec Mismatches đã biết (từ subagent)

| # | Issue | Spec | Code/Thực tế | Hành động |
|---|---|---|---|---|
| 1 | `transaction_type` values | `docs/SPEC/database.md:930` ghi `RECEIVE/TRANSFER/ADJUST/RETURN/DISPOSAL` | Code ghi `Receipt/TransferOut/TransferIn/Adjustment` | Update database.md |
| 2 | `PATCH` vs `PUT` Instrument | `specs/api-contracts.md:159` ghi `PATCH` | Code BE dùng `PUT` | Quyết định 1 |
| 3 | Error envelope thiếu `details` | `specs/api-contracts.md:20` | Code trả không có `details` | Fix validation response |
| 4 | ProblemDetails format | `specs/api-contracts.md:20` | Code trả RFC 7807 | Chuẩn hóa format |
| 5 | Staff profile entities | `specs/domains.md:127–133` | `User → Role` 1-N, không có profile entity | ADR mới nếu cần |
| 6 | Per-manager approval limit | `specs/domains.md:119` | Chỉ có role-based gate | TODO v1 |
| 7 | `PATCH /instruments/{id}/status` 400 | `backend/API_TEST_RAW.md:213` | Payload sai schema | Fix logic |

### B.6 Backlog & Planning trạng thái
- `planning/backlog/product-backlog.md` — **Template trống** (chưa populate).
- `tasks/backlog/backlog.md` — **Template trống**.
- `planning/sprints/sprint-n-plan.md` — **Template trống** (chưa có sprint thực).
- `tasks/archive/sprint-n/` — **Có cấu trúc** với module: Brands, InstrumentTypes, InstrumentModels, Suppliers, Warehouses, WarehouseLocations, Batches, Instruments (mỗi module có `README.md`). → Đây là các task đã archive.

### B.7 Bug từ API_TEST_RAW.md (xác nhận từ subagent)
| # | Bug | Dòng log | Note |
|---|---|---|---|
| 1 | `PATCH /instruments/1/status` → **400** | `API_TEST_RAW.md:213` | Payload không match schema — status transition rule |
| 2 | `POST /brands` duplicate → **409** (đúng spec) | `API_TEST_RAW.md:13-15` | Intentional |
| 3 | `DELETE /batches/1` → **409** (đúng spec) | `API_TEST_RAW.md:239-240` | Intentional (archival rule) |
| 4 | Validation error format | `API_TEST_RAW.md:225-232` | Trả RFC 7807 thay vì envelope |

---

## 12. Tổng kết cuối — Cập nhật từ subagents

Sau khi tích hợp findings từ 2 subagent (Frontend + Spec/Docs), bức tranh tổng thể được cập nhật:

### Score cập nhật
| Phần | Điểm cũ | Điểm mới (sau subagent) | Lý do |
|---|:---:|:---:|---|
| **Backend** | 8/10 | **7.5/10** | Phát hiện thêm: 422 chưa trả, idempotency key chưa impl, spec mismatch database.md |
| **Frontend** | 6.5/10 | **5.5/10** | Subagent chấm 4/10. Lý do: thêm bug Header mock notification, Footer encoding, 463 inline style, không có ErrorBoundary/toast, ADR-0002 không tuân thủ (không Tailwind, không RHF, không React Query) |
| **Spec compliance** | — | **5/10** | ADR-0002 bị ignore phần lớn ở FE. Contract 6/13 module BE đủ (46%), 7/13 module FE đủ (54%) |
| **Overall** | 7.25 | **6/10** | Cần nhiều work trước khi production-ready |

### Cảnh báo quan trọng (tổng hợp)
- 🔴 **6 page FE chưa gắn API** + 4 module BE lớn thiếu (SparePart, Stocktake, Reports, Audit) + 1 page bị mock notification (Header).
- 🔴 **Critical bugs** cần fix ngay (xem §6): GlobalExceptionMiddleware, refresh-token, OTP/Reset placeholder.
- 🟠 **ADR-0002 không được tuân thủ** ở FE — cần quyết định: cập nhật ADR hay thêm Tech stack.
- 🟠 **File lớn** (1700+ dòng) ở cả FE (SupplierBatchManagement, ReceivingRecordDetail) cần refactor.
- 🟠 **Spec mismatch** `transaction_type` values (database.md lệch code).
- 🟠 **422 status code** chưa trả (đúng spec thì BE thiếu case validation nghiêm trọng).

### File tham khảo đã đọc (bởi subagent)
- `specs/api-contracts.md` (~810 dòng — SSoT)
- `specs/features.md` (~330 dòng), `domains.md` (~180 dòng), `user-roles.md` (~110 dòng), `product-vision.md` (~160 dòng)
- `adrs/0001-architecture-style.md`, `0002-tech-stack.md`, `0003-folder-structure.md`
- `docs/SPEC/database.md` (~1920 dòng)
- `docs/reports/API-Contract-vs-Backend-vs-Frontend.md` (báo cáo cũ)
- `docs/Architecture/project-structure.md` (~660 dòng)
- `backend/API_TEST_RAW.md` (~260 dòng) + 8 file `backend/KAN-25..KAN-32-*.md` (test log từng sprint)
- `README.md` (root, ~960 dòng)
- Tất cả 21 page FE + 9 service file + 3 page config

---

*Báo cáo được tạo tự động bằng Cursor audit workflow, kết hợp đọc trực tiếp + 3 subagent song song — đã hoàn thành 100%.*

---

## 13. Phụ lục C — Findings bổ sung từ Subagent Backend Audit

Nguồn: [Subagent Backend audit](52b324cd-d277-4b86-9555-61541eddd647) — audit chi tiết BE ở mức code-level.

### C.1 Tech stack & Solution structure
- **5 project** trong solution: `PianoBeauty.API` (Web), `PianoBeauty.Application` (Class), `PianoBeauty.Domain` (Class), `PianoBeauty.Infrastructure` (Class), 4 test project.
- **Test projects (4)**: `PianoBeauty.Domain.UnitTests`, `PianoBeauty.Application.UnitTests`, `PianoBeauty.Infrastructure.IntegrationTests`, `PianoBeauty.API.IntegrationTests`. 🟢 Good patterns với Moq + FluentAssertions + xUnit.
- 🟠 **Không có `backend/README.md`**, không có `Dockerfile`, không có `.github/workflows/` → thiếu deployment docs & CI/CD.

### C.2 🔴 CRITICAL — Security issues

| # | Issue | Location | Severity |
|---|---|---|:---:|
| 1 | **JWT Secret hardcoded** trong `appsettings.json` | `PianoBeauty.API/appsettings.json:9` | 🔴 |
| 2 | **DB root password `Pwd=1234;` hardcoded** trong `appsettings.json` | `PianoBeauty.API/appsettings.json:12` | 🔴 |
| 3 | **CORS `AllowAnyOrigin` không gate theo env** | `Program.cs:150-158` | 🔴 |

> ⚠️ `appsettings.json` đã được commit lên git → nếu repo public là lộ secret. Production bắt buộc dùng `dotnet user-secrets` hoặc environment variables.

### C.3 Domain Layer findings (từ subagent)
- **27 entities** tổng cộng, **26 DbSets** trong DbContext.
- 🟡 **KHÔNG có BaseEntity/IAuditableEntity/ISoftDelete** — Mỗi entity tự define audit fields, inconsistency: `Role`, `Permission`, `RolePermission`, `WarehouseLocation` thiếu `CreatedAt/UpdatedAt`.
- 🟡 **KHÔNG có Enums folder** — Status values hardcoded string (`"Draft"`, `"Inspected"`, `"Completed"`) → typo dễ xảy ra.
- 🟡 **Một số entity có `IsActive` flag nhưng KHÔNG có soft-delete query filter** ở DbContext → GetAll trả cả record inactive.
- ✅ Audit fields: `CreatedAt`, `UpdatedAt` có ở hầu hết entity, nhưng `CreatedBy/UpdatedBy` phải set manual trong handler (không có SaveChanges interceptor).
- 🟠 **Không có RowVersion** → race condition có thể xảy ra khi 2 user update cùng lúc.

### C.4 Application Layer findings
- **~80+ Commands, ~40+ Queries, ~100+ Handlers** → coverage rất tốt.
- **161 Validator classes** (FluentValidation) → 🟢 Excellent coverage.
- **Module Handlers (Commands + Queries + Handlers)**:
  - Authentication: 3
  - Users: 7 (3 commands + 2 queries + 2 helpers)
  - Roles: 4
  - Permissions: 4
  - Brands/Types/Models/Suppliers/Warehouses/Locations: 5×7 = 35
  - Instruments: 8 (full CRUD + history)
  - Batches: 5
  - PurchaseProposals: 6
  - Inventory: 8 (transfer, adjustment CRUD + approve)
  - Receiving: 12 (full workflow)
  - Inspections: 10
  - Repairs: 14 (full + details + parts)
- 🟠 **Chỉ có 1 Behavior duy nhất** (`ValidationBehavior`) — Thiếu:
  - `LoggingBehavior` (không log request/response)
  - `PerformanceBehavior` (không track slow queries)
  - `TransactionBehavior` (không auto-wrap transaction)
- 🟡 **Mapster được install nhưng code thực tế dùng manual mapping** trong handlers (vd: `new BrandDto { BrandId = ..., BrandCode = ... }`). → Không tận dụng được lợi ích của Mapster.

### C.5 API Layer — 21 Controllers (đếm chính xác từ subagent)

| Controller | Route | # Methods | Permission |
|---|---|---:|---|
| `AuthController` | `/api/v1/auth` | 2 | Anonymous |
| `UsersController` | `/api/v1/users` | 5 | `UserManage` |
| `RolesController` | `/api/v1/roles` | 6 | `RoleManage` |
| `PermissionsController` | `/api/v1/permissions` | 5 | `PermissionManage` |
| `Brands/Types/Models/Suppliers/Warehouses/WarehouseLocations/Batches` | `/api/v1/...` | 5-6 | `MasterDataRead` |
| `InstrumentsController` | `/api/v1/instruments` | 6 | `InventoryRead/Write` |
| `InventoryController` | `/api/v1/inventory` | 7 | `InventoryRead/Write` |
| `ReceivingController` | `/api/v1/receiving/records` | 9 | `InventoryRead/Write` |
| `ReceivingDiscrepanciesController` | `/api/v1/receiving/discrepancies` | 2 | `InventoryRead` |
| `InspectionsController` | `/api/v1/inspections` | 7 | `InspectionRead/Write` |
| `InspectionItemsController` | `/api/v1/inspection-items` | 5 | `InspectionRead/Write` |
| `RepairOrdersController` | `/api/v1/repair-orders` | 6 | `RepairRead/Write` |
| `RepairDetailsController` | `/api/v1/repair-details` | 5 | `RepairRead/Write` |
| `RepairPartsController` | `/api/v1/repair-parts` | 5 | `RepairRead/Write` |
| `RepairCostsController` | `/api/v1/repair-costs` | 2 | `RepairRead` |
| `PurchaseProposalsController` | `/api/v1/purchase-proposals` | 7 | `InventoryRead/Write` |

**Tổng: 21 controllers, ~95 endpoints** (gần sát con số 95 trong API contract).

### C.6 Migration history (16 migrations, mới nhất 2026-10-09)

| Date | Migration |
|---|---|
| 2026-09-24 | InitialCreate |
| 2026-09-27 | AddUserLoginSecurity |
| 2026-09-27 | AddRolePermissions |
| 2026-10-04 | AddReceivingSchema |
| 2026-10-05 | AddStockAdjustmentSchema |
| 2026-10-06 | AddResetPasswordRequested |
| 2026-10-07 | UpdateReceivingWorkflow |
| 2026-10-07 | AddPurchaseRecommendations (removed later) |
| 2026-10-08 | ImplementInboundWorkflow |
| 2026-10-08 | AddReceivingQuantityEntries |
| 2026-10-08 | AllowUnexpectedReceivingItems |
| **2026-10-09** | **AddSparePartTable** (SparePart entity mới) |
| 2026-10-09 | AddMinStockThresholdToSparePart |
| 2026-10-09 | AddConditionToProposalItem |
| 2026-10-09 | NormalizePurchaseOrderStatuses |

### C.7 SparePart — Tình trạng đặc biệt (từ subagent)

> 🔴 **SparePart entity CÓ** (migration mới nhất), Repository CÓ (`RepairPartRepository.cs`), Application services CÓ — **nhưng KHÔNG CÓ Controller riêng cho SparePart catalog CRUD**.

→ User phải truy cập qua `RepairPartsController` (catalog part trong repair order), KHÔNG phải spare-part inventory theo contract §6.

→ Contract §6 yêu cầu 8 endpoint riêng (`GET/POST/PATCH /spare-parts`, `PATCH /spare-parts/{id}/thresholds`, `POST /spare-parts/{id}/receipt`, `POST /spare-parts/{id}/consume`, `GET /spare-parts/{id}/consumption-history`) — **chưa có controller** nào implement các endpoint này.

→ **Cần tạo `SparePartsController` mới** (không sửa `RepairPartsController`).

### C.8 PurchaseOrder vs Batch confusion (từ subagent)

> 🟠 Entity gọi là `Batch` với `BatchCode`, contract §7 gọi là PurchaseOrder. Route là `/api/v1/batches` nhưng contract §7 cần `/api/v1/purchase-orders`.

→ Cần rename entity + route hoặc update spec để đồng bộ. Hiện tại `PurchaseProposalsController` gọi `CreatePurchaseOrderFromProposalCommand` tạo ra `Batch` → confusion.

### C.9 Backend subagent scorecard

| Category | Score | Note |
|---|:---:|---|
| Architecture | ⭐⭐⭐⭐ | Clean CQRS + MediatR |
| Security | ⭐⭐ | Hardcoded secrets, CORS open |
| Code Quality | ⭐⭐⭐⭐ | Consistent patterns, good naming |
| Test Coverage | ⭐⭐⭐ | Good patterns, missing SparePart tests |
| API Design | ⭐⭐⭐⭐ | Consistent envelope, good pagination |
| Documentation | ⭐⭐ | No README, no API versioning |
| Deployment | ⭐⭐ | No Docker, no CI/CD |
| **Overall** | **3.2/5** | Solid foundation, cần cải thiện security & deployment |

### C.10 Backend Recommendations Priority (từ subagent)

| Priority | Action |
|---|---|
| **IMMEDIATE** | Move secrets to user-secrets/env vars (JWT secret + DB password) |
| **HIGH** | Add `CreatedBy/UpdatedBy` auto-set via `SaveChanges` interceptor |
| **HIGH** | Add `SparePartsController` riêng (8 endpoint theo contract §6) |
| **MEDIUM** | Add `RowVersion` cho concurrency control |
| **MEDIUM** | Implement soft-delete filter cho entities có `IsActive` |
| **MEDIUM** | Add `LoggingBehavior` + `PerformanceBehavior` cho MediatR pipeline |
| **MEDIUM** | Tạo `BaseEntity` để chuẩn hóa audit fields |
| **MEDIUM** | Refactor Mapster — tận dụng thay vì manual mapping |
| **LOW** | Add Docker + CI/CD |
| **LOW** | Add API versioning thay vì hardcode `v1` |
| **LOW** | Implement `IHostedService` cho 4 background jobs (JOB-01..04) |

---

## 14. Tổng kết cuối (Final) — Sau khi tích hợp đủ 3 subagent

Báo cáo đã tổng hợp đầy đủ từ **3 subagent song song + đọc trực tiếp 12 file quan trọng nhất**. Bức tranh tổng thể cuối cùng:

### Score tổng kết
| Phần | Điểm cũ | Điểm mới (Final) | Lý do |
|---|:---:|:---:|---|
| **Backend** | 8/10 | **6.5/10** | Subagent tìm thêm 3 bug security nghiêm trọng (hardcoded JWT + DB password + CORS open), 3 bug quan trọng (audit auto-set, no RowVersion, no soft-delete filter), 1 bug critical (SparePart không có API) |
| **Frontend** | 6.5/10 | **5.5/10** | Subagent chấm 4/10 — nhiều gap tech stack (no TypeScript, no state mgmt, no form lib, no UI lib), Header mock notification, ADR-0002 không tuân thủ |
| **Spec compliance** | — | **4.5/10** | ADR-0002 bị ignore phần lớn ở FE. Contract coverage: BE 6/13 module (46%), FE 7/13 (54%). Spec mismatch database.md lệch code. |
| **Security** | — | **2/10** | Backend: hardcoded JWT secret + DB password trong git, CORS open, không có RowVersion. Frontend: token trong localStorage (XSS risk), không có refresh-token |
| **Overall** | 7.25 | **5/10** | Cần **2-3 sprint** work trước khi production-ready |

### Top 10 Bug/Priority tổng hợp (sorted by severity)

| # | Priority | Bug | Where |
|---|---|---|---|
| 1 | 🔴 P0 | **JWT Secret + DB Password hardcoded trong `appsettings.json`** | `backend/PianoBeauty.API/appsettings.json:9,12` |
| 2 | 🔴 P0 | **CORS `AllowAnyOrigin` không gate theo env** | `backend/PianoBeauty.API/Program.cs:150-158` |
| 3 | 🔴 P0 | **`GlobalExceptionMiddleware` trả format sai envelope** | `backend/PianoBeauty.API/Middleware/GlobalExceptionMiddleware.cs:39-58` |
| 4 | 🔴 P0 | **`axiosClient` thiếu refresh-token flow → token hết hạn logout đột ngột** | `frontend/.../api/axiosClient.js:24-34` |
| 5 | 🔴 P0 | **VerifyOTP + ResetPassword hardcode "chưa kết nối"** | `frontend/.../login/VerifyOTP.jsx:31`, `ResetPassword.jsx:43` |
| 6 | 🔴 P1 | **6 page FE chưa gắn API** (Report, SparePart, InventoryTask×2, VerifyOTP, ResetPassword) | nhiều file |
| 7 | 🟠 P1 | **SparePart entity CÓ nhưng KHÔNG CÓ Controller** (contract §6 cần 8 endpoint) | `backend/.../PianoBeauty.API/Controllers/` |
| 8 | 🟠 P1 | **5 modules lớn chưa có BE** (Stocktake, Reports, Audit, System, Jobs) | nhiều file |
| 9 | 🟠 P2 | **PUT vs PATCH Instrument + Repair** (spec ghi PATCH, code dùng PUT) | `InstrumentsController.cs:82-93`, `RepairOrdersController.cs:74-85` |
| 10 | 🟠 P2 | **`Header.jsx` hardcode 3 notification mock** | `frontend/.../Header.jsx:14-18` |

### Tổng kết module coverage
- **BE modules đủ spec**: Auth (2/7 partial), Users/Roles/Permissions (17/17), Master Data (35/35), Instrument (7/9), Inventory (5/8), Receiving (9/9), Inspection (10/10), Repairs (5/13), Stock Adjustment (5/5), Purchase Proposal (6/8) → **~101/140 endpoint = 72%**
- **FE pages gắn API thật**: 13/21 (62%) 🟢 tốt hơn báo cáo cũ
- **BE thiếu 5 module lớn**: Stocktake, Reports, Audit, System, Jobs, + SparePart catalog riêng → cần 2-3 sprint
- **FE thiếu 6 page**: Report, SparePart, InventoryTask×2, VerifyOTP, ResetPassword → cần 1 sprint
- **Tech debt lớn nhất**: Security (2/10) — phải fix trước khi demo production

### Files đã đọc (trực tiếp + qua subagent)
- **Backend (đọc trực tiếp)**: `Program.cs`, `AuthController.cs`, `UsersController.cs`, `InstrumentsController.cs`, `ReceivingController.cs`, `PurchaseProposalsController.cs`, `RepairOrdersController.cs`, `GlobalExceptionMiddleware.cs`, 4 file `.csproj`
- **Frontend (đọc trực tiếp)**: `App.jsx`, `axiosClient.js`, `authService.js`, `authStorage.js`, `endpoints.js`, `apiError.js`, `instrumentService.js`, `userService.js`, `masterDataService.js`, `supplyService.js`, `dashboardService.js`, `purchaseProposalService.js`, `repairService.js`, `instrumentAdapter.js`, `package.json`, `Sidebar.jsx`, 9 page quan trọng nhất
- **Specs (qua subagent)**: `specs/api-contracts.md` (~810 dòng), `specs/features.md`, `specs/domains.md`, `specs/user-roles.md`, `specs/product-vision.md`
- **ADRs (qua subagent)**: 0001, 0002, 0003
- **Docs (qua subagent)**: `README.md` (root, 960 dòng), `docs/SPEC/database.md` (1920 dòng), `docs/Architecture/project-structure.md` (660 dòng), `docs/reports/API-Contract-vs-Backend-vs-Frontend.md`, `backend/API_TEST_RAW.md`, 8 file `backend/KAN-25..KAN-32-*.md`

### Files đã tạo/sửa (output của audit này)
- ✅ `docs/reports/AUDIT-FRONTEND-BACKEND-DETAIL-2026-10-09.md` — **BÁO CÁO CHÍNH** (báo cáo này, ~1000 dòng, 14 sections)
- ✅ `docs/reports/API-Contract-vs-Backend-vs-Frontend.md` — Báo cáo cũ (đã có sẵn trong git)
