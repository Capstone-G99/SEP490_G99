# Nhập mật khẩu khi mở PDF hợp đồng và hóa đơn

**Trạng thái đã triển khai, chờ kiểm tra giao diện với file có mật khẩu.** Áp dụng cho nhập Sales Contract, nhập Commercial Invoice trực tiếp và nhập Invoice từ một Contract đã chọn.

Người dùng có mật khẩu mở tài liệu có thể sử dụng ngay file nhà cung cấp gửi. Ứng dụng hỏi mật khẩu tại bước mở PDF, trước khi phân tích lớp chữ hoặc chạy OCR. File đã mở tiếp tục qua bước rà soát, sửa và xác nhận chứng từ của luồng nhập tương ứng.

## 1. Luồng người dùng

| Tình huống | Hành vi cần đạt |
|---|---|
| Chọn file | Áp dụng các kiểm tra file và ngữ cảnh Contract hiện có. Thử mở PDF cục bộ. Nếu đọc được ngay, chuyển thẳng tới phân tích trang, kể cả khi tài liệu có thiết lập bảo vệ nhưng cho phép mở với mật khẩu rỗng. |
| PDF yêu cầu mật khẩu mở | Hiển thị panel **Nhập mật khẩu PDF** ngay trong cửa sổ nhập, kèm tên file và hướng dẫn “Nhập mật khẩu mở tài liệu để tiếp tục trích xuất.” Tạm dừng trạng thái đang đọc. Chưa tạo bản nháp từ file đang khóa, chưa chạy OCR, chưa cho lưu. |
| Nhập và gửi | Ô **Mật khẩu PDF** che ký tự. Nút chính **Mở PDF** hoặc Enter gửi nguyên văn chuỗi, kể cả khoảng trắng đầu/cuối. Khóa gửi khi ô rỗng hoặc đang kiểm tra. Trong khi chờ, hiển thị **Đang mở PDF…** và vẫn cho hủy. |
| Mật khẩu sai | Giữ panel và file đang chọn. Hiển thị lỗi cạnh ô “Mật khẩu chưa đúng. Vui lòng nhập lại.” Xóa giá trị vừa gửi, đưa focus về ô và cho thử lại ngay. |
| Mật khẩu đúng | Đóng panel, tiếp tục chính lần nhập đang chờ. PDF có lớp chữ được đọc bằng luồng hiện hành. Trang scan hoặc trang thiếu chữ đi theo quy tắc OCR và rà soát của từng màn hình. Giữ Contract liên kết khi nhập Invoice từ Contract. |
| Hủy hoặc nhấn Esc ở panel | Hủy lần mở file, đóng panel và trả focus về điều khiển chọn file trong cửa sổ nhập. Cho chọn lại cùng file hoặc file khác. |
| File hỏng hoặc kiểu mã hóa không đọc được | Kết thúc lần mở và hiển thị lỗi cấp tài liệu cùng thao tác chọn lại file. Chỉ báo sai mật khẩu khi bộ đọc xác định mật khẩu sai. |

## 2. Panel và đối chiếu bản gốc

- Panel dùng kiểu nút chính, nút phụ, hover, focus-visible và disabled trong [đặc tả giao diện OCR](inbound-ocr-ui.md). Khi xuất hiện, đặt focus vào ô mật khẩu. Liên kết lỗi với ô nhập để trình đọc màn hình thông báo. Khi panel hoạt động, các điều khiển bên dưới không nhận focus. Ở chiều rộng 320px, tên file dài xuống dòng và hai nút **Mở PDF**, **Hủy** vẫn nằm trong vùng nhìn thấy.
- **Mở PDF gốc** tiếp tục hiển thị bản gốc cạnh bảng chỉnh sửa. Trình đọc mặc định trong khung hoặc tab mới mở một bản độc lập từ file gốc và có thể hỏi lại mật khẩu. Với file đã yêu cầu mật khẩu, hiển thị chú thích cạnh thao tác mở bản gốc “Trình đọc của trình duyệt có thể yêu cầu nhập lại mật khẩu.” Đóng hoặc hủy ở trình đọc này giữ nguyên dữ liệu đang sửa. Trong cùng phiên nhập, đổi trang hay chạy lại OCR sử dụng tài liệu ứng dụng đã mở.

## 3. Kế hoạch triển khai

Các đường dẫn dưới đây tính từ `frontend/pianobeauty-web/src/`.

1. **Mở tài liệu và xử lý yêu cầu mật khẩu.** Trong `services/pdfOcrBatchProcessor.js`, mở rộng `createPdfSession(file)` để nối `loadingTask.onPassword` của PDF.js ngay khi tạo tác vụ. Ánh xạ `NEED_PASSWORD` và `INCORRECT_PASSWORD` thành hai trạng thái panel. Chuyển lần gửi hợp lệ cho callback `updatePassword` của yêu cầu hiện tại rồi chờ kết quả từ cùng tác vụ. Trong `services/pdfImportReview.js`, thay hành vi buộc chọn bản đã mở khóa ở đường nhập tương tác. Giữ thông báo có thể xử lý được cho caller không cung cấp giao diện nhập mật khẩu.
2. **Nối panel vào cả ba điểm nhập.** Dùng một component panel chung tại bước chọn file của `components/admin/SalesContractManagement.jsx` và `components/admin/InvoiceManagement.jsx`. Sales Contract đã sở hữu phiên PDF. Hai điểm nhập Invoice cần truyền cùng phiên từ `invoiceService.parsePdf` tới OCR. Trong `components/admin/ImportPianoReview.jsx` và `services/pdfImportReview.js`, rà lại các nhánh đang dùng sự hiện diện của `session` để bật tự động OCR hoặc xác nhận khi lưu. Tách các lựa chọn nghiệp vụ này khỏi việc giữ tài liệu mở để Invoice giữ hành vi hiện tại.
3. **Quản lý vòng đời.** Mỗi lần chọn file sở hữu một phiên riêng. Khi hủy, thay file, đóng cửa sổ nhập hoặc rời màn hình, hủy tác vụ đang chờ, giải phóng tài liệu và bỏ callback của phiên cũ. Phản hồi đến muộn từ file A không được mở panel hay cập nhật bản nháp của file B. Hủy do người dùng không sinh thông báo file hỏng. Khi lưu thành công, kết thúc phiên.
4. **Giữ dữ liệu cục bộ.** Chỉ dùng mật khẩu trong bộ nhớ để đáp ứng yêu cầu mở tài liệu, xóa giá trị khỏi state của panel sau khi gửi hoặc hủy. File gốc và mật khẩu không được đưa vào API, storage trình duyệt, URL, log, telemetry hay payload lưu chứng từ. Trong `components/admin/ImportPdfPanel.jsx`, tiếp tục dùng blob URL của file gốc và thu hồi khi đóng hoặc thay file.

## 4. Tiêu chí nghiệm thu

| Ca kiểm tra | Kết quả mong đợi |
|---|---|
| PDF có lớp chữ được khóa, ở cả ba điểm nhập | Sai rồi đúng cho phép tiếp tục ngay trên cùng file. Header và danh sách đàn khớp bản cùng nội dung, cùng cấu hình trích xuất, dùng làm đối chứng. Invoice từ Contract giữ đúng liên kết. |
| PDF scan nhiều trang hoặc PDF gồm cả trang chữ và trang scan | Chỉ hỏi một lần sau khi nhập đúng trong ứng dụng. Phân loại đúng như bản đối chứng. OCR theo trang, theo lô và nhận dạng lại dùng phiên đã mở. |
| PDF mở trực tiếp được, PDF hỏng | File mở được tiếp tục ngay. File hỏng hiển thị lỗi định dạng. Cả hai trường hợp đều không hiện panel mật khẩu. |
| Gửi hai lần, hủy khi chờ, đổi A sang B hoặc tải lại trang | Mỗi lượt gửi chỉ được xử lý một lần. Phiên cũ không cập nhật màn hình mới. Sau tải lại, người dùng chọn lại file và nhập lại mật khẩu khi được yêu cầu. |
| Đối chiếu và lưu | Mở/đóng bản gốc hoặc tab mới vẫn giữ các ô đã sửa. Chỉ gửi dữ liệu nghiệp vụ sau khi người dùng xác nhận lưu. Kiểm tra request, storage, URL và log để xác nhận file cùng mật khẩu không bị ghi lại bởi ứng dụng. |
| Bàn phím và thiết bị nhỏ | Đi hết luồng bằng Tab, Enter và Esc. Lỗi sai mật khẩu được đọc khi xuất hiện. Nhãn, thông báo và nút vẫn thao tác được ở chiều rộng 320px. |

Khi triển khai, bổ sung kiểm thử callback yêu cầu/sai/hủy ở tầng phiên, cập nhật ca `PasswordException` trong `services/invoiceService.test.js` và chạy thử giao diện bằng PDF mẫu tổng hợp có mật khẩu. Dùng bản có lớp chữ và bản scan với bản đối chứng tương ứng để kiểm tra kết quả sau mở khóa.
