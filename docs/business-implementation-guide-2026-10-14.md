# Triển khai thay đổi nghiệp vụ 14/10/2026

## Trạng thái bàn giao

Đã triển khai mã nguồn backend, frontend và migration cho các yêu cầu trong `business-change-review-2026-10-14.md`. Database ứng dụng hiện tại chưa được cập nhật. Các database kiểm thử và preview đều được tạo riêng; API/Vite preview đã dừng và database preview đã được xóa.

## Chức năng theo yêu cầu

| Yêu cầu | Triển khai |
| --- | --- |
| 1, 3, 7 | `InstrumentPriceVersion` theo Model (đã xác định Brand), Condition, Version; giá nhập dùng chung. Nhập dư tách nhóm `IsSurplus`, giá nhập 0; phiếu nhập cũng lưu giá 0 ở dòng dư. Owner cấu hình giá bán theo nhóm. FIFO kiểm tra ngày thực nhập và ID làm khóa phụ, xuyên các phiên bản giá cùng Model/Condition. |
| 2, 8 | `SparePartLot` theo thùng, dòng PO, giá đơn vị lịch sử và số đơn vị còn lại. Kho linh kiện có các nhánh giá, số thùng còn hàng và tồn đơn vị; phiếu nhập trả `UnitPrice` của thùng. |
| 4, 11 | Báo cáo không thể sửa chờ Owner. Duyệt chuyển `Unrepairable`/`PendingDisposal`; áp dụng cho báo cáo nhập, sửa và hàng hoàn. Kỹ thuật viên không được tự duyệt. |
| 5 | Chuyển tài khoản và quyền Manager sang `BUSINESS_OWNER`, bỏ role Manager; thêm `ACCOUNTANT`. Người dùng Manager cần đăng nhập lại sau migration. |
| 6 | Duyệt sự cố độc lập hoặc khi duyệt xuất. Đàn trầy xước chuyển Used/Out-for-repair, giữ vị trí; đàn mất chuyển Lost, bỏ vị trí. Đổi đàn đưa đơn về Assigned, kết quả kiểm của đàn mới để trống. Không hoàn tất đơn không có ít nhất một dòng pass thực xuất. |
| 9 | Nhánh Nhân viên và lương: Owner lưu mức lương/ngày hiệu lực; khoản lương theo kỳ giữ bản chụp. Kế toán ghi chi lương, theo dõi đã trả/còn phải trả. |
| 10 | Kiểm kê ở DB thay cho các route dùng localStorage: giao nhân viên, chụp tồn từng đàn/thùng, gửi đủ dòng, Owner duyệt. Dữ liệu thay đổi sau snapshot bị từ chối; duyệt lặp không điều chỉnh tồn lần hai. |
| 11, 12 | Đề xuất giá tăng dần, rồi thùng ít đơn vị tăng dần. Kho bàn giao sau khi Owner duyệt; bắt đầu sửa yêu cầu bàn giao nếu có linh kiện danh mục. Technician chốt thực dùng, phần dư về đúng thùng. Hoàn tất/hủy khi đang sửa yêu cầu chốt tiêu hao. Không sửa đề xuất linh kiện sau bàn giao. |
| 13 | Màn hình review sửa và báo cáo kiểm định cảnh báo chi phí ước tính vượt giá bán, hoặc thiếu giá bán. |
| 14 | Tạo phiếu xuất có loại Thanh lý; chỉ chọn Unrepairable/PendingDisposal. Xuất thanh lý ghi Scrapped, giữ lịch sử và dữ liệu kế toán. |
| 15 | Thu/chi, nguồn tiền, lương, Bán sỉ/Bán lẻ, giá bán/giá vốn chụp trên dòng xuất, giao hàng, hoàn tiền, chốt đơn và báo cáo doanh thu/lợi nhuận/chi phí/biên lợi nhuận. |
| Bổ sung | Nhập hoàn từ đơn xuất riêng với nhận PO; liên kết từng dòng thực xuất, thực nhận, kiểm định và tiền hoàn. Đơn cũ thiếu giá cần Owner đối chiếu chứng từ trước khi tất toán. |

## Quy tắc đang áp dụng

- Version mới khi mức giá nhập tiếp theo của nhóm thay đổi; giá quay lại mức cũ vẫn tạo Version mới. Nhập dư có nhóm riêng dù giá bằng một nhóm nhập hợp lệ giá 0.
- Giá bán trên nhóm là tham chiếu; Owner có thể chốt giá bán thực tế Bán sỉ/Bán lẻ trên đơn trước xuất. Thay cấu hình nhóm không sửa đơn đã xuất.
- Ngày nhập gốc giữ nguyên khi nhận hoàn, tiếp tục dùng cho FIFO; ngày thực nhận hoàn được lưu riêng.
- Doanh thu và giá vốn ghi khi đã giao, điều chỉnh theo ngày nhận hàng hoàn. Thu tiền/chi tiền là dòng tiền riêng.
- Lợi nhuận gộp = doanh thu thuần − giá vốn. Lợi nhuận thuần = lợi nhuận gộp − chi phí vận hành. Hiển thị cả biên gộp và biên thuần; doanh thu 0 hiển thị không áp dụng.
- Chi phí chung và lương giữ ở Chưa phân bổ; không tự chia sang Bán sỉ/Bán lẻ. Báo cáo tổng vẫn tính đầy đủ khoản này.
- Lương tháng lấy cấu hình có hiệu lực tại đầu kỳ. Không tính chấm công, phụ cấp, khấu trừ hoặc phân bổ giữa tháng. Trả một phần vẫn Chưa thanh toán.
- Hoàn từng đàn, thu/hoàn tiền từng phần được hỗ trợ. Trạng thái tiền suy ra từ chứng từ; không đổi nhãn để bỏ qua số tiền còn phải thu/hoàn.
- Giá vốn đàn giữ giá nhập, chi phí sửa thực tế và phần giá vốn lịch sử đã tồn tại. Nhận hoàn phục hồi giá vốn tại lần xuất, không tính giá vốn hai lần. Phần chênh lịch sử được lưu riêng, không sửa giá nhập gốc.
- Giá nhập/giá vốn từng đàn không sửa qua form metadata. Chuyển Condition/Status dùng các luồng nghiệp vụ, tránh bỏ qua báo cáo hoặc duyệt.

## Các màn hình

- `/warehouse-management/instruments`: nhóm đàn và cấu hình giá bán.
- `/warehouse-management/parts`: nhánh giá PO/thùng; Owner đối chiếu tồn linh kiện cũ với dòng PO.
- `/employee-salaries`: mức lương và lịch sử hiệu lực cho Owner.
- `/accounting`: báo cáo, nguồn tiền, thu/chi, lương và theo dõi đơn; Owner đối chiếu giá đơn lịch sử tại tab Theo dõi đơn.
- `/customer-returns`: kế toán/Owner tạo yêu cầu, kho thực nhận, Technician kiểm định.
- `/instrument-assessments`: báo cáo và Owner duyệt không thể sửa/cảnh báo chi phí.
- `/repair-materials`: đề xuất thùng, kho bàn giao, Technician báo cáo thực dùng/hoàn dư. Có trong menu Xuất linh kiện sửa chữa.
- Các route kiểm kê cũ được chuyển sang màn hình kiểm kê lưu DB. Dữ liệu localStorage cũ không tự trở thành chứng từ điều chỉnh kho mới.

Chi tiết serial, vị trí và danh mục cũ vẫn truy cập qua liên kết Danh mục và chi tiết sản phẩm trong màn hình kho nhóm.

## Migration và chạy ứng dụng

Migration mới:

1. `AddBusinessInventoryAndAccounting`: mô hình giá/tồn, kế toán, hoàn hàng, kiểm kê; nhóm giá lịch sử và gộp role.
2. `TrackActualRepairMaterialUsage`: thực dùng, hoàn dư và chống cập nhật đồng thời.
3. `AuditAndRepairMaterialHandover`: lịch sử cấu hình, giá đơn vị trên thùng nhập và bàn giao linh kiện.
4. `PreserveHistoricalInstrumentCostBasis`: bảo toàn phần giá vốn lịch sử ngoài giá nhập/chi phí sửa đã xác định.

Migration cũ `SyncCurrentBackendSchema` đã được sửa để kiểm tra khóa ngoại/cột thực sự tồn tại trước khi bỏ mô hình Warehouse cũ, đồng thời bổ sung cột bị thiếu trên database mới. Việc đảo ngược phần đơn giản hóa Warehouse phải phục hồi dữ liệu từ bản sao lưu; không dùng Down để xóa thêm dữ liệu.

Từ thư mục repository, sau khi xác định đúng connection string và chuẩn bị bản sao lưu database đích:

```powershell
dotnet build backend/PianoBeauty.API/PianoBeauty.API.csproj -c Business -m:1
dotnet ef database update --project backend/PianoBeauty.Infrastructure --startup-project backend/PianoBeauty.API --configuration Business --no-build
dotnet run --project backend/PianoBeauty.API --configuration Business --no-build
```

Frontend:

```powershell
cd frontend/pianobeauty-web
npm run build
npm run dev
```

Cấu hình `VITE_API_BASE_URL` trỏ đúng API khi chạy frontend. Không dùng hai bản API khác mô hình dữ liệu trên cùng database trong lúc chuyển đổi.

## Cấu hình và đối chiếu trước vận hành

1. Đăng nhập lại tài khoản Manager sau migration; kiểm tra role Owner và phân công tài khoản Kế toán trong Quản lý người dùng.
2. Owner cấu hình giá bán của nhóm, mức lương và ngày hiệu lực.
3. Kế toán tạo nguồn tiền và khoản lương theo kỳ.
4. Tồn linh kiện cũ chưa rõ thùng/giá được hiển thị riêng. Owner chọn PO gốc, số đơn vị, vị trí và ngày nhập để đối chiếu; không tăng tổng tồn lần hai. Không dùng giá danh mục để giả định giá vốn.
5. Đơn xuất cũ thiếu giá/mô hình bán hiển thị Chưa đối chiếu. Owner nhập giá bán thực tế, giá vốn lúc xuất, ngày giao từ chứng từ gốc; kế toán ghi nhận tiền thực tế với ngày thu/chi tương ứng.
6. Báo cáo đánh dấu dữ liệu thiếu giá; số liệu lịch sử chỉ hoàn chỉnh sau khi đối chiếu chứng từ. Không tự suy đoán doanh thu hoặc nguồn tiền cũ.

## Kiểm chứng

- Build backend và frontend thành công.
- 22 kiểm thử Domain; 175 kiểm thử Application.
- 5 kiểm thử phân quyền HTTP mới.
- 9 kịch bản nghiệp vụ chạy với MySQL local trong database riêng: phiên bản/nhập dư, bàn giao/thực dùng/hoàn dư, hoàn hàng/hoàn tiền, lương, không thể sửa, kiểm kê, nhận PO hỗn hợp, đối chiếu đơn lịch sử và bảo toàn giá vốn.
- Kiểm tra giao diện với API thật và dữ liệu giả riêng: nhóm đàn/nhập dư 0 VNĐ, linh kiện hai giá/ba thùng, báo cáo lợi nhuận, lương, trạng thái đơn và nhánh nhân viên.

Các kiểm thử InMemory chỉ kiểm tra logic; khi đặt `PMIMS_BUSINESS_TEST_CONNECTION` bằng connection string local, `BusinessOperationsTests` tạo/migrate database MySQL riêng và xóa đúng database đó sau mỗi kịch bản. Không trỏ biến này đến server ngoài localhost.

Không triển khai vào database ứng dụng trong phiên làm việc này. Không commit hoặc hoàn tác các thay đổi chưa commit có sẵn trước khi bắt đầu.
