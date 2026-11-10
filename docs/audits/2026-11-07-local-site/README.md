# Rà soát dữ liệu theo website local và 5 role

Kiểm tra ngày 07–08/11/2026, giờ Việt Nam. Site: `http://localhost:5173`, API: `http://localhost:5000`, database: `pianobeautydb`.

## Kết luận chính

- Đã đăng nhập giao diện bằng đủ 5 tài khoản: ADMIN, WAREHOUSE_STAFF, SALE_STAFF, BUSINESS_OWNER và REPAIR_TECHNICIAN. Tài khoản `manager` thực tế mang role BUSINESS_OWNER.
- Không nên xóa đồng loạt 22 bảng được hỏi. Có bảng phục vụ luồng hiện hành, có bảng còn route trực tiếp dù không có menu, có bảng chỉ còn API cũ.
- Nhóm đáng xem xét loại bỏ khỏi website hiện tại: `stocktakesessions`, `stocktakelines`, `stockadjustments`, `inspectionitems`; ngoài danh sách còn `sparepartnotes`, `sparepartnoteitems`. Chưa xóa các bảng này vì API và phụ thuộc vẫn còn.
- `purchaseproposals`, hai bảng chi tiết đề xuất, `batches`, `batchitems` thuộc luồng đề xuất/PO cũ. Menu hiện chuyển sang Sales Contract → Commercial Invoice → Phiếu nhập, nhưng route tạo đề xuất và PO vẫn mở được trên website. Đây là chức năng chưa gỡ hoàn toàn, không chỉ là file dư trong repo.
- `moneysources`, `cashentries`, `payrollentries` vẫn có giao diện hoạt động ở `/accounting`, dù menu của Admin/Owner không hiện mục này. `salarysettings` còn dùng ngay trong màn hình quản lý người dùng của Admin.
- Phát hiện 8 cột `users.ResetPassword...` không còn được model và luồng cấp lại mật khẩu hiện tại sử dụng. Đây là nhóm cột dư có bằng chứng mạnh nhất.

## Phạm vi và giới hạn kiểm thử

Đã mở menu, màn hình danh sách, một số form tạo/sửa và route còn sót; kiểm tra chỉ đọc 22 endpoint với mỗi role, tổng 110 lượt GET có xác thực. Chi tiết mã HTTP ở [role-api-checks.json](./role-api-checks.json). Đã đối chiếu 58 bảng, 623 cột với schema EF và khóa ngoại thực tế; không lấy việc bảng trống làm bằng chứng bảng thừa.

Database đang trống dữ liệu nghiệp vụ sau yêu cầu reset, còn 5 User và phân quyền. Vì vậy chưa thực hiện đầy đủ hành trình tạo hợp đồng → nhận container → xếp kho → xuất bán → hoàn hàng trên site có dữ liệu. Các form được mở rồi hủy; không tạo chứng từ tài chính hoặc giao dịch bán hàng để thử. Những phần phụ thuộc sản phẩm/phiếu có sẵn được xác nhận bằng API và đoạn xử lý nối trực tiếp với route hiện hành, không được trình bày là đã chạy hết trên giao diện.

## 5 role đã thử trên giao diện

| Role đăng nhập | Màn hình/form đã kiểm tra | Kết quả quan sát |
|---|---|---|
| ADMIN | Danh sách người dùng; form sửa Staff; route `/accounting`, tab Báo cáo, Thu/chi, Lương | Có 5 tài khoản; có trường mức lương. Kế toán mở trực tiếp được, dù menu chỉ có quản lý người dùng. |
| WAREHOUSE_STAFF | Nhiệm vụ kiểm kê; nhiệm vụ xuất hàng; cất hàng hoàn; nhiệm vụ điều chuyển | Kiểm kê/xuất/hoàn đang trống. Điều chuyển vẫn hiện 3 nhiệm vụ từ file JSON ngoài MySQL. |
| SALE_STAFF | Đơn xuất hàng; form tạo đơn; tab quản lý đơn đang xuất | Có chọn đàn/phụ kiện và thông tin khách/giao hàng. Không có hàng nên nút gửi đơn bị vô hiệu hóa. |
| REPAIR_TECHNICIAN | Nhiệm vụ kiểm định/sửa chữa tại xưởng; tab sửa chữa tận nơi | Danh sách trống; đây là luồng `repairorders`/`repairdetails`/`repairparts`, không phải form ghi vào `inspectionitems`. |
| BUSINESS_OWNER | Dashboard; Sales Contract; Commercial Invoice; Phiếu nhập; Quản lý đàn; Danh mục; Báo cáo; phân công kiểm kê/form giao việc; route đề xuất/PO cũ; `/accounting` | Menu nghiệp vụ chính hoạt động. Phân công kiểm kê đã đọc bảng MySQL mới và hiện 0 nhiệm vụ. Route đề xuất, PO và kế toán còn truy cập trực tiếp được. |

Các kết quả GET: Admin 22/22 HTTP 200; Owner 22/22 HTTP 200; Staff 16 HTTP 200 và 6 HTTP 403; Sale 12 HTTP 200 và 10 HTTP 403; Technician 15 HTTP 200 và 7 HTTP 403. Đây là kết quả đọc dữ liệu, không suy ra quyền tạo/sửa/xóa. Một số API đọc mở rộng hơn menu; cần quyết định chính sách quyền trước khi coi đó là lỗi.

## Đối chiếu đúng 22 bảng được hỏi

Quy ước: **Hiện hành** = nối với màn hình/luồng đang dùng; **Route ẩn** = giao diện còn chạy qua URL; **API cũ** = có endpoint nhưng chưa tìm thấy màn hình hiện hành gọi tới; **Lịch sử** = vẫn có nơi đọc dữ liệu cũ.

| # | Table | Lưu gì / chức năng website | Bằng chứng và phân loại | Kết luận |
|---|---|---|---|---|
| 1 | `purchaseproposals` | Đầu đơn đề xuất mua: tiêu đề, người đề xuất, trạng thái, duyệt/từ chối | Mở được `/purchase-proposals/create`; API `/api/v1/purchase-proposals`; nút quay lại trỏ `?tab=proposals` trong khi màn hình chính đã dùng Contracts/Invoices. **Route ẩn**. | Ứng viên bỏ nếu bỏ hẳn luồng đề xuất; phải gỡ route/API trước. |
| 2 | `purchaseproposalitems` | Các dòng đàn/nhạc cụ đề xuất: model, số lượng, tình trạng, giá dự kiến | Form tạo đề xuất vẫn có “Thêm đàn”. Cùng API đề xuất. **Route ẩn**. | Đi cùng `purchaseproposals`; không xóa riêng. |
| 3 | `purchaseproposalsparepartitems` | Dòng linh kiện đề xuất: linh kiện, số thùng, SL/thùng, giá | Đã bấm “Thêm linh kiện” trong form đề xuất và thấy đầy đủ trường đóng gói. **Route ẩn**. | Đi cùng đề xuất; khác `repairparts`, không phải linh kiện đã dùng sửa chữa. |
| 4 | `batches` | Đầu PO/đơn đặt hàng, NCC, ngày giao, trạng thái, đề xuất nguồn, PO bổ sung | `/supplier-batch-management/create` vẫn mở “Tạo đơn đặt hàng”. API `/batches`; phiếu nhận PO còn tham chiếu BatchId. Luồng tạo phiếu từ Commercial Invoice gửi BatchId rỗng. **Route ẩn + phụ thuộc PO**. | Không dùng làm Sales Contract. Chỉ bỏ sau khi loại bỏ PO và xử lý tham chiếu cũ. |
| 5 | `batchitems` | Chi tiết đàn/linh kiện trên PO, giá và số lượng đặt | Form PO có dòng nhạc cụ/linh kiện. `ReceivingRecordDetail` so sánh thực nhận với `batchItems`; báo cáo sai lệch PO dùng các dòng này. **Route ẩn + phụ thuộc PO**. | Đi cùng `batches`; vẫn là nguồn đối chiếu cho phiếu PO. |
| 6 | `receivinginstruments` | Từng cây đàn thực nhận trước khi trở thành tồn kho: serial, tình trạng, vị trí đích, giá, liên kết đàn đã nhập | `handleConfirmCreateInvoiceReceiving` gửi `items` từng serial qua `addQuantityEntry`; backend tạo ReceivingInstrument. Xếp kho/materialisation dùng các dòng này. **Hiện hành**. | Giữ. Không trùng `instruments`: hai giai đoạn khác nhau. |
| 7 | `receivingquantityentries` | Các đợt/container nhận hàng theo nhóm sản phẩm, số lượng, đơn giá, thời điểm nhận | Chi tiết Phiếu nhập nhóm `detail.quantityEntries` theo container; API `/receiving/records/{id}/quantity-entries`. **Hiện hành**. | Giữ; không thay bằng việc đếm serial vì còn hàng nhóm/linh kiện. |
| 8 | `receivinginspections` | Kết quả xác nhận/kiểm tra của phiếu nhập, người kiểm tra và ghi chú | `/confirm-quantity` gọi `InspectReceivingRecordCommand`, lệnh này lưu ReceivingInspection và chuyển workflow. **Hiện hành, backend**. | Giữ dù không có menu riêng. |
| 9 | `discrepancyreports` | Sai lệch số lượng/quy cách khi nhận PO; quyết định nhận thực tế hoặc yêu cầu bổ sung | `ReceivingRecordDetail` có báo cáo sai lệch và quyết định Owner; `/receiving/discrepancies`. Khác đối chiếu Sales Contract–Invoice và khấu trừ trên Invoice. **Luồng PO có điều kiện**. | Giữ khi còn nhận PO; cần đánh giá lại nếu bỏ toàn bộ PO. |
| 10 | `instrumentsellingpricegroups` | Giá bán theo model + tình trạng | `InstrumentRepository` áp dụng bảng giá khi đọc đàn; Sale chọn đàn qua API nhóm; cảnh báo chi phí sửa so với giá bán cũng đọc. Form cấu hình giá trong `InventoryGroups`/`SellingPriceEditor` chưa được gắn vào màn hình hiện hành. **Đọc hiện hành, đường nhập giá thiếu trên UI chính**. | Giữ bảng; cân nhắc nối lại UI cấu hình hoặc quyết định bỏ tính năng giá, không kết luận bảng dư. |
| 11 | `moneysources` | Nguồn tiền mặt/ngân hàng | Admin và Owner mở `/accounting` → Thu/chi; có chọn nguồn, form thêm nguồn; API `/accounting/sources`. **Route ẩn đang hoạt động**. | Giữ nếu giữ Kế toán. |
| 12 | `cashentries` | Chứng từ thu/chi, nguồn tiền, loại nghiệp vụ, liên kết đơn xuất hoặc lương | `/accounting` → Thu/chi; API `/accounting/entries`. Backend kiểm tra thanh toán/hoàn tiền và chống ghi trùng RequestKey. **Route ẩn**. | Giữ nếu giữ Kế toán; không trùng doanh thu của đơn xuất. |
| 13 | `salarysettings` | Mức lương nhân viên theo ngày hiệu lực | Admin → Sửa người dùng → “Mức lương (VNĐ / tháng)”; load `/accounting/employees`, save `/accounting/salaries`. **Hiện hành**. | Giữ; xóa sẽ mất cấu hình lương đang có trên UI. |
| 14 | `payrollentries` | Bảng lương từng người theo tháng, số tiền và đã trả | `/accounting` → Lương có tạo lương theo cấu hình; Thu/chi có chi lương. **Route ẩn**. | Giữ nếu giữ tính lương. Khác cấu hình lương `salarysettings`. |
| 15 | `instrumentpriceversions` | Phiên bản giá nhập/giá cơ sở theo model, tình trạng và đàn dư; liên kết trên từng đàn | `InventoryValuation.AssignVersionAsync`, hoàn hàng, sửa chữa và xử lý tồn dùng. **Hiện hành, backend**. | Giữ phần phiên bản giá nhập; riêng cột SellingPrice có dấu hiệu cũ, xem bên dưới. |
| 16 | `inspections` | Lịch sử kiểm tra kỹ thuật từng đàn của luồng cũ | Không thấy form hiện hành gọi `/inspections`, nhưng `InventoryAuditItemHistory` vẫn truy vấn bảng này để hiện “Kiểm tra kỹ thuật” trong lịch sử sản phẩm kiểm kê. **Lịch sử + API cũ**. | Chưa xóa nếu cần lịch sử; không phải bảng nhiệm vụ kiểm kê mới. |
| 17 | `inspectionitems` | Tiêu chí/kết quả chi tiết của một `inspections` | Có `/inspection-items`, repository và command; không tìm thấy lời gọi từ màn hình đang mount. Lịch sử kiểm kê hiện đọc header inspections, không đọc từng criterion ở đây. **API cũ**. | Ứng viên loại bỏ sau khi chốt không hỗ trợ form kiểm định cũ. |
| 18 | `stocktakesessions` | Đầu phiên kiểm kê của luồng `business-inventory/stocktakes` cũ | GET endpoint còn trả 200 cho Owner/Admin/Staff; màn hình phân công/nhân viên thực tế gọi `inventory-audit-tasks`, không gọi endpoint này. **API cũ**. | Ứng viên bỏ; không phải bảng mới của màn hình Phân công kiểm kê. |
| 19 | `stocktakelines` | Dòng đếm trong phiên cũ, snapshot tình trạng/vị trí/số lượng chống xung đột | Đi cùng `stocktakesessions`, backend submit/review cũ. Không thấy lời gọi frontend hiện hành. **API cũ**. | Đi cùng bảng phiên cũ; không xóa riêng khi API vẫn hoạt động. |
| 20 | `stockadjustments` | Phiếu điều chỉnh hỏng/mất từng đàn, chờ duyệt | API `/inventory/adjustments` tồn tại. Không thấy frontend hiện hành gọi; kiểm kê hiện tại áp dụng qua InventoryAuditStockUpdater, còn giao dịch tồn ghi InventoryTransactions. **API cũ**. | Ứng viên bỏ nếu không giữ luồng điều chỉnh độc lập; không nhầm với `stockAdjustments` là mảng tính trong DTO lịch sử linh kiện. |
| 21 | `orderhandovers` | Đơn Sale gửi Owner/kho: khách hàng, giao hàng, kênh bán, người bán, liên kết đơn xuất | Sale → Đơn xuất hàng → Tạo đơn; Owner xem cùng luồng handover. API `/order-handovers`. **Hiện hành**. | Giữ; đây là yêu cầu/đơn từ Sale, khác phiếu thực thi xuất kho. |
| 22 | `orderhandoveritems` | Đàn/phụ kiện chọn trong đơn Sale, SL, giá và ghi chú dòng | Form Sale có tab Đàn piano/Phụ kiện; tạo/sửa đơn gửi từng item; dẫn sang soạn/xuất thực tế. **Hiện hành**. | Giữ; không trùng `outboundorderitems`. |

## Các cột có dấu hiệu dư

### Bằng chứng mạnh: cột vật lý không còn trong model

Trong `users` có 8 cột sau, nhưng không xuất hiện trong model User/mapping hiện hành; tìm luồng thực thi không thấy đọc/ghi. Yêu cầu cấp lại mật khẩu hiện dùng `passwordresetrequests` qua `PasswordResetCommands`.

| Cột vật lý cũ trong users | Dữ liệu hiện được lưu ở đâu |
|---|---|
| `ResetPasswordRequested` | `passwordresetrequests.Status` |
| `ResetPasswordRequestedAt` | `passwordresetrequests.RequestedAt` |
| `ResetPasswordApprovedAt` | `passwordresetrequests.ProcessedAt` + Status |
| `ResetPasswordApprovedByUserId` | `passwordresetrequests.ProcessedByUserId` |
| `ResetPasswordRejectedAt` | `passwordresetrequests.ProcessedAt` + Status |
| `ResetPasswordTokenHash` | `passwordresetrequests.TokenHash` |
| `ResetPasswordTokenExpiresAt` | `passwordresetrequests.TokenExpiresAt` |
| `ResetPasswordTokenUsedAt` | `passwordresetrequests.TokenUsedAt` |

Đề xuất: tạo migration bỏ 8 cột này sau khi kiểm tra dữ liệu cũ và sao lưu; không xóa bảng `passwordresetrequests`. Chưa thực hiện DROP trong đợt rà soát này.

### Dấu hiệu cần chốt nghiệp vụ trước

| Bảng/cột | Phát hiện | Đề xuất |
|---|---|---|
| `instrumentpriceversions.SellingPrice` | Giá bán hiện lấy từ `instrumentsellingpricegroups`; luồng AssignVersion ghi PurchasePrice, không ghi SellingPrice; endpoint sửa giá theo version cũng chuyển tiếp sang bảng giá theo model+tình trạng. | Ứng viên bỏ cột hoặc migrate dữ liệu cũ về bảng giá chuẩn. Không bỏ cả bảng version. |
| `stockadjustments.Quantity` | Điều chỉnh mỗi dòng là một đàn, mặc định 1; thuộc luồng điều chỉnh cũ chưa thấy UI gọi. | Nếu bỏ bảng thì bỏ cùng luồng; nếu giữ, cân nhắc giữ hằng 1 hay loại cột trong thiết kế. |
| `instruments.Color`, `instruments.Size`; `receivinginstruments.Color`, `receivinginstruments.Size` | Không thấy trường chỉnh màu/kích thước trong các màn hình đàn/nhận hiện hành; API vẫn truyền/copy dữ liệu. | Chỉ là ứng viên về mặt UI, chưa đủ bằng chứng để DROP; hỏi lại nhu cầu thuộc tính sản phẩm và dữ liệu nhập cũ. |
| `batches.PurchaseProposalId`, `ParentBatchId`; `receivingrecords.BatchId`; `receivingquantityentries.BatchItemId` | Có thể luôn null ở luồng Commercial Invoice, nhưng luồng PO/bổ sung còn sử dụng. | Không coi null của Invoice là dư; chỉ dọn khi bỏ PO hoàn toàn. |

### Những trường dễ nhầm là trùng nhưng vẫn cần

- `receivingquantityentries.LocationId` là vị trí mặc định theo đợt; `receivinginstruments.LocationId` là ô đích từng cây. Không gộp tùy tiện.
- Giá nhập và giá vốn hiện tại khác nhau: còn chi phí sửa chữa, phân bổ linh kiện, điều chỉnh vốn. `PurchasePrice`, `CurrentCostPrice`, `CostBasisAdjustment` không đồng nghĩa.
- Tồn tại header/chi tiết riêng của Sale và kho là có chủ đích: `orderhandovers`/items ghi đơn từ Sale, `outboundorders`/items ghi soạn/xuất thực tế và giá chốt.
- Mã/người/thời điểm kiểm tra, snapshot vị trí, giá chốt là dữ liệu lịch sử; không phải cột dư chỉ vì có thể truy ngược từ danh mục hiện tại.
- Với bảng `inventory_audit_tasks` mới, các cột StaffId/Status/Deadline là trường để truy vấn và index; TaskJson/ReportsJson giữ nguyên snapshot báo cáo, lịch sử, các trường linh hoạt hiện có. Có lặp thông tin có chủ đích; store cập nhật đồng thời trong một SaveChanges. Chưa chuẩn hóa thành nhiều bảng vì yêu cầu là thêm một bảng.

## Các bảng khác trong database

| Nhóm bảng | Chức năng còn dùng / đánh giá |
|---|---|
| `users`, `roles`, `permissions`, `rolepermissions`, `passwordresetrequests` | Đăng nhập, quản lý người dùng, phân quyền và cấp lại mật khẩu. Giữ. |
| `brands`, `instrumenttypes`, `instrumentmodels`, `suppliers` | Danh mục, import và ánh xạ sản phẩm/NCC. Giữ. |
| `sales_contracts`, `commercial_invoices` | Luồng nhập hàng chính đang hiện trên menu. Giữ. |
| `receivingrecords`, `warehouse_placement_tasks`, `warehouse_placement_task_items` | Phiếu nhập và nhiệm vụ xếp kho. Giữ. |
| `instruments`, `accessories`, `spareparts`, `warehouselocations` | Tồn kho và vị trí lưu kho. Giữ. |
| `spare_part_purchase_receipts` | Nút “Tạo phiếu nhập linh kiện & phụ kiện” trong danh sách Phiếu nhập. Giữ. |
| `sparepartlots`, `repairmaterialallocations` | Theo dõi lô/thùng linh kiện, cấp dùng/hoàn khi sửa chữa, tính giá vốn. Giữ. |
| `repairorders`, `repairdetails`, `repairparts`, `instrumentassessments` | Giao KTV, kiểm định, đề xuất linh kiện, sửa chữa, xem xét không thể sửa. Giữ. |
| `outboundorders`, `outboundorderitems`, `dispatchorders`, `customerreturns` | Xuất kho, giao hàng, trả/hoàn và sau bán. Giữ. |
| `inventorytransactions`, `businessauditentries`, `inventory_audit_stock_applications` | Nhật ký vận động, quyết định nghiệp vụ, bảo đảm kết quả kiểm kê không áp dụng lặp vào tồn. Giữ. |
| `inventory_audit_tasks` | Bảng mới cho màn hình Phân công/Nhiệm vụ kiểm kê; thay file inventory-audit.json. Giữ. |
| `sparepartnotes`, `sparepartnoteitems` | API ghi chú yêu cầu mua linh kiện rồi chuyển thành đề xuất; chưa thấy màn hình hiện hành gọi `/spare-part-notes`. Thêm vào danh sách ứng viên dọn luồng cũ. |
| `__efmigrationshistory` | Metadata EF, không phải dữ liệu nghiệp vụ dư. Giữ. |

## Dữ liệu ngoài MySQL và chỗ giao diện còn sót

1. `warehouse-transfer-tasks.json` đang lưu nhiệm vụ điều chuyển. Staff nhìn thấy 3 nhiệm vụ cũ dù MySQL nghiệp vụ trống; đây là file store thật của website. Đợt này chỉ ghi nhận, chưa chuyển module điều chuyển sang table và chưa xóa nhiệm vụ.
2. `pb_notifications` trong localStorage vẫn có thông báo cũ; các role nhìn thấy bộ đếm 21/11/8/25/28 trong phiên kiểm tra. Không phải bảng còn data. Cache phiếu xuất linh kiện `pb_repair_outbound_orders_v2` cũng thuộc nguồn browser cần đưa vào quy trình reset.
3. `inventory-audit.json` trước đây có 3 nhiệm vụ và 2 báo cáo. Đã sao lưu vào thư mục backup của lần reset, dọn file cũ, và API mới không đọc file này nữa. Bảng mới đang có 0 nhiệm vụ. Không tự phục hồi dữ liệu cũ từ JSON/localStorage vì yêu cầu trước đó là dọn dữ liệu chỉ giữ User.
4. Các route tạo đề xuất và PO vẫn truy cập được dù menu nhập hàng đã đổi. Nút trở về `?tab=proposals` không còn tương ứng một tab danh sách đề xuất hiện hành. Cần gỡ route hoặc khôi phục đầy đủ workflow.
5. `InventoryGroups` và `SellingPriceEditor` có mã cấu hình giá nhưng không thấy được mount vào route đang dùng. Đường đọc giá vẫn hoạt động trong API chọn đàn và xem xét sửa chữa. Đây là thiếu đường cấu hình trên UI, không tự động có nghĩa bảng giá dư.
6. `RequireAuth` ở router chỉ kiểm tra đăng nhập; phân quyền màn hình nằm rải rác trong component và backend. Chỉ ẩn menu không vô hiệu hóa route/API. Không thực hiện thay đổi phân quyền trong đợt rà soát này.

## Thay đổi kiểm kê đã hoàn tất cùng đợt

- Thêm entity, EF mapping và migration `20261107163059_AddInventoryAuditTasks` cho một bảng `inventory_audit_tasks`.
- API store chuyển từ file sang DbContext; nhiệm vụ, báo cáo và history lưu cùng dòng nhiệm vụ. Khóa ngoại tới User, index người phụ trách/trạng thái và người giao.
- Store dùng DI scoped; báo cáo tổng quan cũng đọc bảng mới qua cùng store.
- Frontend đồng bộ từ server và không tự POST import nhiệm vụ từ cache cũ khi server trống.
- 15 ca API kiểm kê đã qua, gồm lưu nhiệm vụ/báo cáo vào DbSet và không đọc lại JSON khi DB trống; 9 ca frontend service đã qua; lint hai file service/test qua; build API và frontend qua.
- Database local có lịch sử EF lệch schema: thử `database update` gặp migration cũ định tạo lại `accessories`. Đã dừng chuỗi này, áp dụng riêng SQL idempotent của bảng mới và ghi nhận đúng migration mới. Không chạy tiếp các migration cũ còn lại. Cần chuẩn hóa baseline migration trước lần triển khai tiếp.
- API local được chạy bằng cấu hình Production để không tự seed lại dữ liệu sau reset; thư mục content root vẫn là API của dự án. Không bật dữ liệu mẫu để làm đầy các bảng trong quá trình rà soát.

## Thứ tự dọn đề xuất

1. Dọn 8 cột reset-password cũ và xem xét `instrumentpriceversions.SellingPrice` bằng migration riêng có backup.
2. Chốt giữ hay bỏ Kế toán/Lương. Nếu giữ, bổ sung menu phù hợp; nếu bỏ, gỡ route/API và trường lương trước khi xóa bảng.
3. Chốt bỏ PO/đề xuất hay tiếp tục hỗ trợ. Nếu bỏ, xử lý toàn bộ route, API, BatchId/BatchItemId, PO bổ sung và báo cáo sai lệch liên quan trong cùng kế hoạch.
4. Gỡ API cũ của stocktake/stockadjustment/inspectionitem/spare-part-note sau khi xác nhận không có client khác sử dụng; rồi mới drop table.
5. Chuyển store điều chuyển và các dữ liệu browser còn có vai trò lưu trữ nghiệp vụ sang DB; tạo quy trình reset thống nhất.

## Bằng chứng kèm theo

- [Mã HTTP và hình dạng dữ liệu cho từng role/API](./role-api-checks.json).
- [Danh mục 58 bảng và số bản ghi](./database-counts.json).
- [Toàn bộ 623 cột thực tế](./database-schema.tsv), [khóa ngoại](./database-foreign-keys.tsv), [đối chiếu model/schema](./schema-comparison.json).
- [DOM form giao nhiệm vụ](./owner-assignment-form.txt), [DOM kế toán Owner mở trực tiếp](./owner-accounting-direct-route.txt).
- Ảnh màn hình nằm trong thư mục artifact của chat: `role-warehouse-staff.png`, `role-sale.png`, `role-technician.png`, `role-owner-inventory-audit.png`, `role-owner-accounting.png`.

Các bảng/cột được đề xuất dọn trong báo cáo này chưa bị DROP. Chỉ bảng kiểm kê mới và việc dọn nguồn JSON kiểm kê theo yêu cầu trước được thực hiện.

## Các điểm nối với mã chạy của màn hình

- [Router, các route và RequireAuth](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/App.jsx:45).
- [Menu 5 role](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/components/sidebar/Sidebar.jsx:130).
- [Luồng nhận Invoice, header và dòng nhận](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx:3499).
- [Hiển thị container, đối chiếu và sai lệch PO](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx:1040).
- [API suy ra số lượng PO và hàng ngoài PO](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Application/Features/Receiving/Queries/GetReceivingRecordByIdQuery.cs:217).
- [Xác nhận nhận hàng đi qua kết quả kiểm tra](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Application/Features/Receiving/Commands/ConfirmReceivingQuantityCommand.cs:24).
- [Đơn Sale và các dòng đàn/phụ kiện](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/CreateHandoverModal.jsx:67).
- [API thu chi, lương và cấu hình nguồn tiền](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.API/Controllers/AccountingController.cs:14).
- [Cấu hình lương trên quản lý người dùng](D:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/PersonnelManagement.jsx:369).
- [Nguồn giá bán chuẩn](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Infrastructure/Persistence/InstrumentSellingPrices.cs:9).
- [Phiên bản giá nhập và tính giá vốn](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Infrastructure/Persistence/InventoryValuation.cs:25).
- [API kiểm kê cũ](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.API/Controllers/BusinessInventoryController.cs:542).
- [Lịch sử kiểm tra kỹ thuật còn đọc inspections](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.API/Services/InventoryAuditItemHistory.cs:69).
- [Cấp lại mật khẩu hiện dùng bảng riêng](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Application/Features/Authentication/Commands/PasswordResetCommands.cs:20).
- [Model User không còn 8 cột reset cũ](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Domain/Entities/User.cs:5).
- [Store kiểm kê mới](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.API/Services/InventoryAuditStore.cs:10).
- [Schema kiểm kê mới](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.Infrastructure/Persistence/InventoryAuditTaskSchema.cs:9).
- [Store điều chuyển ngoài MySQL](D:/SEP490_G99/SEP490_G99/backend/PianoBeauty.API/Services/WarehouseTransferTaskStore.cs:10).
