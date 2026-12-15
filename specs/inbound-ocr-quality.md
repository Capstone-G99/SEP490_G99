# Cải thiện độ chính xác OCR khi nhập hợp đồng và hóa đơn

**Trạng thái đề xuất.** Người nhập cần thấy đúng từng dòng hàng và biết ô nào phải đối chiếu với PDF trước khi lưu. Hai Sales Contract scan là bộ hồi quy ban đầu. Quy tắc đọc ô áp dụng cho cả nhập Sales Contract, nhập Invoice trực tiếp và nhập Invoice từ Contract vì các đường này dùng chung bộ OCR. Chất lượng trên Invoice cần được đo riêng.

Đặc tả này bổ sung [luồng nhập PDF scan](inbound-scanned-pdf.md) và [giao thức benchmark theo tài liệu](inbound-ocr-batch-benchmark.md). PDF, ảnh cắt và ứng viên OCR chỉ tồn tại trong bộ nhớ phiên nhập. Người dùng vẫn có thể mở bản gốc, sửa từng ô và xác nhận bản nháp qua luồng lưu hiện có.

## 1. Mốc đối chiếu

Đáp án là dữ liệu đọc từ lớp chữ của bản chuẩn do người dùng chỉ định. Ghép theo số trang và vị trí vật lý trên trang. STT do OCR đọc cũng là một trường cần chấm. Các số dưới đây là kết quả trước khi người dùng sửa.

| Chỉ số | EP-260919 so với EP-260918 | EP-260926 so với EP-260925 |
|---|---:|---:|
| Dòng hàng theo trang, gồm cả ghế | 32 / 50 / 28 | 32 / 50 / 27 |
| Dòng đúng cả model, serial, số lượng và đơn giá | 59/110 | 39/109 |
| Model đúng nguyên chuỗi | 77/110 | 74/109 |
| Serial đúng nguyên chuỗi | 87/110 | 80/109 |
| Số lượng đúng | 110/110 | 104/109 |
| Đơn giá đúng | 105/110 | 86/109 |
| Đơn giá trống / có giá trị nhưng sai | 5 / 0 | 21 / 2 |
| Tổng các dòng OCR đủ lượng và giá / tổng chuẩn (JPY) | 1.743.000 / 1.800.000 | 1.407.038 / 1.750.000 |

Hai báo cáo lưu từng ô lệch cùng lần đọc chính và phụ. Chúng là bằng chứng lỗi, chỉ chứa các ô sai của lần chạy trước. Bộ chấm cần dùng **toàn bộ bảng chuẩn** để phát hiện cả ô trước đúng, sau sai. Các báo cáo đối chiếu EP-260919 và EP-260926 được giữ trong thư mục outputs của máy benchmark vì có serial và giá hợp đồng.

## 2. Yêu cầu theo trường

### Đơn giá và tiền tệ

1. Bộ đọc ô dùng chung cho bảng dày, bảng có khung và bảng nhận dạng theo tọa độ. Với từng ứng viên, giữ chuỗi gốc, chữ số, dấu phân nhóm, ký hiệu tiền, cách đọc và giá trị sau chuẩn hóa. Chỉ so hai giá trị sau khi đã xác định tiền tệ và quy ước số.
2. Với JPY và bằng chứng tài liệu dùng giá nguyên theo nhóm nghìn (tiền tệ đã xác nhận và các ô rõ cùng cột dùng định dạng nhất quán), chấp nhận số nguyên hoặc các nhóm ba chữ số hợp lệ. Khi đó `¥14.000` và `¥14,000` cùng cho `14000`. Trước khi đủ ngữ cảnh, giữ chuỗi gốc để đánh giá lại lúc xác nhận tiền tệ. Định dạng USD có phần thập phân, chẳng hạn `$14.50`, phải giữ đúng giá trị. Ký hiệu hoặc quy ước xung đột cần hiển thị để duyệt.
3. Hai lần đọc khác chữ số (ví dụ `¥8,000` và `¥3,000`), nhóm sai (`¥29,00`, `¥8.,000`) hoặc thiếu nét ở mép ô sẽ kích hoạt một lượt đọc bổ sung từ ảnh gốc với biên cắt đã chỉnh. Nếu vẫn mơ hồ, hiển thị các ứng viên và giữ ô cần kiểm tra. Khi chỉ có một ứng viên hợp lệ sau xử lý, cho phép hiển thị gợi ý nhưng phải phân biệt rõ với giá đã xác nhận.
4. `¥0` đọc rõ là giá hợp lệ. Ô trống là `null`. Tính tổng bằng số lượng nhân đơn giá của các dòng đủ dữ liệu, hiển thị số dòng còn thiếu bên cạnh tổng tạm tính. Chỉ đối chiếu với tổng in cùng tiền tệ và phạm vi. Chênh lệch tổng dẫn người dùng tới các dòng cần xem, không dùng để tự điền giá còn thiếu.

### Model và serial

| Trường | Cách xử lý | Ví dụ nghiệm thu |
|---|---|---|
| Model | Đối chiếu các lần đọc với danh mục model đã xác minh theo hãng. Điểm tin cậy cao vẫn phải qua bước kiểm tra này. Nếu chuỗi OCR khác model trong danh mục, chỉ đề xuất khi khác biệt phù hợp với ký tự nhìn thấy. Nhiều ứng viên, hãng chưa chắc chắn, thiếu danh mục hoặc model mới đều cho phép người dùng giữ nguyên giá trị trên PDF. | Ba dòng 11–13 của EP-260926 cho `UIE` ở điểm 92–93 trong khi chuẩn là `U1E`. Kiểm thử cả tình huống OCR đọc đúng một model chưa có trong danh mục. |
| Serial | So khớp nguyên chuỗi sau khi bỏ khoảng trắng bao quanh. Giữ chữ hoa/thường, dấu, số 0 đầu và ký tự bên trong. Nếu các lần đọc khác nhau, hiển thị vị trí ký tự khác và ảnh cắt. Mẫu serial đã xác minh theo hãng có thể xếp hạng các cách đọc. Khi bằng chứng chưa đủ, người dùng quyết định. | Dòng 33 của EP-260919 có ứng viên đúng `JCSK01072` nhưng được chọn thành `JCSKO01072`. Dòng 29 của EP-260926 lặp lại lỗi thêm chữ O. Kiểm thử riêng serial trống hợp lệ, `00172` và chuỗi chứa cả chữ O lẫn số 0. |

Danh mục phục vụ nhận dạng lấy từ master data của ứng dụng theo quyền hiện có. Nếu thiếu dữ liệu danh mục, bộ OCR vẫn trả kết quả đọc từ ảnh. Các PDF chuẩn, danh sách serial của hợp đồng liên kết và tổng tiền mong đợi chỉ phục vụ đối chiếu. Chúng không được dùng làm nguồn sinh kết quả OCR. Với Invoice từ Contract, hiển thị riêng serial trên Invoice và serial tham chiếu khi hai giá trị khác nhau.

### Số lượng và vị trí dòng

Số lượng hợp lệ là số nguyên dương. Khi lần đọc cột bỏ trống, thử đọc riêng ô từ ảnh gốc với bộ ký tự số và biên cắt nằm trong dòng. Nếu vẫn thiếu, để trống và chỉ ra trang, dòng cần nhập. Năm dòng 8, 17, 26, 91 và 100 của EP-260926 đều có số lượng chuẩn bằng 1. Dòng 109 là 60 ghế có đơn giá 0. Dùng cả hai trường hợp để kiểm tra không có thao tác mặc định điền 1 hoặc loại dòng giá 0. STT đọc sai, trùng hoặc trống vẫn giữ dòng tại vị trí gốc.

## 3. Rà soát trong panel và điều kiện lưu

- Panel hai bên hiển thị bảng có thể sửa và PDF gốc. Chọn một ô cần kiểm tra sẽ chỉ rõ trang, dòng, tên trường, vùng ảnh tương ứng, các cách đọc và lý do đánh dấu. Nếu không có tọa độ tin cậy, mở đúng trang và cho sửa tay. Chọn một ứng viên hoặc nhập giá trị khác đều cập nhật bản nháp.
- Phân biệt giá trị máy đề xuất, ô cần kiểm tra và giá trị người dùng đã duyệt. Cho sửa cả ô máy đánh giá đúng. Sau khi sửa lượng/giá, cập nhật tổng và đối chiếu Invoice. Khi thay tiền tệ, chạy lại chuẩn hóa trên chuỗi giá OCR còn trong phiên và đánh dấu các giá đã duyệt có thể bị ảnh hưởng để người dùng xem lại.
- Chỉ cho lưu khi các ô bắt buộc hợp lệ, các xung đột đang chờ quyết định đã được xử lý và các điều kiện xác nhận của luồng import hiện tại được đáp ứng. Serial trống hợp lệ theo nghiệp vụ vẫn được phép để trống. Cờ “đã OCR trang” không tự xác nhận một ô giá hoặc serial đang tranh chấp.
- Retry trang giữ giá trị người dùng đã sửa, lựa chọn đã xác nhận và các dòng người dùng đã bỏ. Ẩn rồi mở lại khung PDF giữ bản nháp. Đổi file hoặc đóng cửa sổ nhập kết thúc phiên của file cũ. Chỉ gửi dữ liệu nghiệp vụ đã duyệt khi lưu. PDF, ảnh cắt và chuỗi ứng viên không vào payload, log hoặc storage.

## 4. Trình tự triển khai

Đường dẫn trong bảng tính từ `frontend/pianobeauty-web/`.

| Giai đoạn | Điểm sửa chính | Kết quả kiểm tra trước khi chuyển bước |
|---|---|---|
| 1. Cố định bộ chấm | `scripts/ocr-benchmark.js`, `scripts/ocr-benchmark.html` | Chạy độc lập bộ đọc native trên hai bản chuẩn và OCR trên hai bản scan. Tái lập bảng mục 1, xuất sai lệch theo trang/dòng/trường. Đóng băng đáp án, phiên bản mã, cấu hình worker và mã băm file. |
| 2. Sửa giá JPY và số lượng | `src/services/pdfOcrDense.js`, `pdfOcrTable.js`, `pdfOcrGrid.js`, `pdfPageOcr.js` | Dùng chung quy tắc đọc tiền, truyền ngữ cảnh tiền tệ đến các nhánh, thử lại có giới hạn theo ô. Chạy ca giá 0, USD thập phân, JPY dấu chấm, hai ứng viên khác chữ số, lượng 1 và lượng 60. |
| 3. Cải thiện model và serial | Các bộ đọc ô ở bước 2, `src/api/masterDataService.js` và lớp tạo bản nháp | Giữ bằng chứng từng lần đọc, xếp hạng model theo hãng và serial theo ảnh. Đo riêng số ô máy đọc đúng, số lần đáp án chỉ xuất hiện trong gợi ý và số ô bị sửa sai từ giá trị vốn đúng. |
| 4. Rà soát và nghiệm thu | `src/services/pdfImportReview.js`, `src/components/admin/ImportPianoReview.jsx`, `ImportPdfPanel.jsx`, các điểm nhập Contract/Invoice | Kiểm tra từ chọn file đến xác nhận/lưu, retry, đổi file, tổng tạm tính, sửa tay, cảnh báo và ảnh cắt. Chạy bộ hồi quy trên cả ba đường nhập. |

## 5. Tiêu chí nghiệm thu đề xuất

| Hạng mục | Điều kiện đánh giá |
|---|---|
| Đủ hàng | Cả hai bản scan giữ đúng số dòng từng trang ở mục 1, đúng thứ tự, không thiếu hoặc lặp, gồm dòng ghế cuối. |
| Đơn giá | Mục tiêu đầu tiên đạt ít nhất **107/110** trên EP-260919 và **105/109** trên EP-260926 trước sửa tay. Các mốc tương ứng với việc sửa hai lỗi phân nhóm của bộ đầu, 17 ô phân nhóm và hai giá sai 1.000 lần của bộ sau. Hai giá 14.000 và 24.000 JPY ở dòng 5 và 50 phải trả đúng. Xung đột thực sự chưa giải được phải hiện rõ trước lưu. |
| Số lượng | Giữ **110/110** trên EP-260919. Trên EP-260926, từng ô trong năm ô thiếu phải được đọc đúng hoặc dẫn người dùng tới đúng ô để sửa. Chỉ tính đạt mục tiêu tự động **109/109** khi máy thực sự trả đúng cả năm ô và bảo toàn dòng 60 ghế. |
| Model, serial và cả dòng | Sau giai đoạn 3, số model đúng và số serial đúng phải tăng riêng trên từng file so với mục 1. Số dòng đúng đồng thời bốn trường phải vượt **59/110** và **39/109** tương ứng. Kết quả người dùng chọn, gợi ý chứa đáp án hoặc ô chỉ được gắn cờ không tính vào số máy đọc đúng. |
| Hồi quy và chi phí | Báo riêng cho từng file số ô trước đúng nay sai, số giá/serial sai được tự chấp nhận, số ô yêu cầu duyệt và số lượt OCR bổ sung. Điều kiện phát hành là không có giá mới sai được tự chấp nhận trên hai cặp chuẩn, không giảm độ đúng của các trường còn lại, và đạt điều kiện hiệu năng của spec batch khi đo cùng giao thức. |
| Khả năng áp dụng | Cả hai cặp đã được phân tích trong lúc thiết kế. Trước khi kết luận tổng quát, chạy thêm chứng từ giữ lại chưa dùng hiệu chỉnh, gồm Invoice scan có đáp án độc lập. Chạy thêm PDF native (0 lượt OCR), PDF hỗn hợp và Invoice có tiền tệ thập phân. Báo riêng kết quả từng loại chứng từ. |

Mỗi báo cáo ghi cả tử số và mẫu số. Với dòng bị thiếu, tính các trường mong đợi là sai và báo riêng dòng thừa. Với ô tùy chọn như serial, công bố thêm độ đúng trên nhóm có giá trị để ô trống đúng không che mất lỗi ký tự. Đo trên bản nháp trước sửa tay, so từng ô với đáp án và ghi riêng kết quả sau khi người dùng duyệt. Khi đo thời gian, giữ cùng máy, trình duyệt, phiên bản engine, số worker và trạng thái cache theo giao thức benchmark đã có.
