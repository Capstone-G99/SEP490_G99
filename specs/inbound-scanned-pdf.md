# Nhập Sales Contract và Commercial Invoice từ PDF scan

**Trạng thái: Đặc tả cho triển khai.** Áp dụng cho nhập Sales Contract, nhập Commercial Invoice trực tiếp và nhập Invoice từ Contract. Mục tiêu là nhân viên phát hiện được trang hoặc dòng bị bỏ sót, sửa đúng thông tin đàn và đối chiếu trước khi lưu. Tệp gốc chỉ tồn tại trong phiên import trên trình duyệt.

## Điểm bắt đầu

Hai hàm `parsePdf(file)` hiện đọc lớp chữ bằng PDF.js, gộp các dòng của mọi trang rồi mới phân tích chứng từ. Cả hai báo lỗi khi toàn bộ file không có chữ. Contract báo lỗi nếu không tìm được dòng hàng. Invoice có thể trả về danh sách rỗng và tổng bằng 0 khi chỉ đọc được tiêu đề. File gốc hiện được gắn vào panel sau khi parse thành công. Đặc tả này thay đổi bước đọc và rà soát trước khi lưu.

## Luồng người dùng

1. Người dùng chọn file theo quy tắc tên file, định dạng và liên kết hợp đồng hiện hành. Khi PDF mở được, panel cho **Mở PDF gốc** ngay cả khi chưa trích được dòng nào. PDF hỏng có thông báo riêng và cho chọn lại file. Với PDF yêu cầu mật khẩu, xử lý theo [đặc tả panel nhập mật khẩu](inbound-pdf-password.md).
2. Hệ thống đánh giá **từng trang**. Trang có bảng và lớp chữ đọc được tiếp tục dùng bộ tách cột hiện tại. Trang có ảnh nhưng không đọc được bảng, trang chỉ đọc được tiêu đề bảng, hoặc trang có dấu hiệu mất dòng được đưa vào danh sách cần rà soát. Áp dụng cả với scan đã có lớp OCR ẩn. Sự hiện diện của số trang, tên nhà cung cấp hay một dòng hàng hợp lệ chưa đủ kết luận toàn bộ chứng từ đã đọc xong.
3. Panel hiển thị tiến độ và số trang cụ thể, ví dụ **“Đã đọc trang 1 và 3. Trang 2 cần kiểm tra.”** Với trang chưa xác định, người dùng mở bản gốc, chọn **Nhận dạng trang**, **Nhập dòng thủ công** hoặc **Trang không có hàng**. Lựa chọn cuối dùng cho trang chữ ký, điều khoản hoặc trang trắng sau khi đã xem. Một trang có cả chữ và bảng ảnh cũng đi được qua luồng này.
4. Sau OCR, bên trái hiển thị bảng **Thông tin trích xuất · Chọn ô để sửa**; bên phải hiển thị đúng file gốc. Từng dòng cho biết trang nguồn. Các ô đọc mờ, thiếu, mâu thuẫn hoặc khó phân biệt được đánh dấu **Cần kiểm tra**. Người dùng được sửa cả ô hệ thống đánh giá là khớp; Enter áp dụng, Esc hủy lần sửa. Đóng/mở PDF giữ bản nháp.
Bảng trích xuất dùng chung dữ liệu của toàn bộ tài liệu, gồm cả trang có lớp chữ và trang OCR, theo thứ tự trang nguồn rồi thứ tự dòng. STT liên tục từ 1 và phân trang 10/20/50 dòng trên toàn bộ danh sách. Bộ chọn trang PDF phục vụ đối chiếu, nhận dạng lại và xác nhận trang. Khi đổi trang PDF, danh sách trong bảng vẫn giữ đầy đủ. Chọn sửa một dòng chuyển bản gốc tới trang nguồn của dòng đó. Thêm hoặc bỏ dòng cập nhật đúng trang nguồn, tổng chứng từ và vị trí phân trang của bảng chung.

5. Người dùng thêm dòng bị bỏ sót trên đúng trang, bỏ dòng OCR đọc trùng và xác nhận đã rà soát trang. Khi sửa số lượng hoặc giá, tính lại tổng. Khi sửa Invoice, chạy lại đối chiếu với Contract đã chọn. Giá trị tham chiếu từ Contract chỉ dùng để so sánh. Ví dụ, OCR đọc serial `0O172` còn Contract ghi `00172`; hiển thị cả hai để người dùng kiểm tra ký tự trên PDF.
6. **Lưu** gửi bản nháp đã rà soát qua luồng nghiệp vụ hiện hành. Lỗi lưu giữ bản nháp để thử lại. Hủy phiên hoặc thay file giải phóng tài nguyên của file cũ. Tải lại trang yêu cầu chọn lại file.

## Dữ liệu và điều kiện lưu

### Thông tin đầu chứng từ từ ảnh

Khi OCR trang 1, đọc thêm ngày chứng từ, bên bán, bên mua và tiền tệ từ vùng đầu trang cùng tiêu đề cột giá. Kết quả được điền vào các ô còn trống trong khu vực rà soát PDF theo trang. Ngày hợp lệ chuyển sang dạng ngày của biểu mẫu. Thiếu chữ hoặc tiền tệ xung đột thì giữ ô trống để người dùng nhập. Phân biệt ngày chứng từ và ngày giao hàng bằng nhãn trên ảnh.

Các trường vẫn sửa được sau OCR. Khi nhận dạng lại, giữ dữ liệu đã sửa tay, kể cả khi người dùng chủ động xóa giá trị. Các ô đã có dữ liệu từ lớp chữ được bảo toàn. Kết quả OCR và phần chữ dùng đối chiếu chỉ nằm trong metadata của phiên nhập. Contract và Invoice dùng chung bộ nhận dạng, với ngày được đưa vào trường tương ứng của từng loại chứng từ.

| Đối tượng trong phiên | Thông tin và quy tắc |
|---|---|
| Trang | Giữ số trang gốc từ 1, kết quả đọc lớp chữ, trạng thái đang đọc / cần kiểm tra / đã rà soát / đã xác nhận không có hàng. Phân biệt trang chưa xử lý với trang đã xem và không có sản phẩm. |
| Dòng và ô | Mỗi dòng có định danh ổn định trong phiên, trang nguồn và phương thức đọc (lớp chữ, OCR hoặc nhập tay). Giữ giá trị nhận dạng và giá trị người dùng đã sửa riêng khi cần đối chiếu. Các từ OCR có tọa độ để gán đúng cột; ô trống giữa hàng vẫn giữ vị trí. |
| Serial, số lượng, giá | Serial là chuỗi và giữ số 0 đầu. Số lượng phải là số nguyên dương. Đơn giá phải là số không âm; giá 0 in rõ trên chứng từ là hợp lệ. Giá trị chưa đọc được phải phân biệt với 0. Khi dùng kết quả OCR, không suy ra serial, số lượng hay đơn giá từ dữ liệu mẫu hoặc từ Contract. |
| Tổng ghi trên PDF | Nếu đọc được tổng in trên chứng từ, so với tổng tính từ các dòng theo cùng đơn vị, loại hàng và tiền tệ. Nếu lệch, hiển thị hai giá trị và yêu cầu rà lại. Thiếu tổng in sẵn không cản việc rà soát thủ công. Sai lệch Invoice so với Contract vẫn được xử lý theo nghiệp vụ đối chiếu hiện hành. |
| Cho phép lưu | Có ít nhất một dòng hàng hợp lệ, không còn trang hàng hóa chưa xử lý, lỗi số lượng/giá hoặc ô bắt buộc đang chờ kiểm tra. Trang OCR cần người dùng xác nhận đã đối chiếu với bản gốc. Mỗi lý do chặn lưu phải chỉ được trang, dòng hoặc ô cần xử lý. Tiếp tục áp dụng validation nghiệp vụ riêng của từng loại chứng từ. |

## Ranh giới kỹ thuật

- Dùng chung bước đọc trang trước hai bộ phân tích Contract và Invoice. Giữ số trang đến khi tạo bản nháp. Một trang lỗi không làm mất các trang đã đọc tốt. Nếu không đủ bằng chứng để phân loại, đưa trang vào danh sách rà soát.
- Với trang cần OCR, dùng PDF.js render ra canvas, nhận dạng bằng Tesseract.js trong Web Worker và lấy kết quả theo từ kèm tọa độ. Chuẩn hóa tỷ lệ, chiều trục Y và góc xoay trước khi ghép từ vào chín cột hiện hành. Cần nhận được cả tiêu đề cột có nhiều từ. Không ghép chữ của toàn trang thành một chuỗi rồi đoán vị trí các trường.
- Chỉ tải bộ OCR khi cần. Xử lý từng trang, hiển thị tiến độ, cho hủy và thử lại trang lỗi. Khi chạy lại OCR, giữ các sửa đổi thủ công và tránh thêm lại một dòng hai lần. Kết quả trả về muộn của phiên cũ không được ghi vào file mới.
- PDF, ảnh trang và văn bản OCR thô ở trong bộ nhớ của trình duyệt. Không gửi chúng đến API, dịch vụ OCR bên ngoài hoặc ghi vào storage. Worker và dữ liệu ngôn ngữ có thể được phục vụ như tài nguyên tĩnh của ứng dụng. Giải phóng canvas, worker và blob URL khi kết thúc. Khi lưu chỉ gửi dữ liệu nghiệp vụ qua [hợp đồng API hiện hành](api-contracts.md#invoice-receiving-workflow).

## Kế hoạch triển khai

Ba màn nhập dùng chung panel rà soát. Người dùng có thể nhận dạng trang đang chọn hoặc toàn bộ các trang còn cần kiểm tra. OCR mở PDF bên cạnh bảng chỉnh sửa và cập nhật bản nháp sau từng trang. Hủy giữa chừng giữ các trang đã xong. Nhận dạng lại giữ các dòng đã sửa hoặc nhập tay và ghi nhớ dòng đã bỏ trong phiên. Sau OCR, người dùng xác nhận từng trang trước khi lưu. Invoice tính lại đối chiếu với Contract sau mỗi lần cập nhật.

| Giai đoạn | Vị trí chính, tính từ frontend/pianobeauty-web/src | Kết quả bàn giao |
|---|---|---|
| 1. Đọc theo trang và rà thủ công | `services/salesContractService.js`, `services/invoiceService.js`, `services/salesContractPdfText.js`; hai màn import trong `components/admin` | Tách kết quả theo trang, mở được bản gốc khi parser không đọc được bảng, thêm/bỏ dòng thủ công và chặn lưu rỗng. Giai đoạn này dùng được khi chưa cài OCR. |
| 2. Thử nghiệm OCR cục bộ | Bộ đọc trang dùng chung, worker OCR và bộ tách cột | Đo trên Contract và Invoice đã có đáp án thủ công. Ghi số dòng thiếu/thừa, tỷ lệ serial khớp chính xác, số ô sai số lượng/giá và thời gian mỗi trang trên máy thử. Dùng kết quả để chọn độ phân giải render, ngôn ngữ và ngưỡng cảnh báo; chưa ấn định ngưỡng khi chưa có số đo. |
| 3. Hoàn thiện ba đường nhập | `components/admin/SalesContractManagement.jsx`, `InvoiceManagement.jsx`, `ImportPdfPanel.jsx`, `ImportPianoReview.jsx`, `services/importItemDraft.js` | Kết nối trạng thái trang, thao tác OCR/thử lại, xác nhận rà soát và điều kiện lưu; kiểm tra bảng chỉnh sửa còn nhìn thấy và thao tác được khi mở PDF. |

## Kết quả thử nghiệm giai đoạn 2

Chạy frontend ở chế độ dev và mở `/scripts/ocr-benchmark.html`. Chọn **Chạy bộ mẫu Contract và Invoice** để lặp lại phép đo, hoặc chọn PDF và số trang để thử chứng từ tại máy. Trang thử nghiệm hiển thị kết quả trong bộ nhớ. Worker, WASM và dữ liệu tiếng Anh đều tải từ cùng máy chủ với frontend.

Phép đo dùng Chrome headless trên máy phát triển, gồm bốn PDF chỉ có ảnh với đáp án định trước. Hai mẫu kiểm tra năm dòng với serial có số 0 đầu, năm trống và giá 0. Hai mẫu còn lại dựng lại tiêu đề và ba dòng đầu của mỗi chứng từ EP-261003 từ tọa độ trong bộ fixture. Chưa đo trên giấy scan thực tế bị nghiêng, nhòe hoặc nén mạnh.

| Mẫu | Số dòng chuẩn | Dòng thiếu / thừa ở 216 DPI | Serial đúng | Ô sai số lượng / giá | Giây mỗi trang ở 144 / 216 / 300 DPI |
|---|---:|---|---|---|---|
| Sales Contract | 2 | 0 / 0 | 2/2 | 0 / 0 | 1,28 / 1,08 / 1,35 |
| Commercial Invoice | 3 | 0 / 0 | 2/3 | 0 / 0 | 1,25 / 1,22 / 1,48 |
| Contract EP-261003 | 3 | 0 / 0 | 3/3 | 0 / 0 | 2,23 / 2,54 / 2,67 |
| Invoice EP-261003 | 3 | 0 / 0 | 3/3 | 0 / 0 | 2,08 / 1,36 / 2,49 |

Ba độ phân giải cho cùng số dòng và số ô đúng. Chọn mặc định 216 DPI vì có tổng thời gian thấp nhất trong lượt đo này. Chọn mô hình tiếng Anh theo ngôn ngữ tiêu đề và bảng của bộ mẫu. Đọc theo khối trước, khi chưa tìm thấy dòng thì đọc lại tiêu đề ở chế độ chữ thưa và ghép với phần thân ở cùng góc xoay. Bảng lưu chữ gốc và điểm tin cậy từng ô. Serial `0O172` bị đọc thành `00172` với điểm 95/100 ở 216 DPI. Mọi serial, số lượng và giá OCR được đánh dấu để đối chiếu; chưa dùng ngưỡng điểm để tự động chấp nhận ô.

### Đối chiếu bổ sung trên Sales Contract 200007

Trang thử nghiệm có hai chế độ: chọn một trang hoặc **Nhận dạng toàn bộ PDF**. Chế độ toàn bộ mở tài liệu một lần và xử lý tuần tự với cùng worker OCR. Kết quả chứa tổng số dòng, danh sách trang cần rà soát và các dòng theo từng trang nguồn. Trang không đọc được bảng có cảnh báo riêng. Các trang sau vẫn được xử lý; số thứ tự dòng được giữ như trên bản gốc.

Ở 216 DPI, đối chiếu 9 cột trên 10 dòng của bảng có khung với bản gốc cho kết quả 90/90 ô khớp. Hai lỗi của lượt đọc cột là model dòng 2 và xuất xứ dòng 3. Đọc riêng từng ô trên ảnh render ở kích thước scan gốc nhận được `CN370GPMB` và `CHN`. Khi hai lượt khác nhau, bản thử chọn lượt đọc riêng nếu điểm đạt ít nhất 80 và cao hơn lượt đọc cột. Ví dụ lượt đọc riêng sai `CN338` có điểm 65 nên hệ thống giữ `CN33B`. Hai cách đọc đều được giữ trong phiên để rà soát. Ngưỡng này dùng để chọn giá trị gợi ý cho model và xuất xứ trên bảng có khung; người dùng vẫn cần đối chiếu với PDF.

## Tiêu chí nghiệm thu

| Ca thử | Kết quả phải quan sát được |
|---|---|
| PDF có chữ, gồm bản scan có lớp chữ tốt | Đọc đúng các dòng như trước; không khởi động OCR cho trang đã đọc tốt. |
| Scan ảnh toàn bộ | Mở được bản gốc, chỉ rõ trang cần đọc, cho chọn OCR hoặc nhập tay. Chưa có dòng hợp lệ thì nút Lưu bị chặn và có lý do. |
| Trang 1 và 3 có chữ, trang 2 là bảng ảnh | Trang 2 xuất hiện trong danh sách rà soát; sau xử lý, mỗi dòng xuất hiện một lần đúng thứ tự trang. |
| Trang có tiêu đề dạng chữ nhưng thân bảng dạng ảnh | Không cho lưu Invoice rỗng hoặc âm thầm hoàn tất khi mới đọc được một phần bảng. |
| Trang chữ ký hoặc điều khoản | Người dùng xác nhận không có hàng rồi tiếp tục với các trang còn lại; không tạo dòng hàng giả. |
| Scan mờ hoặc xoay, thiếu năm, serial có số 0 đầu, đơn giá 0 | Ô nghi ngờ được chỉ ra; cột trống không làm lệch serial, số lượng hay giá. Sửa ô trong panel giữ PDF mở; lưu rồi mở lại thấy giá trị đã xác nhận. |
| OCR thiếu hoặc lặp dòng | Thêm/bỏ dòng cập nhật tổng và đối chiếu; OCR lại trang không nhân đôi dòng hoặc ghi đè phần đã sửa. |
| Đổi PDF A sang B khi OCR đang chạy; thử lại sau lỗi | Kết quả của A không xuất hiện trong B. Thử lại một trang giữ các trang khác và bản nháp. |
| PDF hỏng | Thông báo lỗi cấp tài liệu và cho chọn file khác. |
| PDF cần mật khẩu | Chờ người dùng nhập mật khẩu hoặc hủy. Phân tích trang sau khi mở thành công. |
| Kiểm tra Network và storage trên ba đường nhập | Mở, sửa, nhận dạng và hủy không gửi nội dung file ra ngoài và không ghi chứng từ. Chỉ nút Lưu mới gửi dữ liệu nghiệp vụ; lỗi lưu cho thử lại theo luồng hiện hành. |


## Sửa Invoice trực tiếp trong bảng đối chiếu

Trong phiên import Invoice từ Contract, các ô Hãng, Model, Loại đàn, Serial, Số lượng và Đơn giá thuộc phần THÔNG TIN COMMERCIAL INVOICE cho phép chỉnh sửa bản nháp. Enter hoặc rời ô áp dụng giá trị hợp lệ, Escape hủy lần sửa. Số lượng phải là số nguyên dương, đơn giá là số từ 0 trở lên. Giá trị không hợp lệ có lỗi cạnh ô và chặn ghi nhận. Sau khi sửa, tính lại tổng chứng từ và đối chiếu bằng dữ liệu bản nháp mới. Ghi nhận sử dụng các giá trị đã sửa. Các ô này dùng cùng luồng trên bảng desktop và thẻ đối chiếu điện thoại.


## Điều kiện OCR tự động

Chỉ tự động OCR trang được xác định SCAN_NO_TEXT và chưa chạy OCR. Trang có text layer dùng kết quả trích xuất trực tiếp, kể cả khi thiếu trường hoặc được phân loại TEXT_LAYER_INCOMPLETE. Người dùng có thể chọn nhận dạng thủ công cho các trang này. Với tài liệu nhiều trang gồm cả chữ và scan, chỉ các trang không có text layer được đưa vào lượt OCR tự động.


Bảng đối chiếu của bản nháp Invoice có nút Thêm dòng Invoice ở cuối và icon xóa trên từng dòng thuộc phía Invoice. Thêm dòng mở bộ lọc Tất cả và chuyển tới trang chứa dòng mới. Thêm/xóa tính lại tổng và đối chiếu, giữ trang nguồn và danh sách loại bỏ để nhận dạng lại không khôi phục dòng đã xóa. Dòng mới thiếu trường bắt buộc được chặn ghi nhận đến khi hoàn thiện.


## Xác nhận nhắc nhở giao thiếu

Thông báo giao thiếu từ đợt trước có nút Đã đọc, không nhắc lại trên toast và khung nhắc nhở. Cùng trường hợp chỉ phát toast một lần trong phiên màn hình. Khi xác nhận, ẩn cả toast và khung nhắc nhở của trường hợp đó, ghi nhớ theo tài khoản trong localStorage của trình duyệt. Trường hợp mới được phân biệt bằng nhà cung cấp, hợp đồng hoặc nguồn phát sinh và dữ liệu giao thiếu. Khi lưu tùy chọn thất bại, thông báo rõ lựa chọn chỉ có hiệu lực trong phiên hiện tại.


Sau khi import Contract, giữ mẫu bảng xem trước hiện có và hiển thị danh sách đọc được của toàn bộ tài liệu, gồm đàn và phụ kiện, phân trang 10/20/50 dòng. Khi PDF gốc đang đóng, danh sách ở chế độ xem và ẩn bộ chọn trang PDF đối chiếu / nhận dạng. Mở PDF gốc chuyển bảng sang chế độ sửa và cung cấp điều khiển theo trang để đối chiếu, nhận dạng thủ công.


Bảng đối chiếu tại Contract và màn hình Invoice dùng cùng mẫu hiển thị sản phẩm của bảng xem trước Contract. Hai phía có các cột Tình trạng, Loại đàn, Hãng, Model, Serial, Năm, Xuất xứ, Số lượng và Đơn giá. Dùng badge tình trạng, Model màu xanh, Serial đậm và giá căn phải có phân tách hàng nghìn. Phía Invoice trong phiên import có thể bấm giá trị để sửa, giữ thao tác thêm/xóa dòng và tính lại đối chiếu.

### Điều chỉnh độ rộng bản gốc và dữ liệu

OCR ở Contract và Invoice hiển thị spinner, thanh loading chuyển động không biểu diễn phần trăm giả, trạng thái trang đang nhận dạng và nút Hủy OCR. Khối loading giữ ở mép trên khi cuộn trong lúc chạy, biến mất khi hoàn tất/hủy/lỗi và giữ lại thông báo kết quả. Tôn trọng tùy chọn giảm chuyển động. Thông báo giao thiếu hàng có nút Không nhắc lại bên dưới nội dung (cuối thẻ chi tiết và dưới nội dung toast), dùng cơ chế ghi nhớ theo người dùng và trường hợp giao thiếu hiện có.

Nếu khung dữ liệu rộng hơn chiều rộng tối thiểu của nội dung, bảng giãn hết khung và các cột chia phần dư theo tỷ lệ độ rộng nội dung. Tiêu đề và tất cả dòng giữ cùng độ rộng cột; vị trí đóng băng desktop cập nhật theo kích thước cột thực tế khi kéo thanh chia hoặc đổi kích thước cửa sổ. Nếu khung hẹp, giữ chiều rộng tối thiểu và cuộn ngang.

Trên điện thoại, đoạn PDF cắt theo từng dòng hàng có chiều rộng bằng tổng chiều rộng các cột dữ liệu của dòng bên dưới, dùng cùng tỷ lệ chữ 8px để tính chiều rộng. Đoạn PDF và dữ liệu đồng bộ cuộn ngang hai chiều. Phần đầu/cuối trang PDF vẫn hiển thị vừa khung; desktop giữ chiều rộng PDF theo thanh kéo phân cách.

Trong chế độ đối chiếu desktop, hàng tiêu đề các cột dữ liệu nằm ngay phía trên dòng hàng đầu tiên của mỗi trang, cạnh cuối phần đầu bản gốc. Tiêu đề tiếp tục đóng băng khi cuộn xuống. Không đặt tiêu đề phía trên khoảng trống tương ứng phần đầu chứng từ.

Khoảng đầu bên dữ liệu ở trang đầu hiển thị các ô sửa số chứng từ, cảng đi, ngày chứng từ, cảng đến, bên bán, tiền tệ, bên mua, mã số thuế, địa chỉ và điện thoại bên mua. Các ô dùng chung bản nháp với phần xem trước. Khoảng cuối tài liệu hiển thị Tổng số sản phẩm, tính bằng tổng số lượng tất cả dòng và cập nhật khi sửa/thêm/xóa dòng. Khi chưa xác định được tọa độ dòng trên PDF, tổng vẫn hiện sau dòng cuối.

Khi mở đối chiếu Contract, panel trên chỉ giữ tiêu đề, nút ẩn/mở PDF và chọn file khác, cùng cảnh báo nghiệp vụ nếu có. Không lặp thông tin chứng từ và tổng tại panel trên. Khi đóng đối chiếu, thông tin xem trước xuất hiện lại. Trong khung đối chiếu, chia thông tin thành nhóm chứng từ và bên mua, bố trí hai cột, tên và địa chỉ bên mua dùng cả chiều rộng. Cuối khung hiển thị cả tổng số sản phẩm và tổng tiền kèm tiền tệ của bản nháp.

Bảng dòng hàng bên phải dùng chữ 10px trên desktop và 8px trên điện thoại. Tiêu đề và giá trị không xuống dòng; đo chiều rộng chữ hiển thị (gồm định dạng tiền, tình trạng và tiêu đề) để thu cột sát dữ liệu toàn tài liệu. Ô có padding 1px dọc, 2px ngang; nút sửa bỏ padding thừa và icon xóa thu gọn. Phần dữ liệu cuộn ngang độc lập với bản gốc, đồng bộ giữa tiêu đề và các dòng; desktop đóng băng STT, Hãng, Model. Trên điện thoại (khung tối đa 900px) không đóng băng cột, giữ bảng và cuộn ngang, không chuyển dữ liệu thành thẻ nhiều dòng. Các ô sửa có cùng độ rộng cột để bảng không nhảy bố cục khi chỉnh sửa.

Tiêu đề đối chiếu nằm liền phía trên bảng. Khi khung rộng hơn 900px, ranh giới giữa cột bản gốc và dữ liệu có thanh kéo để thay đổi độ rộng bản gốc từ 25% đến 65%, mặc định 43%. Tỷ lệ áp dụng đồng thời cho toàn bộ các trang trong phiên đối chiếu. Thanh kéo nhận focus bằng Tab, phím trái/phải thay đổi 2%, Home/End về giới hạn. Khung nhỏ hơn hoặc bằng 900px giữ bố cục xếp dọc và ẩn thanh kéo.
