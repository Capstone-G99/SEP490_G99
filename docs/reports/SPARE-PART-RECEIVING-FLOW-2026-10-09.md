# Báo cáo Luồng Nhập Linh Kiện (F-5 Spare Part Receiving Flow)
**Ngày cập nhật:** 2026-10-09
**Trạng thái:** ✅ Hoạt động ổn định (đã fix 5 bugs + 3 tính năng mới)

---

## CẬP NHẬT MỚI 2026-10-09 (lần 2)

### 1. Modal "Note cần mua" từ SparePartManagement
- Trên trang Quản lý Linh kiện, **KPI "Dưới ngưỡng"** có button `Note cần mua (N)`
- Click mở modal: hệ thống tự động thêm các LK dưới ngưỡng vào note
- Mỗi dòng có:
  - Checkbox để bật/tắt
  - Số lượng mua (mặc định = `threshold * 2 - currentStock`)
  - Nhập/sửa trực tiếp
  - Nút X để xóa khỏi note
- Bấm **"Tạo đơn đề xuất"** → gọi API `POST /api/v1/purchase-proposals` với `sparePartItems`
- Tự động reload danh sách sau khi tạo

### 2. Chọn vị trí (Location) thay vì chọn kho
- Vì chỉ có 1 kho, đổi dropdown chọn kho → dropdown chọn **vị trí trong kho**
- Endpoint mới: `GET /api/v1/warehouse-locations/options?warehouseId={id}`
- Trả về `WarehouseLocationOptionDto { locationId, locationCode, locationName, instrumentCount }`
- **Sort tăng dần theo InstrumentCount** → vị trí trống nhiều lên đầu
- Hiển thị tag count: `"B-01 — Main warehouse aisle B, shelf 01 (1 đàn)"`

### 3. Receiving UI
- Trong container modal: dòng đàn có dropdown chọn Location (kèm count)
- Dòng linh kiện: hiển thị "ℹ️ Linh kiện — không cần Serial/Năm/Xuất xứ/Vị trí"
- Linh kiện confirm: chỉ cộng `SparePart.StockQuantity`, không gắn Location

### Files thay đổi
**Backend:**
- `PianoBeauty.Application/Common/Interfaces/IWarehouseLocationRepository.cs` — thêm `GetByWarehouseIdWithCountAsync`
- `PianoBeauty.Application/Features/WarehouseLocations/DTOs/WarehouseLocationDto.cs` — thêm `WarehouseLocationOptionDto`
- `PianoBeauty.Application/Features/WarehouseLocations/Queries/GetWarehouseLocationOptionsQuery.cs` — **MỚI**
- `PianoBeauty.Infrastructure/Persistence/Repositories/WarehouseLocationRepository.cs` — thêm LINQ query
- `PianoBeauty.API/Controllers/WarehouseLocationsController.cs` — thêm `GET /options`

**Frontend:**
- `pianobeauty-web/src/api/masterDataService.js` — thêm `warehouseLocationService.getOptions(warehouseId)`
- `pianobeauty-web/src/pages/admin/SparePartManagement.jsx` — thêm Note modal + button
- `pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx` — dùng `getOptions`, hiển thị count

### Lưu ý
- **SparePart không có LocationId** (chỉ `StockQuantity` cộng vào entity) → Location chỉ đếm Instrument
- Nếu muốn gắn Location cho từng loại Linh kiện → cần thêm `LocationId` vào `SparePart` (chưa làm)
- Khi thêm Note: chỉ lấy LK có `minStockThreshold > 0` (tránh LK "chưa setup" hiện trong note)

---

## 1. Tổng quan Luồng

### 1.1. Sơ đồ tổng quan

```
┌─────────────────────────────────────────────────────────────────┐
│                    LUỒNG NHẬP LINH KIỆN                          │
└─────────────────────────────────────────────────────────────────┘

[1] Quản lý Linh kiện (CRUD)
    SparePartManagement.jsx
    ↓
    POST/PUT/DELETE /api/v1/spare-parts
    ↓
    [DB] SparePart (bảng chính: stock_quantity)

[2] Tạo Đề xuất mua hàng có Linh kiện
    PurchaseProposalManagement.jsx
    ↓
    POST /api/v1/purchase-proposals (items[] + sparePartItems[])
    ↓
    [DB] PurchaseProposal + PurchaseProposalSparePartItem

[3] Duyệt + Tạo Đơn nhập hàng (PO)
    PurchaseProposalDetail.jsx
    ↓
    POST /purchase-proposals/{id}/approve
    POST /purchase-proposals/{id}/purchase-order
    ↓
    [DB] Batch + BatchItem (IsSparePart=true cho LK)

[4] Nhận hàng (Receiving)
    SupplierBatchManagement.jsx → ReceivingRecordDetail.jsx
    ↓
    POST /api/v1/receiving/records (tạo phiếu nhập)
    POST /receiving/records/{id}/quantity-entries (ghi container)
    ↓
    [DB] ReceivingRecord + ReceivingQuantityEntry

[5] Hoàn tất nhập kho (Confirm)
    ┌──────────────────────────────────────────┐
    │ SparePart-only  → confirm-spare-parts    │ → cộng stock
    │ Instrument-only → confirm-quantity       │ → tạo Instrument
    │ Mixed           → smart button (cả 2)    │
    └──────────────────────────────────────────┘
    ↓
    [DB] SparePart.StockQuantity += quantity
```

### 1.2. Các loại PO

| Loại | Mô tả | Confirm |
|---|---|---|
| **SparePart-only** | PO chỉ có linh kiện | `confirm-spare-parts` |
| **Instrument-only** | PO chỉ có đàn | `confirm-quantity` |
| **Mixed** | PO có cả đàn + linh kiện | Smart button (gọi 1 hoặc cả 2) |

---

## 2. Backend Implementation

### 2.1. Domain Entities

#### `SparePart` — Bảng chính lưu linh kiện
**File:** `backend/PianoBeauty.Domain/Entities/SparePart.cs`

```csharp
public class SparePart
{
    public long SparePartId { get; set; }
    public string SparePartCode { get; set; } = null!;        // SKU
    public string PartName { get; set; } = null!;             // Tên LK
    public string? Description { get; set; }
    public string Unit { get; set; } = null!;                // Đơn vị (cái, bộ, m…)
    public string? Category { get; set; }                    // Strings, Hammers, ...
    public decimal UnitPrice { get; set; }                   // Giá bán
    public decimal? CostPrice { get; set; }                  // Giá vốn
    public int StockQuantity { get; set; }                   // Tồn kho (atomic update khi nhận)
    public int ReorderThreshold { get; set; }                 // Ngưỡng đặt lại
    public bool IsActive { get; set; } = true;
}
```

#### `BatchItem` — Item trong PO (đàn hoặc LK)
**File:** `backend/PianoBeauty.Domain/Entities/BatchItem.cs`

```csharp
public class BatchItem
{
    public long BatchItemId { get; set; }
    public long BatchId { get; set; }
    public long InstrumentTypeId { get; set; }    // Placeholder = 1 cho LK
    public long ModelId { get; set; }             // Placeholder = 1 cho LK
    public string? InstrumentName { get; set; }
    public string Condition { get; set; } = null!;
    public int Quantity { get; set; }
    public decimal ProposedPurchasePrice { get; set; }
    public long? SparePartId { get; set; }        // FK → SparePart (null = đàn)
    public bool IsSparePart { get; set; }         // ⭐ Cờ rõ ràng
    // Navigation
    public SparePart? SparePart { get; set; }
}
```

**Giải thích cờ IsSparePart:**
- Trước đây dùng "magic" `InstrumentTypeId=1, ModelId=1` để đánh dấu LK → không rõ ràng
- Đã thêm cờ `IsSparePart = true` cho LK, `false` cho đàn
- Placeholder FK vẫn giữ để thỏa constraint, nhưng `IsSparePart` là source of truth

#### `PurchaseProposalSparePartItem` — LK trong đề xuất
**File:** `backend/PianoBeauty.Domain/Entities/PurchaseProposalSparePartItem.cs`

```csharp
public class PurchaseProposalSparePartItem
{
    public long PurchaseProposalSparePartItemId { get; set; }
    public long PurchaseProposalId { get; set; }
    public long SparePartId { get; set; }             // FK → SparePart
    public string PartName { get; set; } = null!;     // Snapshot tên LK
    public string? SparePartCode { get; set; }        // Snapshot SKU
    public int RecommendedQuantity { get; set; }
    public decimal PurchasePrice { get; set; }
    public string? Notes { get; set; }
    public SparePart? SparePart { get; set; }
    public PurchaseProposal? PurchaseProposal { get; set; }
}
```

### 2.2. API Endpoints

#### Linh kiện (CRUD)
**Controller:** `backend/PianoBeauty.API/Controllers/SparePartsController.cs`

| Method | Endpoint | Permission | Mô tả |
|---|---|---|---|
| `GET` | `/api/v1/spare-parts` | `InventoryRead` | List + filter (`belowThreshold`, `category`, `search`) |
| `GET` | `/api/v1/spare-parts/{id}` | `InventoryRead` | Chi tiết |
| `POST` | `/api/v1/spare-parts` | `InventoryWrite` | Tạo mới (SKU unique) |
| `PUT` | `/api/v1/spare-parts/{id}` | `InventoryWrite` | Cập nhật |
| `DELETE` | `/api/v1/spare-parts/{id}` | `InventoryWrite` | Xóa (chỉ khi chưa dùng) |

#### Receiving (Nhận hàng)
**Controller:** `backend/PianoBeauty.API/Controllers/ReceivingController.cs`

| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/api/v1/receiving/records` | Tạo phiếu nhập (header) |
| `GET` | `/api/v1/receiving/records/{id}` | Chi tiết + `quantityComparisons` + `batchItems` |
| `POST` | `/receiving/records/{id}/quantity-entries` | Thêm đợt nhận (container) |
| `POST` | `/receiving/records/{id}/confirm-quantity` | Confirm đàn (tạo Instrument) |
| `POST` | `/receiving/records/{id}/confirm-spare-parts` | Confirm LK (cộng stock) |

### 2.3. Luồng tạo PO có Linh kiện

**File:** `backend/PianoBeauty.Application/Features/PurchaseProposals/Commands/CreatePurchaseOrderFromProposalCommand.cs`

Khi tạo PO từ Proposal, code chuyển `SparePartItems` của proposal thành `BatchItem` với placeholder FK:

```csharp
var sparePartItems = proposal.SparePartItems.Select(item => new BatchItem
{
    Condition = "New",                  // Linh kiện luôn mới
    InstrumentTypeId = 1,                // Placeholder
    ModelId = 1,                         // Placeholder
    InstrumentName = item.PartName,
    Quantity = item.RecommendedQuantity,
    ProposedPurchasePrice = item.PurchasePrice,
    IsSparePart = true,                  // ⭐ Cờ rõ ràng
    SparePartId = item.SparePartId       // FK thật
}).ToList();
```

### 2.4. Luồng Confirm Linh kiện

**File:** `backend/PianoBeauty.Application/Features/Receiving/Commands/ConfirmSparePartReceivingCommand.cs`

**Logic chính:**

1. Load `ReceivingRecord` + `QuantityEntries` + `BatchItems`
2. Lọc các `BatchItem` có `IsSparePart = true`
3. Tính tổng số lượng thực nhận từ `QuantityEntries` (groupBy batchItemId)
4. Validate: tổng thực nhận phải bằng PO (`RecommendedQuantity`)
5. **Atomic update** `SparePart.StockQuantity += quantity` (qua `IUnitOfWork`)
6. Cập nhật `ReceivingRecord.Status = "Completed"`
7. Trả về danh sách `{ sparePartId, partName, previousQuantity, newQuantity, addedQuantity }`

**Code highlight:**
```csharp
foreach (var item in sparePartItems)
{
    var receivedQty = ...; // Tổng quantity entries
    if (receivedQty != item.Quantity)
        return Result.Failure($"Linh kiện chưa nhận đủ: {item.InstrumentName}");

    var sparePart = await _uow.SpareParts.GetByIdAsync(item.SparePartId);
    var previousQty = sparePart.StockQuantity;
    sparePart.StockQuantity += receivedQty;  // ⭐ Atomic
    _uow.SpareParts.Update(sparePart);
}

await _uow.SaveChangesAsync();  // Single transaction
```

### 2.5. DTO quan trọng

**File:** `backend/PianoBeauty.Application/Features/Receiving/DTOs/ReceivingDtos.cs`

#### `ReceivingQuantityComparisonDto` (đã thêm `IsSparePart`/`SparePartId`)

```csharp
public class ReceivingQuantityComparisonDto
{
    public long? BatchItemId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentName { get; set; }
    public int OrderedQuantity { get; set; }
    public int ActualQuantity { get; set; }
    public int Difference { get; set; }
    public string Status { get; set; } = null!;
    // ⭐ MỚI THÊM (Bug fix)
    public bool IsSparePart { get; set; }
    public long? SparePartId { get; set; }
}
```

**Mapping trong handler** (`GetReceivingRecordByIdQuery.cs`):
```csharp
return new ReceivingQuantityComparisonDto
{
    ...
    IsSparePart = orderedItem.IsSparePart,    // ⭐
    SparePartId = orderedItem.SparePartId     // ⭐
};
```

#### `AddReceivingQuantityEntryDto` (Container)

```csharp
public class AddReceivingQuantityEntryDto
{
    public long? BatchItemId { get; set; }           // null = sản phẩm ngoài PO
    public long? InstrumentTypeId { get; set; }
    public long? ModelId { get; set; }
    public string? InstrumentName { get; set; }
    public string ContainerName { get; set; } = null!;  // ⭐ Bắt buộc
    public int Quantity { get; set; }
    public List<ReceivingItemDetailDto> Items { get; set; } = new();  // Serial/year/origin
    public string? Notes { get; set; }
}
```

**Lưu ý:** `locationId` gắn ở từng `ReceivingItemDetailDto` (cho đàn), LK bỏ qua.

---

## 3. Frontend Implementation

### 3.1. Service layer
**File:** `frontend/pianobeauty-web/src/api/supplyService.js`

```javascript
export const receivingService = {
  async create(payload) { ... },                                     // Tạo phiếu nhập
  async getById(id) { ... },                                        // Chi tiết
  async addQuantityEntry(id, payload) { ... },                      // Ghi container
  async updateQuantityEntry(id, entryId, payload) { ... },
  async deleteQuantityEntry(id, entryId) { ... },
  async confirmQuantity(id) { ... },                                // Confirm đàn
  async confirmSpareParts(id) { ... },                              // Confirm LK
  // ...
};
```

### 3.2. UI: Quản lý Linh kiện
**File:** `frontend/pianobeauty-web/src/pages/admin/SparePartManagement.jsx`

- CRUD SparePart (table + form)
- Filter `belowThreshold=true` để cảnh báo tồn kho thấp
- Hiển thị 1 dòng giải thích: *"Tồn kho được cộng khi hoàn tất nhập hàng (phiếu nhập)."*

### 3.3. UI: Nhận hàng — SparePart only
**File:** `frontend/pianobeauty-web/src/components/admin/SparePartReceivingView.jsx`

Component này hiển thị khi `isSparePartOnly = true`:

```
┌────────────────────────────────────────────┐
│ 📦 Nhập kho linh kiện                      │
│ Phiếu RCV-xxx • PO PO-xxx                 │
│                            TIẾN ĐỘ: 30/50  │
├────────────────────────────────────────────┤
│ 🚛 Container / Kiện hàng: [Thùng 1_____]  │
├────────────────────────────────────────────┤
│ Tên LK        | SL PO | Thực nhận | Thiếu  │
│ String for Y  |   50  |     5    |  45    │
│              [5] [Ghi]                      │
├────────────────────────────────────────────┤
│ ✅ Hoàn tất nhập kho & cộng tồn            │
└────────────────────────────────────────────┘
```

**Đặc điểm:**
- **Không yêu cầu Serial** (chỉ cần quantity)
- Container name dùng chung cho nhiều linh kiện
- Nút "Hoàn tất" gọi `receivingService.confirmSpareParts(id)`

### 3.4. UI: Nhận hàng — Instrument / Mixed
**File:** `frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx`

Đây là file phức tạp nhất, xử lý 3 case:
1. SparePart-only (render `SparePartReceivingView`)
2. Instrument-only (form mặc định có Serial)
3. Mixed (gộp cả 2 loại trong cùng container)

#### Helper `isSparePartItemFn` (defensive)

```javascript
const isSparePartItemFn = useMemo(() => {
  const map = new Map();
  (detail?.batchItems || []).forEach((bi) => {
    if (bi.batchItemId) {
      map.set(bi.batchItemId, bi.isSparePart === true || bi.sparePartId != null);
    }
  });
  return (item) => {
    if (!item) return false;
    return item.isSparePart === true || item.sparePartId != null
      || (item.batchItemId && map.get(item.batchItemId) === true);
  };
}, [detail]);
```

**Lý do:** Data cũ (trước fix DTO) có thể thiếu `isSparePart` trong `quantityComparisons` → fallback dùng `batchItems` (source of truth).

#### Smart Confirm Button

```javascript
const canConfirm = isSparePartOnly
  ? allMatched
  : (hasSpareParts ? allSparePartsMatched : true)
    && (hasInstruments ? allInstrumentsMatched : true);

const confirmQuantity = async () => {
  const promises = [];
  const labels = [];

  if (hasSpareParts && allSparePartsMatched) {
    promises.push(receivingService.confirmSpareParts(receivingRecordId));
    labels.push("linh kiện");
  }
  if (hasInstruments && allInstrumentsMatched) {
    promises.push(receivingService.confirmQuantity(receivingRecordId));
    labels.push("đàn");
  }

  const results = await Promise.allSettled(promises);
  // ...
};
```

**Button label động:**
- SparePart-only: "Hoàn tất nhập kho linh kiện"
- Mixed: "Hoàn tất nhập kho (đàn + linh kiện)"
- Instrument-only: "Xác nhận đủ số lượng thực tế"

#### Container Modal — Render phân biệt đàn/LK

```jsx
{item.isSparePart ? (
  <div style={{ gridColumn: "2 / 6", ... }}>
    ℹ️ Linh kiện — không cần Serial/Năm/Xuất xứ/Vị trí
  </div>
) : (
  <>
    <input placeholder="Serial" ... />
    <input placeholder="Năm" ... />
    <input placeholder="Xuất xứ" ... />
    <select required value={item.locationId || ""} ... >
      {warehouseLocations.map(...)}
    </select>
  </>
)}
```

### 3.5. ErrorBoundary
**File:** `frontend/pianobeauty-web/src/components/ErrorBoundary.jsx`

- Bắt lỗi runtime ở subtree thay vì để React unmount (gây trắng màn)
- Hiển thị UI lỗi với stack trace chi tiết
- 2 nút: "Thử lại" / "Tải lại trang"
- Wrap cả `<App />` ở `main.jsx` + route `/supplier-batch-management/receiving/:id` ở `App.jsx`

---

## 4. Bugs đã fix (5 bugs)

| # | Mô tả | File | Giải pháp |
|---|---|---|---|
| **1** | Modal "Tạo container" bị vô hiệu (`{false && showCreateContainer && …}`) | `ReceivingRecordDetail.jsx:780` | Bỏ `false &&` |
| **2** | `saveContainer` yêu cầu `locationId` cho cả LK | `ReceivingRecordDetail.jsx:548` | Skip cho LK |
| **3** | Backend DTO `ReceivingQuantityComparisonDto` thiếu `IsSparePart`/`SparePartId` | `ReceivingDtos.cs:105` | Thêm 2 field + mapping |
| **4** | Mixed PO không confirm được (đủ đàn → fail vì thiếu LK) | `ReceivingRecordDetail.jsx:660` | Smart confirm (Promise.allSettled) |
| **5** | Trắng màn khi có lỗi runtime (React unmount) | `ErrorBoundary.jsx` (mới) | Thêm ErrorBoundary + defensive helper |

---

## 5. Cách Test thủ công

### 5.1. Test SparePart-only flow

```bash
# 1. Tạo SparePart
POST /api/v1/spare-parts
{ "sparePartCode": "STR-001", "partName": "String", "unit": "cái",
  "category": "Strings", "unitPrice": 100, "stockQuantity": 0,
  "reorderThreshold": 10 }

# 2. Tạo Proposal có LK
POST /api/v1/purchase-proposals
{ "title": "Test LK", "warehouseId": 1,
  "items": [],
  "sparePartItems": [{ "sparePartId": 1, "recommendedQuantity": 10 }] }

# 3. Approve + Tạo PO
POST /purchase-proposals/{id}/approve
POST /purchase-proposals/{id}/purchase-order
{ "supplierId": 1, ... }

# 4. Tạo Receiving
POST /receiving/records
{ "batchId": {id}, "warehouseId": 1, ... }

# 5. Ghi container
POST /receiving/records/{rid}/quantity-entries
{ "batchItemId": {id}, "containerName": "CONT-1", "quantity": 10, "items": [] }

# 6. Confirm
POST /receiving/records/{rid}/confirm-spare-parts
→ Stock tăng 10 ✅
```

### 5.2. Test Mixed flow

```bash
# 1. Proposal có cả đàn + LK
POST /api/v1/purchase-proposals
{ "title": "Mixed", "warehouseId": 1,
  "items": [{ "instrumentTypeId": 1, "modelId": 1, "condition": "New",
              "recommendedQuantity": 3 }],
  "sparePartItems": [{ "sparePartId": 1, "recommendedQuantity": 10 }] }

# 2. Tạo PO → 2 BatchItem (1 đàn IsSparePart=false, 1 LK IsSparePart=true)

# 3. Nhận hàng:
# - 3 đàn (mỗi cái có Serial + Location)
# - 10 LK (cùng container, không cần Serial)

# 4. Smart confirm: bấm 1 lần → gọi cả 2 endpoint
# → Stock LK tăng + Instrument được tạo
```

### 5.3. Script E2E

File: `test-spare-part-flow.ps1` (ở root project)
- Test 8 case CRUD SparePart
- Hiện hướng dẫn test F-2/F-3/F-5 qua UI

---

## 6. Lưu ý quan trọng

### 6.1. Phân biệt Đàn / Linh kiện

- **Source of truth:** `BatchItem.IsSparePart` (true = LK)
- **Placeholder FK:** `InstrumentTypeId=1, ModelId=1` (giữ để thỏa DB constraint)
- **Frontend fallback:** Dùng `batchItems` map nếu `quantityComparisons` thiếu field

### 6.2. Confirm Logic

- **confirm-quantity** yêu cầu TẤT CẢ items đủ → cho Instrument-only
- **confirm-spare-parts** chỉ check LK → cho SparePart-only
- **Smart button** (mixed) gọi 1 hoặc cả 2 endpoint tùy items nào đủ

### 6.3. Tương thích ngược

- Data cũ (trước fix DTO) có thể thiếu `isSparePart`/`sparePartId` trong `quantityComparisons`
- Frontend có helper `isSparePartItemFn` dùng `batchItems` làm fallback
- Sau khi user load lại trang (refetch API), logic sẽ đúng 100%

### 6.4. Permission Codes

- `InventoryRead` — xem SparePart, Receiving
- `InventoryWrite` — tạo/sửa/xóa SparePart, ghi container
- `PurchaseProposalWrite` — tạo đề xuất
- `PurchaseOrderWrite` — duyệt proposal, tạo PO

---

## 7. Tham chiếu Code

### Backend
- `PianoBeauty.Domain/Entities/SparePart.cs` — Entity
- `PianoBeauty.Domain/Entities/BatchItem.cs` — PO item (đàn + LK)
- `PianoBeauty.Domain/Entities/PurchaseProposalSparePartItem.cs` — LK trong proposal
- `PianoBeauty.Application/Features/SpareParts/Commands/*` — CRUD handlers
- `PianoBeauty.Application/Features/PurchaseProposals/Commands/CreatePurchaseOrderFromProposalCommand.cs` — Tạo PO
- `PianoBeauty.Application/Features/Receiving/Commands/ConfirmSparePartReceivingCommand.cs` — Confirm LK
- `PianoBeauty.Application/Features/Receiving/Queries/GetReceivingRecordByIdQuery.cs` — Get DTO
- `PianoBeauty.Application/Features/Receiving/DTOs/ReceivingDtos.cs` — DTO
- `PianoBeauty.API/Controllers/SparePartsController.cs` — Controller
- `PianoBeauty.API/Controllers/ReceivingController.cs` — Controller
- `PianoBeauty.Infrastructure/Persistence/Repositories/SparePartRepository.cs` — Repo

### Frontend
- `frontend/pianobeauty-web/src/api/supplyService.js` — Service
- `frontend/pianobeauty-web/src/pages/admin/SparePartManagement.jsx` — Quản lý LK
- `frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx` — Phiếu nhập (instrument + mixed)
- `frontend/pianobeauty-web/src/components/admin/SparePartReceivingView.jsx` — Phiếu nhập (LK only)
- `frontend/pianobeauty-web/src/components/ErrorBoundary.jsx` — Error catcher
