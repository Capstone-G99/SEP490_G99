# Plan — Đối chiếu dữ liệu đã xử lý và PDF trong cùng panel

**Trạng thái** Đã triển khai và kiểm tra panel hai phần, chờ review.

## Phạm vi

Áp dụng cho Sales Contract, Commercial Invoice nhập trực tiếp và Invoice nhập từ Contract. Hành vi chung được mô tả ở [spec tính năng](../../specs/features.md#receiving-against-a-commercial-invoice-uc-56uc-59) và [spec API](../../specs/api-contracts.md#invoice-receiving-workflow).

## Data-flow impact

Kết quả trích xuất và file PDF thuộc cùng một lần import. Khi người dùng bật xem bản gốc, giao diện sử dụng blob URL trong bộ nhớ của phiên hiện tại. API tiếp tục lưu dữ liệu chứng từ theo luồng hiện có. Bản gốc lịch sử tiếp tục dùng đường đọc hiện hành.

## Các bước triển khai

1. Trong panel kết quả của `SalesContractManagement.jsx` và `InvoiceManagement.jsx`, đặt nút **Mở PDF gốc** khi có PDF vừa đọc thành công.
2. Dùng `ImportPdfPanel.jsx` cho cả ba luồng. Nút mở trình đọc PDF nhúng ở bên phải. Bên trái giữ nguyên dữ liệu Contract đã xử lý hoặc kết quả Invoice đang đối chiếu. Người dùng có thể cuộn PDF độc lập để so sánh đúng dòng.
3. Nút **Đóng PDF** thu vùng xem PDF và trả toàn bộ chiều rộng cho dữ liệu đã xử lý. Giữ nội dung đang sửa, chứng từ đang chọn và trạng thái nghiệp vụ khi bật hoặc tắt.
4. Khi đổi file hoặc kết thúc phiên, dọn blob URL của file cũ. Kiểm tra riêng nhánh Invoice từ Contract vì luồng này tải lại danh sách sau khi lưu.

## Test plan

- Sau khi import một PDF có serial và đơn giá dễ nhận biết, bấm **Mở PDF gốc**. Kiểm tra cả hai giá trị trực tiếp ở hai bên của cùng panel. Số tab và URL hiện tại giữ nguyên. Lặp lại cho cả ba đường nhập.
- Sửa một trường có thể chỉnh, mở PDF, cuộn sang trang khác rồi đóng PDF. Kiểm tra giá trị đã sửa còn nguyên và phần dữ liệu lấy lại toàn bộ chiều rộng.
- Thử đổi PDF A sang B, hủy import và tải lại trang. Kiểm tra PDF thuộc đúng chứng từ. Với CSV, Excel hoặc dữ liệu mẫu, panel chỉ hiện dữ liệu đã xử lý.
- Kiểm tra Network khi mở và đóng PDF. Luồng xem dùng file trong bộ nhớ; luồng import chỉ gửi dữ liệu nghiệp vụ. Kiểm tra riêng việc đọc bản gốc lịch sử.

## Kế hoạch commit

Xem phần [sửa thông tin đàn trong panel](#sửa-thông-tin-đàn-trong-panel) cho giai đoạn tiếp theo.

Gom thay đổi bố cục và test liên quan vào một commit tính năng khi người dùng yêu cầu.

## Rủi ro

Việc dựng lại toàn bộ panel khi đổi bố cục có thể làm mất dữ liệu đang chỉnh. Giữ vùng dữ liệu đã xử lý trong suốt thao tác mở và đóng PDF.

## Kiểm tra panel hai phần

- Build frontend thành công và 18 test liên quan đã đạt.
- Chrome headless chạy bản build với API mô phỏng. Đã kiểm tra Contract, Invoice trực tiếp, Invoice nhập từ danh sách Contract và import lại trong màn đối chiếu.
- Đã kiểm tra vị trí hai cột, chiều rộng sau khi đóng, dữ liệu blob khớp từng byte với PDF đã chọn, URL và số tab giữ nguyên. Mở và đóng PDF giữ vùng dữ liệu gốc trong DOM và không gửi request ghi dữ liệu.
- Đã thử đổi PDF, chuyển từ PDF đang mở sang CSV, nạp mẫu và tải lại trang.

### Lịch sử kiểm tra phiên bản mở tab riêng

- Đã build frontend và chạy 18 test liên quan tới parser, đối chiếu và vòng đời Invoice.
- Đã chạy Chrome headless với PDF mẫu qua component và service thực, API mô phỏng. Đã kiểm tra Contract, Invoice nhập trực tiếp, Invoice từ danh sách Contract và import lại trong màn đối chiếu.
- Đã so sánh byte của PDF mở bằng blob URL với file đầu vào, kiểm tra tab riêng, đổi file, sai chữ ký PDF, MIME không chuẩn, CSV, dữ liệu mẫu, hủy và tải lại trang.
- Trong các ca trên, Network chỉ ghi nhận request dữ liệu nghiệp vụ. Đã kiểm tra IndexedDB và localStorage, đồng thời xác minh đường đọc bản gốc lịch sử bằng fixture trả về từ API mô phỏng.

## Sửa thông tin đàn trong panel

**Trạng thái** Đã triển khai, chờ review. Áp dụng cho ba đường nhập PDF nêu trên.

Kiểm tra sau triển khai gồm 27 test tự động và bản build frontend. Kiểm tra trên Chrome với dữ liệu trích xuất và dịch vụ lưu mô phỏng bao phủ cả ba màn hình. Các ca đã đạt gồm sửa dòng thứ hai có cùng model, giữ số 0 đầu serial, chặn số lượng 0, hủy bằng Escape, đóng/mở PDF, lưu ngay sau khi đổi giá và thử lại khi bước cập nhật trạng thái hợp đồng lỗi.

1. **Chuẩn bị bản nháp.** Trong `SalesContractManagement.jsx` và `InvoiceManagement.jsx`, dùng danh sách items của chứng từ đang nhập làm nguồn dữ liệu sửa. Gắn định danh ổn định cho mỗi dòng trong phiên để sửa đúng cây đàn kể cả khi đổi serial, lọc bảng hoặc sắp xếp lại kết quả đối chiếu. Gắn PDF với phiên import thay cho phép so sánh đối tượng kết quả đối chiếu vì đối tượng này thay đổi sau mỗi lần sửa.
2. **Cho sửa tại ô.** Dùng cùng hành vi chọn ô bằng chuột hoặc bàn phím cho các cột thông tin đàn. Chọn đúng kiểu nhập theo trường, dùng quy tắc kiểm tra dữ liệu hiện có. Enter hoặc rời ô hợp lệ áp dụng giá trị vào bản nháp, Escape hủy lần sửa. Nếu bấm Lưu khi con trỏ còn ở ô cuối, phải lấy cả giá trị vừa nhập. Giữ iframe đang mở và vị trí đọc PDF.
3. **Nối luồng Contract.** Trong `SalesContractManagement.jsx`, cập nhật dòng tương ứng trong `importPreview.items`, tính lại số lượng và trị giá phụ thuộc theo quy tắc hiện hành. Kiểm tra `handleSaveImportedContract` gửi các dòng đã sửa và vẫn thực hiện kiểm tra trùng số hợp đồng.
4. **Nối hai luồng Invoice.** Trong `InvoiceManagement.jsx` và màn đối chiếu của `SalesContractManagement.jsx`, chạy lại `invoiceService.reconcile` từ bản nháp và Contract tham chiếu mỗi khi áp dụng sửa. Cập nhật bảng, bộ lọc và kết luận từ cùng kết quả. Nhánh nhập Invoice từ Contract hiện gọi `invoiceService.save` và cập nhật trạng thái Contract ngay sau khi đọc file. Chuyển hai thao tác này sang nút Lưu sau bước rà soát, giữ quy tắc trạng thái nghiệp vụ hiện hành. Nếu lưu Invoice thành công nhưng cập nhật Contract lỗi, lần thử lại phải dùng Invoice đã lưu để tránh tạo trùng.
5. **Kiểm chứng.** Trên cả ba luồng, sửa một model có vẻ hợp lệ mà hệ thống không cảnh báo, lưu rồi mở lại chứng từ để kiểm tra. Thử serial có số 0 đầu, hai dòng cùng model, ô trống, giá trị số sai, Escape và lưu ngay từ ô cuối. Kiểm tra sửa số lượng hoặc giá cập nhật tổng, sửa serial Invoice làm đổi nhóm đối chiếu và sửa lại khôi phục kết quả. Đóng/mở PDF phải giữ bản nháp, đổi file phải thay đúng dữ liệu, hủy trước khi lưu phải giữ nguyên chứng từ và trạng thái Contract trên máy chủ. Mô phỏng lỗi lưu rồi thử lại.
