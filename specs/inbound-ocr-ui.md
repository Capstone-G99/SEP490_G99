# Chuẩn hóa nút và bố cục rà soát OCR

**Trạng thái đề xuất để triển khai.**

Áp dụng cho nhập Sales Contract, nhập Commercial Invoice trực tiếp và nhập Invoice từ Contract. Mục tiêu là mọi thao tác PDF/OCR có kiểu nút thống nhất với màn hình nhập hàng, có trạng thái tương tác rõ và sử dụng được trên màn hình nhỏ.

Tài liệu bổ sung phần giao diện của [luồng PDF scan](inbound-scanned-pdf.md) và [cải thiện chất lượng OCR](inbound-ocr-quality.md).

## 1. Hiện trạng đã đối chiếu với code

- `ImportPdfToggle` dùng nhóm class `sbm-btn sbm-btn-outline` của template Supplier Batch Management.
- Nút nhận dạng trang, nhận dạng nhiều trang, thêm dòng, xác nhận trang, xác nhận tổng và hủy OCR trong `ImportPianoReview.jsx` chưa có class theo template.
- `.import-review-table button` hiện đặt mọi nút trong bảng thành nền trong suốt, rộng 100%, chữ căn trái và `cursor: text`. Quy tắc này cũng tác động đến Bỏ dòng, cách đọc khác và gợi ý model.
- `.import-review-table button:hover` hiện áp màu xanh và outline cho mọi nút, kể cả loại bỏ dòng. Chưa có quy tắc hover riêng loại trừ disabled.
- Panel PDF mở thành hai cột bằng nhau và cao 70dvh. CSS hiện chưa có breakpoint cho bố cục PDF/OCR.
- Global CSS có hover outline dự phòng, còn `sbm-btn` có hiệu ứng translate/scale. Khi kết hợp, cần kiểm tra outline, transform và disabled thực tế trên cả ba đường nhập.

## 2. Mẫu giao diện và phạm vi CSS

Lấy `sbm-btn`, `sbm-btn-primary`, `sbm-btn-outline` trong `src/pages/admin/SupplierBatchManagement.css` làm tham chiếu thị giác. Nút chính hiện dùng gradient indigo #4f46e5 đến #6366f1, chữ trắng. Nút phụ nền sáng, chữ #475569 và viền slate. Font kế thừa ứng dụng, cỡ 13px, weight 600, radius 10px, khoảng icon–chữ 8px.

Phần OCR dùng class rõ theo vai trò, giới hạn trong panel import. Tái sử dụng các class template khi stylesheet có mặt ở cả ba điểm gọi. Nếu cần đưa style nền tảng vào phần dùng chung, chỉ di chuyển phần thật sự được các điểm gọi sử dụng và kiểm tra lại màn hình nguồn.

Thay selector rộng `.import-review-table button` bằng selector dành riêng nút mở ô chỉnh sửa. Nút thao tác trang, nút thao tác dòng và nút chọn ứng viên có style riêng. Input/select khi chỉnh sửa phải có kích thước, font và focus thống nhất.

Các giá trị kích thước dưới đây là đề xuất thiết kế cho OCR. Khi triển khai cần đối chiếu trực quan với modal/footer hiện có để chốt đồng bộ.

## 3. Danh sách nút và phân cấp

| Thao tác | Nhãn hiển thị | Kiểu và vị trí |
|---|---|---|
| Mở/ẩn bản gốc | Mở PDF gốc / Đóng PDF | Nút outline, icon Columns2, ở thanh trên panel. Giữ aria-expanded và liên kết aria-controls. |
| OCR trang chọn | Nhận dạng trang / Nhận dạng lại | Nút outline, icon ScanText hoặc RotateCw. Số trang hiển thị qua bộ chọn trang liền kề. Tên truy cập đầy đủ phải có số trang. |
| OCR nhiều trang | Nhận dạng các trang cần kiểm tra | Nút outline. Chỉ xuất hiện khi có nhiều trang phù hợp. |
| Hủy tác vụ đang chạy | Hủy OCR | Nút outline trung tính, icon Square, đặt cạnh tiến độ. Phân biệt với nút đóng/hủy cửa sổ nhập bằng nhãn đầy đủ. |
| Thêm hàng | Thêm dòng | Nút outline có Plus, cùng nhóm thao tác trang. Tên truy cập có trang đích. |
| Xác nhận trang có hàng | Xác nhận trang | Nút outline có Check. Trạng thái đã xác nhận hiển thị bằng chữ/badge. |
| Xác nhận trang trống | Trang không có hàng | Nút outline. Chỉ dùng trong trạng thái hiện hành cho phép xác nhận trang trống. |
| Duyệt chênh lệch tổng | Đã kiểm tra chênh lệch | Nút outline đặt ngay khối hiển thị hai tổng. Giá trị tiền hiển thị ở phần thông tin bên cạnh. |
| Sửa giá trị | Giá trị của ô hoặc — | Nút mở editor dạng phẳng, căn trái, phủ vùng nội dung ô. Có aria-label gồm tên trường và dòng. |
| Chọn cách đọc khác/model gợi ý | Chuỗi ứng viên | Nút gợi ý nhỏ, nền nhạt, viền indigo. Nhãn nhóm “Cách đọc khác” hoặc “Model theo hãng” nằm ngoài nút. Tên truy cập nêu chọn giá trị nào, trường nào và dòng nào. |
| Bỏ dòng | Bỏ dòng | Nút danger dạng nhẹ, icon Trash2, đặt tại cột thao tác. |
| Lưu chứng từ | Theo nhãn Contract/Invoice hiện có | Nút primary ở footer cửa sổ nhập. Trong khu vực OCR, dùng outline cho các thao tác hỗ trợ để giữ phân cấp với Lưu. |

Icon lấy từ lucide-react đang có. Icon trang trí dùng aria-hidden, kích thước 16px, không co khi nhãn xuống dòng. Mọi nút trong form có type="button", ngoại trừ nút submit được thiết kế cho hành vi lưu.

## 4. Kích thước và trạng thái tương tác

Nút thao tác ngoài bảng cao tối thiểu 40px, padding ngang 14–18px. Khoảng cách các nút tối thiểu 8px. Nút trong bảng cao tối thiểu 32px với chuột. Khi thiết bị có con trỏ thô, vùng bấm cao tối thiểu 44px, gồm cả mở editor và chọn gợi ý. Nhãn dài được xuống dòng, giữ chiều cao tự động và căn giữa icon–chữ.

| Trạng thái | Yêu cầu hiển thị và hành vi |
|---|---|
| Default | Màu và viền theo vai trò. Nút thao tác dùng cursor pointer. Ô chỉnh sửa dùng cursor pointer khi chưa mở editor, khi nhập dùng con trỏ văn bản. |
| Hover nút phụ | Nền trắng hoặc slate nhạt, viền đậm hơn, chữ rõ. Áp dụng khi thiết bị hỗ trợ hover và nút đang enabled. |
| Hover nút primary | Gradient indigo đậm hơn theo template. Trong toolbar/bảng OCR, ưu tiên thay màu/viền để vị trí ô ổn định khi rê chuột. |
| Hover Bỏ dòng | Nền đỏ nhạt, chữ và viền đỏ. Tách khỏi hover xanh của ô chỉnh sửa. |
| Hover ứng viên | Nền indigo nhạt hơn trạng thái thường, viền indigo đậm hơn. Giữ nguyên nội dung model/serial và vị trí nút. |
| Focus bàn phím | Focus-visible có vòng 2px và offset 2px theo màu chủ đạo. Trong ô bảng, chọn offset phù hợp để vòng focus không bị vùng cuộn cắt mất. Enter/Space kích hoạt nút. |
| Active | Có phản hồi màu/nền khi nhấn, bố cục ổn định. Hiệu ứng của template phải được kiểm tra trong bảng và toolbar chật. |
| Disabled | Giảm tương phản vừa đủ để vẫn đọc được nhãn, cursor not-allowed. Disabled không chạy hover/active transform hoặc đổi màu như nút enabled. Lý do khóa hiển thị ở vùng trạng thái hoặc lỗi liên quan. |
| Loading | Hiển thị spinner và nhãn rõ, giữ vùng nút ổn định. Vùng đang xử lý có aria-busy, thông báo tiến độ dùng role=status. Chặn bấm lặp tác vụ cùng lúc. |
| Lỗi và thử lại | Lỗi xuất hiện cạnh nhóm thao tác có liên quan. Nút thử lại dùng cùng hình thức với nhận dạng lại. Dữ liệu đã xử lý và phần sửa tay tiếp tục hiển thị theo cơ chế hiện có. |

Transition chỉ áp dụng thuộc tính màu, nền, viền và shadow, khoảng 150–200ms. Khi prefers-reduced-motion được bật, loại bỏ chuyển động không cần thiết. Hover được giới hạn bằng điều kiện hover:hover và enabled. Kiểm tra ảnh hưởng của cả CSS global, sbm-btn và CSS OCR để tránh trạng thái disabled vẫn nổi lên khi rê chuột.

## 5. Trạng thái xử lý và bàn phím

- Khi OCR chạy, nhóm thêm/bỏ dòng, đổi ứng viên, xác nhận, nhận dạng lại và lưu khóa theo cơ chế bảo vệ bản nháp. Hủy OCR vẫn bấm được đến khi việc hủy đã được yêu cầu. Sau khi yêu cầu hủy, đổi nhãn “Đang hủy…” và chặn bấm lặp cho đến khi tác vụ kết thúc.
- Mở/đóng khung PDF chỉ thay phần xem. Người dùng vẫn xem được tiến độ và có thể hủy OCR khi khung PDF đang ẩn.
- Nếu ô đang nhập lỗi, giữ ô lỗi trong vùng nhìn thấy. Hiện lỗi bằng chữ, gắn aria-invalid và aria-describedby. Phím Enter áp dụng, Escape hủy lần nhập theo hành vi editor hiện có.
- Chọn gợi ý mở editor với ứng viên được chọn. Focus chuyển vào editor. Khi áp dụng hoặc hủy, trả focus về ô tương ứng. Giá gợi ý vẫn dùng bộ chuyển đổi tiền tệ hiện hành.
- Tab đi theo thứ tự hiển thị từ điều khiển PDF, thao tác trang, bảng rồi footer. Sau khi bỏ dòng, đưa focus tới thao tác dòng kế tiếp hoặc nút Thêm dòng nếu bảng đã hết hàng.
- Các trạng thái cần kiểm tra, lỗi và đã xác nhận có chữ đi kèm màu. Thông tin quan trọng và cách dùng được hiển thị trực tiếp hoặc qua mô tả truy cập, kể cả trên thiết bị cảm ứng.

## 6. Responsive theo vùng nội dung thực tế

Độ rộng panel bên trái thay đổi cả khi màn hình lớn do mở PDF hoặc sidebar. Chọn bố cục toolbar theo chiều rộng vùng chứa, dùng container query hoặc flex-wrap tương đương. Breakpoint viewport là lớp dự phòng.

| Điều kiện | Bố cục đề xuất |
|---|---|
| Màn hình từ 1200px và mỗi cột có tối thiểu khoảng 480px | Bảng và PDF nằm ngang, mỗi bên có vùng cuộn riêng. Toolbar được wrap theo độ rộng thực tế của cột trái. |
| Không đủ chỗ cho hai cột | Xếp dọc, thông tin trích xuất trước, PDF bên dưới. Có nút Đóng PDF ngay khu vực xem để người dùng thu gọn sau khi đối chiếu. |
| Toolbar rộng từ 640px | Bộ chọn trang và các nhóm thao tác trên cùng hàng khi đủ chỗ, xuống hàng theo nhóm. Tiến độ/cảnh báo nằm ở hàng riêng. |
| Toolbar rộng 400–639px | Bộ chọn trang chiếm một hàng. Các nút chia tối đa hai cột với độ rộng bằng nhau, nhãn xuống dòng khi cần. |
| Toolbar dưới 400px | Nút thao tác xếp một cột, chiếm đủ chiều rộng, nhãn đầy đủ. Bộ chọn trang và trường tiêu đề có min-width 0. |
| Thiết bị cảm ứng | Vùng bấm tối thiểu 44px. Mọi thao tác hiển thị được ở trạng thái thường. Kiểm tra xoay màn hình và bàn phím ảo khi sửa ô. |

Chỉ bảng dữ liệu có thể cuộn ngang trong vùng riêng. Thanh thao tác, cảnh báo, footer và trang bên ngoài không được tràn ngang. Tách wrapper cuộn của bảng khỏi toolbar, vì wrapper hiện tại đang bao cả hai.

Nội dung model/serial dài có thể xuống dòng để đọc đủ và sao chép đúng. Tránh giới hạn chiều rộng cứng làm nút gợi ý đẩy rộng cả trang. Giữ dấu, chữ hoa/thường và số 0 đầu khi hiển thị.

Trên bố cục xếp dọc, khung PDF cao đề xuất 50–65dvh với chiều cao tối thiểu phù hợp thiết bị. Dùng dvh kết hợp khả năng cuộn để footer và nút hủy vẫn tiếp cận được trên màn hình thấp. Khung PDF dùng trình đọc sẵn của trình duyệt. Nếu trình duyệt không hiển thị iframe, cung cấp thao tác mở PDF bằng blob URL trong tab trình duyệt, tiếp tục quản lý vòng đời URL trong phiên import.

Footer dùng bố cục hiện hành của cửa sổ nhập. Khi cần sticky, bảo đảm không che dòng cuối bảng, ô đang nhập hoặc thông báo lỗi, có padding-bottom và safe-area cho thiết bị di động.

## 7. Điểm triển khai

Tất cả đường dẫn dưới đây tính từ `frontend/pianobeauty-web/`.

| Thứ tự | File | Công việc |
|---|---|---|
| 1 | `src/components/admin/ImportPianoReview.jsx` | Gán vai trò/class cho từng nút, tách toolbar khỏi wrapper bảng, tổ chức tiến độ/cảnh báo, nhãn và quản lý focus. |
| 2 | `src/components/admin/ImportPdfPanel.css` | Selector theo loại nút, đầy đủ hover/focus/active/disabled/loading, responsive theo panel và bố cục dọc. |
| 3 | `src/components/admin/ImportPdfPanel.jsx` | Điều khiển đóng ở khung PDF khi xếp dọc, fallback xem PDF, thuộc tính truy cập và vòng đời blob URL nếu thêm tab xem. |
| 4 | `src/components/admin/SalesContractManagement.jsx`, `InvoiceManagement.jsx` | Kiểm tra footer, disable của nút Lưu và cả ba điểm nhập dùng chung component. Chỉ sửa điểm gọi nếu cần cho bố cục hoặc truyền trạng thái. |
| 5 | `src/pages/admin/SupplierBatchManagement.css`, `src/components/admin/SalesContractManagement.css`, `InvoiceManagement.css`, `src/index.css` | Đối chiếu CSS đang kế thừa. Ghi rõ quy tắc gây xung đột và đặt override trong phạm vi OCR khi cần. |

Kiểm tra component dùng chung trước khi tạo component mới. Tài liệu này yêu cầu chỉnh giao diện và phản hồi tương tác của các hành động đang có. Thuật toán OCR và quy tắc xác nhận chứng từ được tham chiếu từ hai spec liên quan.

## 8. Nghiệm thu

1. Chụp cùng một bản nháp trên ba điểm nhập. Mọi nút OCR có icon, font, radius, padding và màu theo vai trò trong mục 2–3. Nút Bỏ dòng và ứng viên không mang cursor hoặc hover của ô chỉnh sửa.
2. Kiểm tra lần lượt default, hover, focus-visible, active, disabled và loading. Hover không làm thay đổi chiều rộng, nhảy dòng hoặc tràn panel. Disabled không có phản hồi như nút enabled. Bàn phím dùng được từ đầu đến cuối luồng.
3. Kiểm tra viewport 1440, 1280, 1024, 768, 390 và 320px. Chạy cả mở và đóng PDF, sidebar mở và thu gọn. Kiểm tra thêm viewport thấp, landscape và zoom trình duyệt 200%. Dòng cuối và footer luôn tiếp cận được.
4. Với mỗi kích thước, mở editor ở cột cuối, sửa giá trị dài, chọn model gợi ý, chọn cách đọc khác và hủy lần sửa. Toolbar và trang không cuộn ngang, bảng cuộn được khi cần. Vòng focus nhìn thấy đủ.
5. Chạy OCR, hủy giữa chừng, thử lại sau lỗi, đổi file và lỗi lưu. Nhãn, spinner, nút hủy và khóa thao tác khớp đúng trạng thái, kết quả đã sửa tay được giữ theo cơ chế import.
6. Dùng hai bản scan EP-260919 và EP-260926 để kiểm tra trường hợp nhiều cảnh báo/gợi ý, serial dài, số lượng trống, giá 0 và tổng lệch. Bản PDF native kiểm tra trạng thái ít thao tác OCR.
7. Build và ESLint của các file sửa phải đạt. Báo cáo bàn giao có ảnh trước/sau desktop/mobile, ảnh hover/focus/disabled, các kích thước đã kiểm tra và vấn đề còn lại nếu có.
