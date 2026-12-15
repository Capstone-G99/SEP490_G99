# Sales Contract · OCR tự động theo tài liệu và benchmark

**Trạng thái đang triển khai.** Áp dụng trước cho Import Sales Contract. Hai đường nhập Invoice tiếp tục dùng chung bộ đọc và nằm trong bộ kiểm tra hồi quy. [Luồng rà soát hiện hành](inbound-scanned-pdf.md) · [Kế hoạch triển khai](../tasks/backlog/inbound-ocr-batch-benchmark.md)

## Quyết định dựa trên code hiện tại

| Quan sát trong frontend | Quyết định |
|---|---|
| `pdfImportReview.js/readImportPdf` đã duyệt mọi trang với PDF.js. Có ảnh hoặc không tìm được dòng đều có thể khiến trang cần rà soát. | Tách lý do nghiệp vụ cần rà soát khỏi quyết định chạy OCR. Logo trên một bảng chữ đầy đủ không đủ để đưa trang vào hàng đợi. |
| `pdfPageOcr.js/recognizePages` đã mở một PDF và tái sử dụng một worker cho các trang trong **một lần gọi**. UI gọi API này sau lượt phân tích chữ, với cùng File. | Tái sử dụng tài liệu đã mở qua hai bước. Khởi tạo worker khi có trang cần OCR. Giữ adapter hiện tại cho màn thử nghiệm và các caller truyền File. |
| `pdfOcrDense.js` có thể gọi nhận dạng cho từng ô có mực và đọc lại model, serial, giá. `pdfPageOcr.js` còn các đường đọc toàn trang, tiêu đề, cột và ô. | Gắn bộ đếm theo từng chiến lược trước khi loại bớt lượt đọc. Một lượt trả về vài dòng chưa đủ chứng minh đã đọc hết trang. |
| `pdfOcrGrid.js` và `pdfOcrTable.js` đã định vị khung và ghép từ theo tọa độ. `ImportPianoReview.jsx` đã hỗ trợ hủy, chạy lại, sửa tay và hợp nhất sau từng trang. | Giữ các đường xử lý này làm đối chứng. Thay đổi hành vi tự chạy ở màn Contract, duy trì cách dùng hiện tại ở Invoice. |
| `scripts/ocr-benchmark.js` đo mẫu từng trang ở 144/216/300 DPI, ghép đáp án bằng STT và đếm đúng serial, lỗi lượng/giá. Nút chạy cả tài liệu đã có. | Bổ sung phép đo đầu cuối theo tài liệu, độ chính xác model, định vị dòng độc lập với STT OCR, bộ nhớ và số lần gọi. |

## Luồng và hợp đồng xử lý

Một lần chọn file tạo một phiên có mã riêng và một tài liệu PDF.js. Phân tích từng trang theo đúng số trang gốc. Mỗi trang giữ phân loại, bằng chứng, hướng xử lý và trạng thái rà soát riêng.

| Phân loại | Cách quyết định | Hành động |
|---|---|---|
| `NATIVE_TEXT_USABLE` | Bảng chữ ghép được cột và dòng, độ phủ phù hợp vùng hàng hóa. Trang điều khoản có chữ rõ, xác định được chức năng, có thể ghi nhận riêng là trang phi hàng hóa. | Dùng chữ gốc. Tài liệu toàn chữ đạt yêu cầu khởi tạo 0 worker OCR. |
| `SCAN_NO_TEXT` | Không thu được chữ có nghĩa trong khi trang có nội dung ảnh. | Tự xếp trang vào hàng đợi, kể cả khi cả tài liệu là scan. Trang trắng xác định được ghi trạng thái riêng để rà soát. |
| `TEXT_LAYER_INCOMPLETE` | Ví dụ có tiêu đề chữ nhưng thân bảng là ảnh, thiếu dải dòng, cột lệch hoặc chỉ có số trang. Trang tiếp nối có thể thiếu tiêu đề lặp. | Giữ các giá trị chữ đã đọc tốt, OCR vùng thiếu hoặc cả trang khi chưa khoanh được vùng. Ghi lý do và nguồn cho giá trị bổ sung. |
| `ANALYSIS_FAILED` | Lỗi lấy nội dung của một trang. PDF hỏng toàn bộ được xử lý ở cấp tài liệu. PDF cần mật khẩu chờ [mở tài liệu](inbound-pdf-password.md) trước khi phân loại trang. | Nếu render trang được, thử OCR có kiểm soát. Nếu render lỗi, giữ kết quả trang khác và cung cấp thử lại hoặc nhập tay. |

Số ký tự, từ có nghĩa, độ phủ, tiêu đề, dải dòng và tổng in trên chứng từ là các tín hiệu phối hợp. Chọn ngưỡng trên tập hiệu chỉnh. Ghi trang thiếu bằng chứng vào diện cần kiểm tra. PDF hỗn hợp chỉ tạo công việc OCR cho những trang cần xử lý.

**Quản lý tài nguyên.** Phiên import sở hữu tài liệu PDF.js đến khi thay file hoặc đóng panel. Bộ xử lý mượn tài liệu, chỉ giải phóng trang và canvas do mình tạo. Tách phần điều phối sang `pdfOcrBatchProcessor.js` và phần cấp phát worker sang `pdfOcrWorkerManager.js` khi triển khai pool. Mỗi worker xử lý trọn một trang tại một thời điểm vì chế độ phân đoạn và tập ký tự thay đổi giữa các cột. Giới hạn đồng thời cả render và OCR, cùng ngân sách pixel của các canvas đang sống. Bắt đầu bằng một worker, thử hai worker trên cùng bộ mẫu. Trả worker về trạng thái ban đầu giữa các trang, chấm dứt worker khi hoàn tất hoặc hủy. Worker lỗi chỉ làm thất bại trang đang chạy. Khi thiếu bộ nhớ, dừng cấp thêm trang và cho thử lại với một worker.

**Kết quả và hợp nhất.** Giữ nguyên chín cột STT, loại đàn, hãng, model, serial, số lượng, năm, xuất xứ và đơn giá. Lưu riêng số trang, vị trí dòng vật lý, STT in, phương thức đọc và vùng nguồn. Ghi hệ tọa độ, kích thước ảnh và phép biến đổi để đối chiếu sau crop, scale hoặc xoay. Giữ chữ gốc, giá trị chuẩn hóa và các cách đọc xung đột trong bộ nhớ phiên. Serial là chuỗi giữ số 0 đầu. Giá trị tiền gắn với tiền tệ của chứng từ, ô trống khác giá 0. Số lượng ghế và đàn được đối chiếu riêng theo nghiệp vụ.

Ghép và hiển thị theo trang rồi tới vị trí dòng trên ảnh dù worker trả kết quả lệch thứ tự. STT đọc sai, trùng hoặc bắt đầu lại ở trang mới vẫn giữ được dòng. Chạy lại chỉ cập nhật kết quả máy của trang được chọn, giữ sửa tay và dòng đã bỏ. Kết quả của file cũ bị loại bằng mã phiên. Không ghi PDF, ảnh hoặc OCR thô vào storage hay gửi ra dịch vụ ngoài.

**Bản chạy hiện tại.** Sau native extraction, Contract mở lại cùng PDF.js document và tự xếp trang pending vào OCR. OCR dùng một worker mặc định, tái dùng worker đó qua các trang. Có thể benchmark riêng hai worker. Cột được nhận dạng theo lô, sau đó ô được cắt lại khi kết quả lô chưa đạt điều kiện tin cậy hoặc dữ liệu chuẩn hóa không hợp lệ. Hủy/đổi file giữ kết quả trang đã hoàn tất và dừng việc chưa xong. Chỉ đường Import Contract tự khởi động OCR; các đường Invoice vẫn giữ nút OCR hiện tại để có đối chiếu hành vi an toàn.

## Kết quả baseline đầu tiên

| Cấu hình trên Chrome máy phát triển | Dòng trang 1/2/3 | Số lượt OCR | Thời gian đầu cuối |
|---|---:|---:|---:|
| Baseline, 216 DPI, 1 worker, các đường nhận dạng từng ô hiện có | 32 / 38 / 28 | Chưa được ghi trong lượt baseline đầu | 89,3 giây |
| OCR cột theo lô, 1 worker | 32 / 50 / 28 | 681 | 43,7 giây |
| OCR cột theo lô, 2 worker | 32 / 50 / 28 | 681 | 36,6 giây |

Mẫu EP-260919 có 3 trang scan và đáp án tạm gồm 32/50/28 dòng, cả dòng piano bench cuối cùng. Bảng đáp án được nhập thủ công từ ảnh PDF và cần được người dùng rà lại trước khi coi là chuẩn vàng. Lượt 2 worker hiện so với đáp án tạm được 59/110 dòng khớp đủ model, serial, quantity và price; số trường khớp là model 77/110, serial 87/110, quantity 110/110, price 105/110. Kết quả trả đủ số dòng, song chưa đạt chất lượng để tự chấp nhận. Tổng tính từ các giá OCR là 1.743.000 JPY trong khi PDF in 1.800.000 JPY. Hệ thống phải giữ cảnh báo chênh lệch và bắt người dùng rà soát.

Thời gian của hai worker ngắn hơn lượt baseline đầu khoảng 59%; một worker ngắn hơn khoảng 51%. Đây là một lượt mỗi cấu hình trên cùng Chrome, gồm khởi tạo và tải tài nguyên worker. Không đo bộ nhớ peak. Chưa so được chính xác thời gian baseline theo trang vì phiên baseline đầu không ghi timestamp từng trang. Con số này chỉ là tín hiệu benchmark ban đầu, không phải kết luận đạt mục tiêu 30%. Trước khi chấp nhận tối ưu cần chuẩn hóa đáp án model/serial/giá và đo ít nhất 5 lượt luân phiên theo giao thức bên dưới.

**Trải nghiệm.** Sau upload, hiển thị ngay PDF gốc, tiến độ chung và trạng thái từng trang: phân tích, chờ OCR, đang OCR, hoàn thành hoặc cần kiểm tra. Bản nháp hiển thị dần. Chỉ nhắc người dùng xử lý trang lỗi, thiếu dòng hoặc ô còn mâu thuẫn. Người dùng xác nhận hợp đồng một lần khi việc xử lý kết thúc và các ngoại lệ đã được giải quyết. Giữ kiểm tra nghiệp vụ trước lưu, đối chiếu tổng có cùng phạm vi, sửa từng ô và xác nhận trang không có hàng. Hủy giữa chừng giữ kết quả đã hoàn tất; các trang chưa xử lý còn hiện rõ và chặn lưu. Đóng modal hoặc đổi file hủy công việc đang chạy và giải phóng tài nguyên.

## Giao thức benchmark và nghiệm thu

1. **Đóng băng đối chứng.** Ghi commit và diff của working tree vì nhánh đọc bảng dày đang có thay đổi. Ghi máy, RAM, CPU, trình duyệt, phiên bản PDF.js/Tesseract, cấu hình và mã băm PDF. Đối chứng là pipeline hiện tại ở 216 DPI, một worker, gồm cả bước đọc chữ rồi OCR các trang cần thiết. Harness kích hoạt thao tác OCR ngay để loại thời gian chờ người bấm khỏi cả hai bên.
2. **Đáp án độc lập.** Dùng EP-260919 làm ca hồi quy đầu tiên. Theo đối chiếu trực quan ban đầu, ba trang có 32/50/28 dòng hàng, trong đó có dòng ghế; tổng in là 1.800.000 JPY. Kiểm lại đáp án model, serial, lượng, giá, tiền tệ và từng dòng trước khi dùng để chấm. Giữ nguyên khác biệt giữa tổng in và tổng tính nếu chứng từ thực sự có chênh lệch. Bổ sung Sales Contract 200007.pdf, PDF native, mixed, scan mờ và Invoice. Tách file hiệu chỉnh khỏi file giữ lại để nghiệm thu. Chứng từ thật và ảnh riêng tư ở máy thử.
3. **Đo cùng biên thời gian.** Từ lúc nhận File tới khi bản nháp trang cuối sẵn sàng rà soát. Ghi riêng phân tích, khởi tạo worker, render, OCR từng trang, merge và thời gian tới trang đầu. Ghi số worker, số lần render và số `recognize()` theo trang/cột/ô, số ô phải sửa hoặc cảnh báo. Tác vụ song song có thời gian chồng lấp nên thời gian tổng lấy từ đồng hồ đầu cuối.
4. **So sánh lặp lại.** Đo riêng lượt tải tài nguyên lần đầu và lượt đã có cache. Đề xuất ít nhất 5 lượt mỗi cấu hình ở điều kiện cache ấm, luân phiên bản cũ/mới trên cùng máy. Báo số lượt, median và khoảng min–max. Ghi peak bộ nhớ process trình duyệt/worker bằng cùng phương pháp, thêm số canvas và tổng pixel cực đại. Nếu công cụ chỉ đo được JS heap, ghi rõ phạm vi và đánh dấu thiếu số liệu WASM/canvas.
5. **Chấm độ đúng.** Ghép đáp án theo trang và vị trí vật lý trước khi so STT. Báo thiếu, thừa, trùng, sai thứ tự và tỷ lệ dòng đúng đủ chín trường. Model và serial chấm khớp nguyên chuỗi; lượng/giá so giá trị số và giá so cùng tiền tệ. Dòng thiếu hoặc ô bỏ trống trong khi đáp án có giá trị phải tính sai. Báo riêng ô sai nhưng được chấp nhận và ô được gắn cờ. Không lấy tổng tiền khớp thay cho kiểm tra từng đơn giá.
6. **Ma trận tối ưu.** Chạy từng thay đổi riêng: dùng chung tài liệu → tận dụng từ và bbox → OCR lại ô có bằng chứng nghi ngờ → thử 150/180/200/216 DPI → thử pool 1/2 worker. Thử grayscale, cân bằng nền bằng ngưỡng cục bộ, deskew, lọc nhiễu và tăng tương phản trên nhóm ảnh có triệu chứng tương ứng. Ghi rõ tham số và thời gian. Mỗi lượt đọc lại phải ghi lý do: thiếu vùng, ký tự mơ hồ, xung đột giữa các lượt hoặc kiểm tra nghiệp vụ thất bại. Giữ nhánh đọc từng ô khi thử nghiệm chứng minh cần thiết.
7. **Điều kiện chấp nhận.** Trên tập scan/mixed nghiệm thu, tính thời gian một lượt toàn tập bằng tổng thời gian đầu cuối các tài liệu; so median giữa các lượt. Mục tiêu giảm ít nhất 30% theo `1 − T_mới/T_đối_chứng`. Báo riêng từng file và nhóm native. Chỉ chấp nhận nếu số dòng thiếu/thừa/trùng, tỷ lệ đúng model, serial, lượng, giá và tỷ lệ đúng cả dòng đều tương đương hoặc tốt hơn trên tập giữ lại; kiểm tra riêng EP-260919 để tránh che khuất hồi quy. PDF toàn native phải đi qua luồng 0 OCR. Dữ liệu sửa tay, hủy, retry, đổi file và đóng modal phải vượt kiểm thử. Nếu chưa đạt, ghi kết quả và giữ cấu hình đã chứng minh tốt hơn.

Báo cáo bàn giao gồm cấu hình, bộ đáp án, số liệu từng lần chạy, bảng so sánh chất lượng/thời gian/bộ nhớ, ví dụ sai còn lại và quyết định dùng cấu hình nào. **30% là mục tiêu; chưa có kết quả đo cho thiết kế này.**
