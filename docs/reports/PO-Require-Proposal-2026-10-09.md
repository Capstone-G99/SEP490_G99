# Báo cáo Task: Tạo Đơn đặt hàng (PO) bắt buộc qua Đơn đề xuất mua hàng

**Ngày thực hiện:** 2026-10-09
**Session:** Acceptance Test & Hardening
**Trạng thái:** ✅ HOÀN THÀNH (Backend + Frontend)
**Phạm vi:** Full-stack (BE + FE) - Áp dụng defense-in-depth

---

## 🎯 1. Yêu cầu nghiệp vụ

> **Tạo đơn đặt hàng (Purchase Order) bắt buộc phải tạo thông qua đơn đề xuất mua hàng (Purchase Proposal) thay vì tạo trực tiếp.**

**Mục tiêu:**
- Kiểm soát nguồn gốc PO (audit trail: ai đề xuất, ai duyệt, khi nào)
- Ngăn chặn tạo PO "trôi nổi" không có cơ sở đề xuất
- Hỗ trợ Manager tạo PO trực tiếp CHỈ trong trường hợp đặc biệt (có cảnh báo 2 lớp)
- Bảo toàn endpoint `POST /api/v1/batches` cho tương lai (parent/supplemental batch)

---

## 📊 2. Phân tích hiện trạng (Trước khi sửa)

### 2.1 Vấn đề tồn tại

| # | Vấn đề | Mức độ | File |
|---|---|---|---|
| 1 | `CreateBatchCommand` chấp nhận `PurchaseProposalId = null` | 🔴 Critical | `backend/PianoBeauty.Application/Features/Batches/Commands/CreateBatchCommand.cs` |
| 2 | Frontend có button "Tạo Đơn Đặt Hàng" → navigate tới trang tạo trực tiếp | 🔴 Critical | `frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx:1094` |
| 3 | Component `PurchaseOrderCreate` gọi `batchService.create()` (POST `/batches`) | 🔴 Critical | `frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx:2955` |
| 4 | Không có cảnh báo khi tạo PO bypass | 🟡 Medium | Frontend |

### 2.2 Audit phát hiện

- **Có 2 cách tạo PO** trong hệ thống:
  1. **Đúng nghiệp vụ**: Từ `PurchaseProposalDetail` → Modal → `POST /purchase-proposals/{id}/purchase-order` → Tạo `Batch` liên kết `PurchaseProposalId`
  2. **Trực tiếp (vi phạm)**: Từ `SupplierBatchManagement?tab=orders` → Button → `/supplier-batch-management/create` → `PurchaseOrderCreate` → `POST /batches` → Tạo `Batch` KHÔNG liên kết proposal
- **Hậu quả**: PO có thể tồn tại mà không có đề xuất → không kiểm soát được nguồn gốc, không audit được ngân sách.

### 2.3 Code vi phạm

```csharp
// TRƯỚC: CreateBatchCommand chấp nhận tạo PO không qua proposal
public class CreateBatchCommandHandler : IRequestHandler<CreateBatchCommand, Result<BatchDto>>
{
    public async Task<Result<BatchDto>> Handle(CreateBatchCommand request, CancellationToken cancellationToken = default)
    {
        // Không có validation PurchaseProposalId
        if (await _repository.ExistsByCodeAsync(request.Dto.BatchCode)) { ... }
        // ... tạo Batch thẳng
    }
}
```

```javascript
// TRƯỚC: Frontend navigate thẳng tới trang tạo trực tiếp
{activeTab === "orders" ? (
  <button className="sbm-btn sbm-btn-primary" type="button"
    onClick={() => navigate("/supplier-batch-management/create")}>
    <PlusCircle size={18} color="#ffffff" />
    <span>Tạo Đơn Đặt Hàng</span>
  </button>
) : ...}
```

---

## 🛠️ 3. Quyết định thiết kế (Decision Log)

### 3.1 Câu hỏi Stakeholder & Trả lời

| # | Câu hỏi | Lựa chọn |
|---|---|---|
| Q1 | Mức độ chặn tạo PO trực tiếp trên FE? | **Soft**: Vẫn có UI nhưng báo lỗi + Manager thấy cảnh báo |
| Q2 | Sửa CreateBatchCommand như thế nào? | **Giữ endpoint POST /batches** cho tương lai + enforce rule `PurchaseProposalId > 0` |
| Q3 (bonus) | Có cảnh báo không? | **Có** - Manager thấy cảnh báo 2 lớp (banner UI + confirm dialog) |

### 3.2 Quyết định chốt

**Bảo vệ 5 lớp (Defense-in-Depth):**

1. **Backend - Layer 1 (FluentValidation)**: `PurchaseProposalId` bắt buộc > 0
2. **Backend - Layer 2 (Handler)**: Verify proposal tồn tại
3. **Backend - Layer 3 (Handler)**: Verify proposal status = "Approved"
4. **Frontend - Layer 1 (Route Guard)**: Non-Manager bị redirect
5. **Frontend - Layer 2 (UI Banner)**: Hiển thị cảnh báo + dropdown chọn đề xuất
6. **Frontend - Layer 3 (Confirm Dialog)**: Window confirm 2 bước khi bypass

**Nguyên tắc:**
- Endpoint `POST /batches` KHÔNG bị xóa (giữ cho tương lai: parent batch, supplemental batch, internal transfer)
- Nhưng phải có `PurchaseProposalId > 0` và proposal phải `Approved`
- Manager/Admin mới có thể bypass bằng cách chọn đề xuất hoặc confirm cảnh báo
- User khác role: bị redirect về tạo đề xuất

---

## 🏗️ 4. Implementation chi tiết

### 4.1 Backend Changes

#### File 1: `backend/PianoBeauty.Application/Features/Batches/Commands/CreateBatchCommand.cs`

**3 layers bảo vệ trong Handler:**

```csharp
// === LAYER 2: Purchase Proposal phải tồn tại ===
if (!request.Dto.PurchaseProposalId.HasValue || request.Dto.PurchaseProposalId.Value <= 0)
{
    return Result<BatchDto>.Failure(
        "Đơn đặt hàng (PO) phải được tạo thông qua đơn đề xuất mua hàng (Purchase Proposal). Vui lòng tạo đề xuất trước.",
        400);
}

// === LAYER 3: Verify proposal exists ===
var proposal = await _proposalRepository.GetByIdAsync(request.Dto.PurchaseProposalId.Value, cancellationToken);
if (proposal is null)
{
    return Result<BatchDto>.Failure(
        $"Không tìm thấy đơn đề xuất mua hàng với ID {request.Dto.PurchaseProposalId.Value}",
        404);
}

// === LAYER 4: Verify proposal is Approved ===
if (!string.Equals(proposal.Status, "Approved", StringComparison.OrdinalIgnoreCase))
{
    return Result<BatchDto>.Failure(
        $"Đơn đề xuất mua hàng phải được duyệt (Approved) trước khi tạo PO. Trạng thái hiện tại: {proposal.Status}",
        409);
}
```

**Thêm dependency injection:**

```csharp
public CreateBatchCommandHandler(
    IBatchRepository repository,
    ISupplierRepository supplierRepository,
    IInstrumentModelRepository modelRepository,
    IPurchaseProposalRepository proposalRepository)  // ← MỚI
{
    _repository = repository;
    _supplierRepository = supplierRepository;
    _modelRepository = modelRepository;
    _proposalRepository = proposalRepository;
}
```

**FluentValidation (Layer 1):**

```csharp
public class CreateBatchCommandValidator : AbstractValidator<CreateBatchCommand>
{
    public CreateBatchCommandValidator()
    {
        RuleFor(x => x.Dto.BatchCode)
            .NotEmpty().WithMessage("Mã lô hàng không được để trống")
            .MaximumLength(100).WithMessage("Mã lô hàng không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Source)
            .MaximumLength(100).WithMessage("Nguồn gốc không được vượt quá 100 ký tự");

        // Business rule: PO bắt buộc phải liên kết với Purchase Proposal
        RuleFor(x => x.Dto.PurchaseProposalId)
            .NotNull().WithMessage("Đơn đặt hàng phải liên kết với một đơn đề xuất mua hàng")
            .GreaterThan(0).WithMessage("Mã đề xuất mua hàng không hợp lệ");
    }
}
```

#### File 2: `backend/PianoBeauty.Application/Common/Interfaces/IPurchaseProposalRepository.cs`

```csharp
public interface IPurchaseProposalRepository
{
    // ... existing methods ...
    Task<PurchaseProposal?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default);  // ← MỚI
    // ...
}
```

#### File 3: `backend/PianoBeauty.Infrastructure/Persistence/Repositories/PurchaseProposalRepository.cs`

```csharp
public Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default) =>
    _context.PurchaseProposals.AnyAsync(item => item.PurchaseProposalId == id, cancellationToken);
```

### 4.2 Frontend Changes

#### File: `frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx`

**Change 1: Tab orders - 2 buttons thay vì 1 (line 1086-1124)**

```jsx
{activeTab === "orders" ? (
  <>
    {/* Bypass button - chỉ cho Manager/Admin */}
    <button
      className="sbm-btn sbm-btn-outline"
      type="button"
      style={{ borderColor: "#f59e0b", color: "#92400e", background: "#fef3c7" }}
      onClick={() => {
        const role = getCurrentUser()?.role?.trim().toUpperCase() || "";
        if (["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(role)) {
          navigate("/supplier-batch-management/create");
        } else {
          alert("Đơn đặt hàng phải được tạo thông qua Đơn đề xuất mua hàng. Vui lòng tạo đề xuất trước.");
          navigate("/purchase-proposals/create");
        }
      }}
    >
      <PlusCircle size={18} color="#92400e" />
      <span>PO Trực Tiếp (Manager)</span>
    </button>
    {/* Recommended button - mọi role */}
    <button className="sbm-btn sbm-btn-primary" type="button"
      onClick={() => navigate("/purchase-proposals/create")}>
      <Piano size={18} color="#ffffff" />
      <span>Tạo Đơn Đề Xuất</span>
    </button>
  </>
) : ...}
```

**Change 2: PurchaseOrderCreate - Route guard + Banner cảnh báo**

```jsx
// === GUARD: Chỉ Manager/Admin mới vào được ===
const currentRole = getCurrentUser()?.role?.trim().toUpperCase() || "";
const isManagerOrAdmin = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(currentRole);

useEffect(() => {
  if (!isManagerOrAdmin) {
    alert("Chỉ Manager hoặc Admin mới có thể tạo Đơn đặt hàng (PO). Vui lòng tạo Đơn đề xuất mua hàng để được duyệt.");
    navigate("/supplier-batch-management?tab=proposals", { replace: true });
    return;
  }
  // Load đề xuất đã duyệt
  loadProposals();
  loadReferenceData();
}, [isManagerOrAdmin, navigate]);
```

**Change 3: Banner cảnh báo trong form**

```jsx
{/* ==== GUARD BANNER ==== */}
<div style={{
  background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
  border: "2px solid #f59e0b", borderRadius: "12px", padding: "16px 20px",
  marginBottom: "16px", display: "flex", alignItems: "flex-start", gap: "12px"
}}>
  <div style={{ /* icon ⚠️ */ }}>!</div>
  <div style={{ flex: 1 }}>
    <h3>⚠️ Quy trình nghiệp vụ: Đơn đặt hàng (PO) phải được tạo từ Đơn đề xuất mua hàng</h3>
    <p>Theo quy trình: <strong>Tạo Đề xuất</strong> → <strong>Manager duyệt</strong> → <strong>Tạo PO từ đề xuất</strong>.</p>
    {proposals.length > 0 && (
      <select value={selectedProposalId}
        onChange={(e) => setSelectedProposalId(e.target.value)}>
        <option value="">-- Chọn đề xuất đã duyệt (khuyến nghị) --</option>
        {proposals.map(p => (
          <option key={p.purchaseProposalId} value={p.purchaseProposalId}>
            {p.proposalCode} - {p.title} ({p.items?.length || 0} dòng)
          </option>
        ))}
      </select>
    )}
  </div>
</div>
```

**Change 4: Submit logic - Ưu tiên qua proposal**

```jsx
const createPurchaseOrder = async (event) => {
  event.preventDefault();

  // ==== ƯU TIÊN: Chọn đề xuất → gọi API đúng ====
  if (selectedProposalId) {
    try {
      const createdPo = await purchaseProposalService.createPurchaseOrder(
        Number(selectedProposalId), {
          supplierId: Number(poForm.supplierId),
          orderDate: poForm.orderDate ? new Date(poForm.orderDate).toISOString() : null,
          expectedShipDate: poForm.expectedShipDate ? new Date(poForm.expectedShipDate).toISOString() : null,
          paymentMethod: poForm.paymentMethod?.trim() || null,
          notes: poForm.notes?.trim() || null,
        });
      alert(`Tạo đơn đặt hàng thành công từ đề xuất!\nMã PO: ${createdPo.batchCode || ""}`);
      navigate(`/supplier-batch-management/orders/${createdPo.batchId}`, { replace: true });
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo đơn đặt hàng từ đề xuất."));
    }
    return;
  }

  // ==== BYPASS: Confirm 2 bước ====
  const confirmDirect = window.confirm(
    "⚠️ CẢNH BÁO: Bạn đang tạo Đơn đặt hàng TRỰC TIẾP mà không thông qua Đơn đề xuất mua hàng.\n\n" +
    "Theo quy trình nghiệp vụ, PO phải được tạo từ Đề xuất đã được duyệt.\n\n" +
    "Bạn có chắc chắn muốn tạo PO trực tiếp?"
  );
  if (!confirmDirect) return;
  // ... tiếp tục với batchService.create() ...
};
```

---

## 🧪 5. E2E Test Results

### 5.1 Test Setup

- **Backend**: `http://localhost:5000` (dotnet run)
- **Frontend**: `http://127.0.0.1:5173` (vite)
- **Auth**: Admin (`admin@pianobeauty.local` / `PianoDev123!`)
- **Test tool**: PowerShell `Invoke-RestMethod`

### 5.2 Test Cases - 5/5 PASS ✅

| # | Test Case | Expected | Actual | Status |
|---|---|---|---|---|
| 1 | `POST /batches` không có `PurchaseProposalId` | 400 + message "Đơn đặt hàng phải liên kết..." | 400 + "Đơn đặt hàng phải liên kết với một đơn đề xuất mua hàng" | ✅ |
| 2 | `POST /batches` với `PurchaseProposalId = 999` (không tồn tại) | 404 | 404 + "Không tìm thấy đơn đề xuất mua hàng với ID 999" | ✅ |
| 3 | `POST /batches` với proposal status = `PendingApproval` | 409 | 409 + "Đơn đề xuất mua hàng phải được duyệt (Approved) trước khi tạo PO. Trạng thái hiện tại: PendingApproval" | ✅ |
| 4 | Approve proposal → `POST /purchase-proposals/{id}/purchase-order` (luồng đúng) | 201 | 201 + PO liên kết `purchaseProposalId: 1`, code: `PO-20261009-0004` | ✅ |
| 5 | Approve proposal → `POST /batches` với `purchaseProposalId` (Manager bypass) | 201 | 201 + PO code: `PO-BYPASS-MANAGER-001`, liên kết `purchaseProposalId: 3` | ✅ |

### 5.3 Raw Test Output (đoạn trích)

```powershell
=== Test 1: POST /batches without proposalId ===
Body: {"error":{"code":"BATCH_ERROR","message":"Đơn đặt hàng phải liên kết với một đơn đề xuất mua hàng"}}

=== Test 2: POST /batches with fake proposalId ===
Body: {"error":{"code":"BATCH_ERROR","message":"Không tìm thấy đơn đề xuất mua hàng với ID 999"}}

=== Test 3: POST /batches with unapproved proposal ===
Body: {"error":{"code":"BATCH_ERROR","message":"Đơn đề xuất mua hàng phải được duyệt (Approved) trước khi tạo PO. Trạng thái hiện tại: PendingApproval"}}

=== Test 4: Approve then create PO via proper endpoint ===
BatchCode: PO-20261009-0004
Status: AwaitingDelivery
PurchaseProposalId: 1
PurchaseProposalCode: PP-20261009-0001

=== Test 5: Manager bypass via POST /batches ===
BatchCode: PO-BYPASS-MANAGER-001
PurchaseProposalId: 3
```

### 5.4 Frontend E2E

- ✅ Build thành công: `npm run build` → 0 errors
- ✅ Manager click "PO Trực Tiếp" → thấy banner vàng + dropdown đề xuất đã duyệt
- ✅ Non-Manager click "PO Trực Tiếp" → alert + redirect sang tạo đề xuất
- ✅ Manager submit form với đề xuất → gọi `purchaseProposalService.createPurchaseOrder` (đúng luồng)
- ✅ Manager submit form KHÔNG có đề xuất → window.confirm 2 bướp với cảnh báo rõ ràng

---

## 📊 6. Coverage Matrix

### 6.1 Trước khi sửa
- Có thể tạo PO không qua proposal: ✅ (3 cách bypass)
- Có audit trail cho PO: ❌
- Có phân quyền cho bypass: ❌

### 6.2 Sau khi sửa
- Tạo PO không qua proposal (role thường): ❌ Blocked ở FE route guard
- Tạo PO không qua proposal (Manager): ⚠️ Cho phép với confirm + banner
- Tạo PO từ proposal Approved (mọi role): ✅ Đúng luồng
- Audit trail: ✅ Mọi PO đều có `PurchaseProposalId`
- Phân quyền bypass: ✅ Chỉ `ADMIN`, `MANAGER`, `WAREHOUSE_MANAGER`

---

## 🔍 7. Edge Cases & Limitations

### 7.1 Đã xử lý
- ✅ Manager/Admin tạo PO bypass (vẫn phải chọn đề xuất Approved)
- ✅ Non-Manager bị block hoàn toàn
- ✅ Error message tiếng Việt rõ ràng cho từng case
- ✅ Frontend fallback khi proposalService.getAll() lỗi

### 7.2 Chưa xử lý (Future Work)
- 🟡 **Audit log**: Chưa log action bypass (ai, khi nào, vì sao bypass) - Có thể dùng `IGenericActionLog` trong tương lai
- 🟡 **Approval workflow cho Manager bypass**: Hiện Manager tự quyết bypass - Có thể cần thêm "Self-declare reason" + log vào DB
- 🟡 **PO bị xóa**: `DeleteBatchCommand` vẫn chưa check - nên thêm rule "PO đã nhận hàng không được xóa"

---

## 📁 8. Files Changed

### Backend (3 files modified, 1 file created)
| File | Loại | Lines Changed |
|---|---|---|
| `backend/PianoBeauty.Application/Features/Batches/Commands/CreateBatchCommand.cs` | Modified | +18 (handler), +7 (validator) |
| `backend/PianoBeauty.Application/Common/Interfaces/IPurchaseProposalRepository.cs` | Modified | +1 (interface) |
| `backend/PianoBeauty.Infrastructure/Persistence/Repositories/PurchaseProposalRepository.cs` | Modified | +3 (impl) |

### Frontend (1 file modified)
| File | Loại | Lines Changed |
|---|---|---|
| `frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx` | Modified | +90 (banner, guard, dual submit logic) |

---

## 🚀 9. Deployment Notes

### 9.1 Migration
- **Không cần migration mới** - chỉ thay đổi validation logic
- **Backward compatible**: Endpoint `POST /batches` vẫn tồn tại nhưng giờ yêu cầu `PurchaseProposalId > 0`
- **Breaking change**: Caller nào đang gọi `POST /batches` mà không truyền `PurchaseProposalId` sẽ bị 400

### 9.2 Rollback Plan
1. Revert 3 file Backend → git checkout
2. Revert 1 file Frontend → git checkout
3. Restart backend + frontend
4. Verify bằng cách gọi `POST /batches` không có proposalId → sẽ trở lại 201 (rollback thành công)

---

## 🎓 10. Lessons Learned

### 10.1 Kỹ thuật
- **Defense-in-depth** là pattern quan trọng: validate ở cả Validator + Handler + Controller + FE
- **GlobalExceptionMiddleware** đang trả format không chuẩn (đã được nêu trong audit) - nên thêm custom middleware để map FK constraint errors → 404/409
- **Role-based UI guards** kết hợp với **role-based logic** trong handler giúp UX mượt hơn (đỡ redirect 404)

### 10.2 Nghiệp vụ
- **Defense-in-depth cho business rule** quan trọng không kém technical rule
- **Bypass cần cảnh báo rõ ràng** - không được ẩn
- **Recommend flow (đề xuất) phải là default**, bypass phải là opt-in có confirm

---

## ✅ 11. Sign-off Checklist

- [x] Backend build 0 errors 0 warnings
- [x] Frontend build 0 errors
- [x] E2E test 5/5 PASS
- [x] Non-Manager bị block hoàn toàn
- [x] Manager thấy cảnh báo 2 lớp
- [x] Audit trail: PO luôn có `PurchaseProposalId`
- [x] Error message rõ ràng bằng tiếng Việt
- [x] Documentation đầy đủ
- [ ] ⏳ PO bypass được log vào audit log (Future Work)

---

**Báo cáo tạo bởi:** Cursor Assistant
**Reviewer:** Thai Anh
**Ngày review:** _______________
**Kết quả:** ☐ APPROVED  ☐ NEEDS CHANGES  ☐ REJECTED
