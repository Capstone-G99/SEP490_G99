# Báo cáo kiểm thử phiếu xuất linh kiện và bảo hành

Kiểm thử trên MySQL 8.0.46 cục bộ với dữ liệu mẫu. Website chạy ở `127.0.0.1:35179` và gọi API cục bộ trên cổng `35080`.

## Kết quả đối chiếu website, API và MySQL

| Luồng | Kịch bản qua API local | Phiếu trên màn Quản lý xuất hàng | Bản ghi MySQL |
|---|---|---|---|
| Đơn sửa chữa của Owner | Bàn giao 2, ghi thực dùng 1, hoàn 1. Gửi lại yêu cầu xuất bị từ chối. | `XK-LK-1` | Nguồn `Workshop`, liên kết đơn sửa chữa 1 qua `RepairDetails`. |
| Sửa chữa trong đơn xuất | Bàn giao 2, ghi thực dùng 1, hoàn 1. Gửi lại yêu cầu xuất bị từ chối. | `XK-LK-2` | Nguồn `Workshop`, liên kết đơn sửa chữa 2 qua `RepairDetails`. Dòng nhạc cụ trong đơn xuất giữ liên kết với đơn sửa chữa. |
| Sửa chữa tận nơi | Sales Staff phân công, kỹ thuật viên xuất 3, thực dùng 1 và hoàn 2. | `XK-LK-DSP-2` | Nguồn `OnSite`, liên kết phiếu giao hàng 1. Workflow lưu ID phiếu. Số lượng và phân bổ lô nằm ở các bảng phiếu xuất. |
| Sửa chữa bảo hành | Tạo yêu cầu, phân công, ghi kết quả `Repaired` với 2 linh kiện. Hệ thống từ chối tạo yêu cầu trùng và nộp báo cáo lại. | Phiếu mã `XK-BH-…` | `WarrantyRepairTickets` có phiếu trạng thái `Completed` cho dòng nhạc cụ trong đơn xuất. Phiếu xuất liên kết với phiếu bảo hành. Đơn xuất giữ trạng thái `Completed`. |

Tồn tổng và tồn lô linh kiện mẫu giảm từ **20 xuống 15**. Hai luồng tại kho mỗi luồng dùng 1, sửa tận nơi dùng 1 và bảo hành dùng 2. MySQL không có bản ghi đề xuất mua mang mã phiếu xuất tận nơi sau các thao tác thử nghiệm mới.

Trên trình duyệt, màn **Quản lý xuất hàng → Xuất linh kiện** hiển thị đủ bốn phiếu, tên kỹ thuật viên và số lượng hoàn ở ba phiếu có hoàn. Chi tiết phiếu bảo hành mở được từ danh sách. Các bước tạo, cấp, hoàn và nộp báo cáo được thực hiện qua API của website, sau đó đối chiếu bằng truy vấn MySQL.

## Kiểm thử chuyển dữ liệu

Migration `20261210044218_UnifyRepairPartIssues` chạy trên bản sao dữ liệu tổng hợp theo cấu trúc cũ. MySQL ghi nhận ba phiếu lịch sử đã xuất, một phiếu tại kho đang chờ cấp và một phiếu bảo hành đã hoàn tất. Bản tóm tắt xuất tận nơi được chuyển theo mã `XK-LK-DSP-2`. Bản ghi đề xuất mua mẫu vẫn ở `SparePartNotes` với trạng thái `Draft`. Tồn tổng và tồn theo lô giữ nguyên **20** sau migration.

## Phạm vi kiểm thử và lỗi nền

- Bộ kiểm thử tập trung vào bốn luồng sửa chữa chạy thành công **9/9**.
- Bộ `BusinessOperationsTests` có **106 đạt, 48 lỗi**. Bản gốc có **103 đạt, 49 lỗi**. So sánh tên ca kiểm thử cho thấy 48 lỗi còn lại đều xuất hiện trên bản gốc.
- Toàn bộ nhóm API integration có **331 đạt, 68 lỗi, 1 bỏ qua**. Bản gốc có **328 đạt, 69 lỗi, 1 bỏ qua**. Các ca lỗi trong lần chạy hiện tại đều xuất hiện ở bản gốc. Toàn solution còn một ca Domain lỗi và hai nhóm lỗi biên dịch trong Application unit tests đã tái hiện trên bản gốc.
- Frontend build thành công. Bộ Node test có **274 đạt, 3 lỗi**. Ba lỗi xuất hiện trong các ca kiểm kê kho và bố trí kho trên mã gốc.
- Bộ Socket.IO chạy riêng đạt **7/7**. Relay tự khởi động không chạy trong bản API sao chép dùng cho phiên thử website, nên kết quả browser chỉ xác nhận dữ liệu hiển thị khi tải trang.
- Chuỗi migration toàn hệ thống trên database trống gặp lỗi ở các migration cũ, gồm lệnh xóa khóa ngoại trùng và dữ liệu mẫu tham chiếu bản ghi chưa có. Vì vậy, website thử nghiệm được tạo theo model EF hiện tại và migration mới được kiểm tra riêng trên bản sao legacy. Cần sao lưu trước khi áp dụng data migration lên database hiện hữu. Rollback dữ liệu dùng bản sao lưu trước migration.
