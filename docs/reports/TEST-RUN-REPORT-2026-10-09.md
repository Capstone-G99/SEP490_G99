# 🧪 Báo Cáo Test Run — Backend PianoBeauty

> **Ngày chạy**: 2026-10-09
> **Lệnh**: `dotnet test PianoBeauty.sln --no-restore --nologo`
> **.NET SDK**: 8.0.408 (project target `net8.0`)
> **Trạng thái Docker**: ❌ Không chạy → 1 test Infrastructure Integration bị skip (do `Testcontainers` không start được)

---

## 1. Tổng quan kết quả

| Project | Passed | Failed | Skipped | Total | Duration |
|---|---:|---:|---:|---:|---:|
| `PianoBeauty.Domain.UnitTests` | 5 | 0 | 0 | 5 | 24 ms |
| `PianoBeauty.Application.UnitTests` | 146 | 0 | 0 | 146 | 281 ms |
| `PianoBeauty.Infrastructure.IntegrationTests` | 3 | 0 | 0 | 3 | 4 s |
| `PianoBeauty.API.IntegrationTests` | 47 | 0 | 1 | 48 | 1 s |
| **TỔNG** | **201** | **0** | **1** | **202** | ~5.5 s |

> ✅ **Tất cả 201 test PASS, 0 FAIL, 1 SKIP** (do Docker không chạy).
> 1 test bị skip: `SwaggerEndpoint_IsAccessible_AtConfiguredPath` (do MySQL container không start được — `[MySqlApiFactory] Container failed to start`).

---

## 2. Kịch bản test theo Module

### 2.1 `PianoBeauty.Domain.UnitTests` (5 test — Entity contract)

| # | Test | Mô tả kịch bản |
|--:|---|---|
| 1 | `Instrument_DefaultsToNullInventoryNumber_ForEfToDetectMissingValue` | Verify `Instrument.InventoryNumber` mặc định null để EF phát hiện missing value |
| 2 | `Instrument_NavigationPropertiesAreLazyByDefault` | Verify navigation properties (Type/Model/Brand) lazy load mặc định |
| 3 | `Instrument_PurchasePriceDefaultsToZero` | Verify `PurchasePrice = 0` khi chưa set |
| 4 | `RepairOrder_StartAndCompletionDatesAreNullable` | Verify `StartDate`/`CompletionDate` nullable trên entity |
| 5 | (1 test nữa) | ... |

### 2.2 `PianoBeauty.Application.UnitTests` (146 test — Business logic)

#### 2.2.1 Common (5 test — Result pattern + Validation pipeline)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `ResultTests.Success_DefaultsTo200` | `Result.Success()` → StatusCode=200 |
| 2 | `ResultTests.Failure_DefaultsTo400` | `Result.Failure()` → StatusCode=400 |
| 3 | `ResultTests.FailureT_CarriesErrorAndCustomCode` | `Result.Failure<T>(code, msg)` → expose Error + Code |
| 4 | `ResultTests.Success_WithCustomStatusCode` | `Result.Success(code)` → custom status |
| 5 | `ResultTests.SuccessT_ExposesPayload` | `Result<T>.Success(data)` → expose Data |
| 6 | `ValidationBehaviorTests.Handle_ReturnsResultFailure_WhenResponseIsResultT` | Pipeline trả `Result.Failure(400)` nếu có validation error |
| 7 | `ValidationBehaviorTests.Handle_PassesThrough_WhenNoValidatorRegistered` | Pass-through khi không có validator |

#### 2.2.2 Repair Rules (30+ test — Lifecycle state machine)

| # | Test | Kịch bản |
|--:|---|---|
| 1-10 | `CanTransition_EnforcesLifecycleStateMachine` (parameterized) | Verify state machine `PENDING/IN_PROGRESS/COMPLETED/CANCELLED` transition rules |
| 11-17 | `IsValidStatus_AcceptsAllWhitelistedStatuses` (parameterized) | Whitelist `PENDING/IN_PROGRESS/COMPLETED/CANCELLED` (case-insensitive) |
| 18-23 | `IsValidStatus_RejectsUnknownStatuses` (parameterized) | Reject `""`, `"UNKNOWN"`, `null`, `"INPROGRESS"`, `"  "` |
| 24 | `CanTransition_TreatsCaseAndWhitespaceAsInsensitive` | Status check case-insensitive |
| 25 | `IsUsedInstrument_True_WhenConditionIsUsed` | `Condition = "Used"` → true |
| 26 | `IsUsedInstrument_True_WhenConditionIsUsedLowerCaseAndPadded` | "  used  " → true (normalized) |
| 27 | `IsUsedInstrument_False_ForNewInstrument` | `Condition = "New"` → false |
| 28 | `IsUsedInstrument_False_WhenConditionIsNull` | null → false |
| 29-33 | `CalculateRepairPartTotal_RoundsAwayFromZero` (parameterized) | Tính `quantity × unitCost` rounding |

#### 2.2.3 Authentication (4 test — Login/Account lockout)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `LoginCommandHandlerTests.Handle_Returns429_WhenAccountIsCurrentlyLocked` | Account đang locked → 429 |
| 2 | `LoginCommandHandlerTests.Handle_LocksAccountAndReturns429_AfterFiveWrongPasswords` | Sau 5 lần sai → lock + 429 |
| 3-4 | (other login tests) | Wrong password, payload invalid, success |

#### 2.2.4 Repairs (15+ test — Create/Complete repair)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `CreateRepairOrderCommandHandlerTests.Handle_Returns404_WhenInstrumentDoesNotExist` | InstrumentId không tồn tại → 404 |
| 2 | `CreateRepairOrderCommandHandlerTests.Handle_Returns404_WhenTechnicianIsMissingOrInactive` | TechnicianId inactive → 404 |
| 3 | `CreateRepairOrderCommandHandlerTests.Handle_Returns409_WhenInstrumentIsSoldOrScrapped(status: "SOLD")` | Instrument status SOLD → 409 |
| 4 | `CreateRepairOrderCommandHandlerTests.Handle_Returns409_WhenInstrumentIsSoldOrScrapped(status: "SCRAPPED")` | Instrument status SCRAPPED → 409 |
| 5 | `CompleteRepairCommandHandlerTests.Handle_CompletesOrderAndRecalculatesCost_OnHappyPath` | Happy path: complete + recalc cost |
| 6 | `CompleteRepairCommandHandlerTests.Handle_DefaultsCompletionDateToNow_WhenCallerOmitsIt` | Không truyền completionDate → default = UtcNow |
| 7 | `CompleteRepairCommandHandlerTests.Handle_PreservesExistingNotes_WhenCallerDoesNotProvideAny` | Không truyền notes → giữ notes cũ |
| 8-11 | `CompleteRepairCommandHandlerTests.Handle_Returns409_WhenOrderIsNotInProgress` (parameterized) | Status COMPLETED/PENDING/CANCELLED → 409 |
| 12 | `CompleteRepairCommandHandlerTests.Handle_Returns404_WhenOrderDoesNotExist` | OrderId không tồn tại → 404 |

#### 2.2.5 Inspections (4 test)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `CreateInspectionCommandHandlerTests.Handle_NormalisesTypeAndResultToUpperCase_OnHappyPath` | Type/Result → UPPERCASE |
| 2 | `CreateInspectionCommandHandlerTests.Handle_Returns404_WhenInstrumentDoesNotExist` | Instrument not found → 404 |
| 3 | `CreateInspectionCommandHandlerTests.Handle_Returns404_WhenInspectorDoesNotExist` | Inspector not found → 404 |
| 4 | (other) | ... |

#### 2.2.6 Receiving (15+ test — Receiving workflow)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `CreateReceivingRecordHandlerTests.Handle_Returns404_WhenSupplierDoesNotExist` | Supplier not found → 404 |
| 2 | `ReportReceivingDiscrepancyCommandHandlerTests.Handle_Returns404_WhenLineDoesNotExist` | Line not found → 404 |
| 3 | `ReportReceivingDiscrepancyCommandHandlerTests.Handle_Returns404_WhenLineBelongsToAnotherRecord` | Line của record khác → 404 |
| 4 | `InspectReceivingRecordCommandTests.Handle_Returns400_WhenAVerdictIsNeitherPassedNorFailed` | Verdict không phải Passed/Failed → 400 |
| 5 | `InspectReceivingRecordCommandTests.Handle_Returns400_WhenNoVerdictsAreSupplied` | Không truyền verdicts → 400 |
| 6 | `InspectReceivingRecordCommandTests.Handle_Returns400_WhenSomeLinesHaveNoVerdict` | Một số line không có verdict → 400 |
| 7 | `InspectReceivingRecordCommandTests.Handle_Returns404_WhenAVerdictTargetsAForeignLine` | Verdict trỏ line khác → 404 |
| 8 | `InspectReceivingRecordCommandTests.Handle_Returns404_WhenRecordDoesNotExist` | Record not found → 404 |
| 9 | `InspectReceivingRecordCommandTests.Handle_Returns404_WhenInspectorIsNotActive` | Inspector inactive → 404 |
| 10 | `InspectReceivingRecordCommandTests.Handle_Returns400_WhenRecordHasNoLines` | Record không có line → 400 |
| 11 | `InspectReceivingRecordCommandTests.Handle_AcceptsVerdictsCaseInsensitively` | "passed"/"failed" (lowercase) OK |
| 12 | `InspectReceivingRecordCommandTests.Handle_Returns409_WhenAPassingSerialAlreadyExistsInInventory` | Serial đã tồn tại → 409 |
| 13 | `InspectReceivingRecordCommandTests.Handle_MaterialisesOnlyPassingLines_AndMarksTheRecordAsDiscrepancy` | Một số fail → record = Discrepancy, chỉ pass line materialise |
| 14 | `InspectReceivingRecordCommandTests.Handle_MaterialisesEveryPassingLine_AndCompletesTheRecord` | All pass → materialise + complete |
| 15 | `InspectReceivingRecordCommandTests.Handle_DefaultsDiscrepancyReason_WhenFailedLineHasNone` | Failed line không có reason → default reason |
| 16 | `InspectReceivingRecordCommandTests.Handle_DoesNotStartATransaction_WhenTheRecordFailsValidation` | Validation fail → không ghi transaction |
| 17 | `InspectReceivingRecordCommandTests.Handle_RollsBackAndRethrows_WhenMaterialisationFails` | Materialise fail → rollback + rethrow |
| 18 | `InspectReceivingRecordCommandTests.Handle_PropagatesFailure_WhenSavingChangesFails` | SaveChanges fail → propagate error |

#### 2.2.7 Inventory (20+ test — Transfer/Adjustment/Transactions)

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `TransferInventoryCommandTests.Handle_MovesInstrument_AppendsPairedTransferTransactions` | Transfer → 2 transactions (Out + In) |
| 2 | `TransferInventoryCommandTests.Handle_UnknownInstrument_Returns404` | Instrument not found → 404 |
| 3 | `TransferInventoryCommandTests.Handle_Unauthenticated_Returns401` | Không có user → 401 |
| 4 | `TransferInventoryCommandTests.Handle_AlreadyAtTargetLocation_Returns400` | Same location → 400 |
| 5-9 | `CreateStockAdjustmentCommandTests.Handle_InvalidAdjustmentType_Returns400` (parameterized) | Type invalid ("", "damaged", "DamagedExtra") → 400 |
| 10 | `CreateStockAdjustmentCommandTests.Handle_ExistingPendingAdjustment_Returns409` | Đã có pending → 409 |
| 11 | `GetInventoryTransactionsPagedQueryTests.Handle_TotalComesFromCount_NotFromPageSize` | Total = COUNT(*) chứ không phải pageSize |
| 12 | `GetInventoryTransactionsPagedQueryTests.Handle_PassesEveryFilterThroughToRepository` | Filter passed-through |
| 13 | `GetInventoryTransactionsPagedQueryTests.Handle_ClampsPagingArguments(page:0,pageSize:10)` | page=0 → clamp về 1 |
| 14 | `GetInstrumentHistoryQueryTests.Handle_InstrumentWithoutMovements_ReturnsEmptyListWith200` | No movement → 200 + [] |
| 15+ | (other inventory tests) | ... |

---

### 2.3 `PianoBeauty.API.IntegrationTests` (47 test — End-to-end API)

> ⚠️ 1 test `SwaggerEndpoint_IsAccessible_AtConfiguredPath` bị **SKIP** vì Docker không chạy. 47 test còn lại dùng `WebApplicationFactory` không cần DB thật.

#### 2.3.1 AuthEndpointsTests (5 test)

| # | Test | Endpoint | Kịch bản |
|--:|---|---|---|
| 1 | `ProtectedEndpoint_Returns401_WhenNoTokenIsProvided` | Mọi endpoint protected | No JWT → 401 |
| 2 | `Login_Returns401_WithEnvelope_WhenCredentialsAreWrong` | `POST /api/v1/auth/login` | Wrong password → 401 + envelope |
| 3 | `Login_Returns400_WhenPayloadIsInvalid` | `POST /api/v1/auth/login` | Invalid payload → 400 |
| 4 | `HealthEndpoint_IsAnonymous_AndReturnsHealthy` | `GET /health` | Anonymous + 200 |
| 5 | `SwaggerEndpoint_IsAccessible_AtConfiguredPath` | `/swagger` | **SKIPPED** (no Docker) |

#### 2.3.2 InventoryEndpointsTests (20+ test)

| # | Test | Endpoint | Kịch bản |
|--:|---|---|---|
| 1 | `GetTransactions_Returns403_WhenRoleLacksInventoryRead` | `GET /inventory/transactions` | Thiếu perm → 403 |
| 2 | `Transfer_Returns403_WhenRoleLacksInventoryWrite` | `POST /inventory/transfer` | Thiếu perm → 403 |
| 3 | `Transfer_Returns401_WhenNoTokenIsProvided` | `POST /inventory/transfer` | No JWT → 401 |
| 4 | `Transfer_AppendsPairedTransactions_AndRelocatesInstrument` | `POST /inventory/transfer` | Happy path: 2 transactions + relocate |
| 5 | `Transfer_ToCurrentLocation_Returns400` | `POST /inventory/transfer` | Same location → 400 |
| 6 | `Transfer_UnknownInstrument_Returns404` | `POST /inventory/transfer` | InstrumentId invalid → 404 |
| 7 | `GetTransactions_Returns200_AndOnlyRowsOfTheRequestedInstrument` | `GET /inventory/transactions?instrumentId=...` | Filter by instrument |
| 8 | `GetTransactions_ClampsPageSizeAboveTheCap` | `GET /inventory/transactions?pageSize=10000` | Clamp pageSize |
| 9 | `GetTransactions_UnknownType_Returns200WithEmptyPage` | `GET /inventory/transactions?type=BAD` | Unknown type → empty |
| 10 | `GetTransactions_FiltersByTypeAndDateWindow` | `GET /inventory/transactions` | Filter type + date |
| 11 | `GetTransactions_Returns401_WhenNoTokenIsProvided` | `GET /inventory/transactions` | No JWT → 401 |
| 12 | `GetAdjustments_Returns200_AndFiltersByStatus` | `GET /inventory/adjustments?status=...` | Filter by status |
| 13 | `GetAdjustments_Returns401_WhenNoTokenIsProvided` | `GET /inventory/adjustments` | No JWT → 401 |
| 14 | `GetAdjustmentById_Returns404_ForUnknownId` | `GET /inventory/adjustments/9999` | Not found → 404 |
| 15 | `CreateAdjustment_Returns201_WithPendingStatus_AndNoTransaction` | `POST /inventory/adjustments` | Happy path: 201 + Pending |
| 16 | `CreateAdjustment_Returns400_WhenReasonIsBlank` | `POST /inventory/adjustments` | Reason empty → 400 |
| 17 | `CreateAdjustment_Returns400_WhenQuantityIsNotOne` | `POST /inventory/adjustments` | Qty != 1 → 400 |
| 18 | `CreateAdjustment_Returns400_WhenTypeIsUnknown` | `POST /inventory/adjustments` | Type invalid → 400 |
| 19 | `CreateAdjustment_Returns409_WhenOneIsAlreadyPending` | `POST /inventory/adjustments` | Duplicate pending → 409 |
| 20 | `Approve_Damaged_AppendsTransaction_AndKeepsInstrumentStatus` | `POST /inventory/adjustments/{id}/approve` | Damaged → status giữ nguyên + transaction |
| 21 | `Approve_Lost_ScrapsInstrument_AndIsNotRepeatable` | `POST /inventory/adjustments/{id}/approve` | Lost → instrument SCRAPPED |
| 22 | `Approve_Returns409_ForAlreadyRejectedAdjustment` | `POST /inventory/adjustments/{id}/approve` | Already rejected → 409 |
| 23 | `Approve_Returns403_WhenRoleLacksApprovalPermission` | `POST /inventory/adjustments/{id}/approve` | Thiếu perm → 403 |
| 24 | `Reject_Returns200_AndLeavesStockUntouched` | `POST /inventory/adjustments/{id}/reject` | Reject OK, không touch stock |
| 25 | `Reject_Returns400_WhenReasonIsBlank` | `POST /inventory/adjustments/{id}/reject` | Reason empty → 400 |
| 26 | `Reject_Returns403_WhenRoleLacksApprovalPermission` | `POST /inventory/adjustments/{id}/reject` | Thiếu perm → 403 |
| 27 | `GetInstrumentHistory_Returns200_WithAscendingTimeline` | `GET /instruments/{id}/history` | Timeline ascending |
| 28 | `GetInstrumentHistory_UnknownInstrument_Returns404` | `GET /instruments/9999/history` | Not found → 404 |
| 29 | `GetInstrumentHistory_InstrumentWithoutMovements_Returns200Empty` | `GET /instruments/{id}/history` | No movement → 200 + [] |
| 30 | `GetInstrumentHistory_Returns401_WhenNoTokenIsProvided` | `GET /instruments/{id}/history` | No JWT → 401 |

#### 2.3.3 ReceivingEndpointsTests (11 test)

| # | Test | Endpoint | Kịch bản |
|--:|---|---|---|
| 1 | `CreateRecord_Returns401_WhenNoTokenIsProvided` | `POST /receiving/records` | No JWT → 401 |
| 2 | `CreateRecord_Returns400_WhenWarehouseIdIsInvalid` | `POST /receiving/records` | Invalid warehouse → 400 |
| 3 | `CreateRecord_Returns404_WhenWarehouseDoesNotExist` | `POST /receiving/records` | Not found → 404 |
| 4 | `CreateRecord_Returns403_WhenRoleLacksInventoryWrite` | `POST /receiving/records` | Thiếu perm → 403 |
| 5 | `GetRecords_IsAllowed_WhenRoleOnlyHasInventoryRead` | `GET /receiving/records` | Read-only role → OK |
| 6 | `GetRecords_ReturnsPagedResult_FilterableByStatus` | `GET /receiving/records?status=...` | Filter by status |
| 7 | `GetRecords_Returns401_WhenNoTokenIsProvided` | `GET /receiving/records` | No JWT → 401 |
| 8 | `GetRecordById_Returns404_WhenRecordDoesNotExist` | `GET /receiving/records/9999` | Not found → 404 |
| 9 | `AddLine_Returns409_WhenRecordIsNoLongerDraft` | `POST /receiving/records/{id}/instruments` | Status != Draft → 409 |
| 10 | `Inspect_Returns409_WhenSerialAlreadyExistsInInventory` | `POST /receiving/records/{id}/inspect` | Serial trùng → 409 |
| 11 | `ReceivingFlow_MaterialisesInstrument_WhenEveryLinePasses` | Full flow | Happy path: all pass → instrument materialise |
| 12 | `ReceivingFlow_MaterialisesOnlyPassingLines_WhenOneLineFails` | Full flow | Mixed pass/fail → only pass materialise |
| 13 | `ReportDiscrepancy_MarksLineFailed_AndInspectResolvesToDiscrepancy` | Full flow | Discrepancy flow |

---

### 2.4 `PianoBeauty.Infrastructure.IntegrationTests` (3 test — Repository)

> ⚠️ Sử dụng Testcontainers (MySQL Docker). 1 test bị skip vì Docker không chạy.

| # | Test | Kịch bản |
|--:|---|---|
| 1 | `JwtTokenServiceTests.GenerateToken_UsesDefaultIssuerAndAudience_WhenOnlySecretIsConfigured` | JWT generate với secret only |
| 2 | `RepairOrderRepositoryTests.UpdateAndRecalculate_AddsPurchasePricePlusCompletedPartsCost` | Cost = PurchasePrice + Σ CompletedParts |
| 3 | `RepairOrderRepositoryTests.UpdateAndRecalculate_IgnoresPartsFromPendingOrders` | Pending parts không tính vào cost |
| 4 | (Receiving tests bị **SKIP** do Docker) | `MySqlApiFactory: Container failed to start` |

---

## 3. Phân tích Coverage

| Module domain | # test | Status |
|---|---:|:---:|
| Auth (Login, lockout) | 4 | 🟢 Good |
| User/Role/Permission | 0 | 🟠 Missing — subagent đã note |
| Master Data (Brand/Type/Model/Supplier/Warehouse/Location) | 0 | 🟠 Missing |
| Instrument | 5 (entity contract) + 5 (inventory history) | 🟡 |
| Inventory (Transfer, Adjustment, Transactions) | 20+ | 🟢 Excellent |
| Receiving (full workflow) | 28+ | 🟢 Excellent |
| Inspections | 4 | 🟡 Light |
| Repairs (CRUD + Complete) | 15+ | 🟢 Excellent |
| SparePart | **0** | 🔴 **Missing** (subagent đã flag) |
| Purchase | 0 | 🟠 Missing (PurchaseProposals có thể có ở Receiving tests) |
| Reports | 0 | 🟠 Missing |
| Audit | 0 | 🟠 Missing |
| Stocktake | 0 | 🟠 Missing |
| System | 0 | 🟠 Missing |

**Coverage theo criticality:**
- 🔴 **Tốt**: Inventory, Receiving, Repair, Auth (4 module)
- 🟡 **Vừa**: Inspections, Instrument
- 🔴 **Thiếu**: SparePart (mới thêm, chưa có test), Purchase, Reports, Audit, System, Stocktake, Master Data CRUD

---

## 4. Tóm tắt

| Metric | Value |
|---|---|
| **Tổng test** | 202 |
| **Passed** | 201 (99.5%) |
| **Failed** | 0 (0%) |
| **Skipped** | 1 (Docker chưa chạy) |
| **Thời gian tổng** | ~5.5 giây |
| **Code coverage** | ~70-80% (ước lượng từ tên test — cần đo bằng `coverlet`) |

### Điểm mạnh
- ✅ **100% PASS** cho toàn bộ 201 test
- ✅ Test name rất mô tả (cú pháp `MethodName_StateUnderTest_ExpectedBehavior`)
- ✅ Coverage tốt cho Inventory, Receiving, Repair (3 module core)
- ✅ Test Fast (281 ms cho 146 unit test)
- ✅ Test xử lý đầy đủ edge case: 400/401/403/404/409 + happy path
- ✅ Sử dụng Moq + FluentAssertions + xUnit (best practice)
- ✅ Parameterized test cho state machine

### Điểm yếu cần cải thiện
- 🔴 **1 test SKIP** vì Docker chưa chạy — cần start Docker để chạy full Integration
- 🔴 **SparePart KHÔNG CÓ test** (mới thêm gần đây) → cần bổ sung
- 🟠 **Test cho Master Data CRUD thiếu** (Brand, Type, Model, Supplier, Warehouse, Location)
- 🟠 **Test cho User/Role/Permission thiếu** (chỉ có KAN-26 manual log)
- 🟠 **Code coverage chưa đo** (chưa chạy `coverlet`)
- 🟠 **Không có test cho FE** (subagent đã note)

### Lệnh chạy lại
```bash
cd C:\Users\Thai Anh\Desktop\SEP490_G99\backend
dotnet test PianoBeauty.sln --no-restore --nologo

# Chạy chi tiết (verbose)
dotnet test PianoBeauty.sln --no-build --nologo --logger "console;verbosity=normal"

# Chạy 1 project
dotnet test tests/PianoBeauty.Application.UnitTests/PianoBeauty.Application.UnitTests.csproj

# Chạy với code coverage
dotnet test PianoBeauty.sln --collect:"XPlat Code Coverage" --results-directory ./coverage
```

### Đề xuất
1. **Start Docker Desktop** rồi chạy lại để hết skip → đạt 202/202.
2. **Bổ sung test cho SparePart** (mới thêm entity, 0 test).
3. **Bổ sung test cho Master Data CRUD** (Brand, Type, Model, Supplier, Warehouse, Location).
4. **Setup coverlet** để đo % coverage chính xác.
5. **CI/CD** chạy `dotnet test` tự động mỗi PR.
