# Kế hoạch triển khai benchmark và OCR theo tài liệu

Trạng thái đề xuất. [Đặc tả và điều kiện nghiệm thu](../../specs/inbound-ocr-batch-benchmark.md)

| Bước | Vị trí chính trong frontend | Công việc và điều kiện chuyển bước |
|---|---|---|
| 1. Baseline | `scripts/ocr-benchmark.js`, `scripts/ocr-benchmark.html`, các điểm render/recognize trong `src/services/pdfPageOcr.js` và `pdfOcrDense.js` | Lập đáp án EP-260919 theo từng trang/dòng. Thêm đo đầu cuối, bộ nhớ và bộ đếm các lượt đọc. Đối chiếu lại số đếm với một lượt chạy có trace. Lưu cấu hình và kết quả thô trước khi đổi thuật toán. |
| 2. Phân loại | `src/services/pdfImportReview.js`, `salesContractService.js` | Cho bước đọc native trả lý do phân loại và vùng/dòng đủ tin cậy. Kiểm thử toàn chữ, toàn scan, mixed, logo trên bảng chữ, trang tiếp nối, trang trắng và lỗi phân tích. Chốt trang nào đáng lẽ vào hàng đợi bằng đáp án thủ công. |
| 3. Điều phối tài liệu | `pdfPageOcr.js`, `pdfOcrBatchProcessor.js`, `pdfOcrWorkerManager.js` | Mượn PDF.js document từ phiên import; tạo worker khi có việc, chạy tuần tự trước. Giữ API nhận File cho benchmark và Invoice. Test thứ tự kết quả, hoàn trả tài nguyên, hủy trong lúc render/recognize, worker chết, retry và kết quả trả muộn sau khi đổi file. |
| 4. Giảm lượt OCR | `pdfOcrDense.js`, `pdfOcrGrid.js`, `pdfOcrTable.js` | Tái sử dụng từ và bbox của lượt chính. Kiểm tra độ phủ dòng trước khi trả bảng. Chạy lại vùng có lý do và lưu cả cách đọc cũ. So chất lượng từng trường, số ô phải sửa và số lần recognize với baseline. |
| 5. Chọn cấu hình | Harness benchmark, renderer và worker manager | So từng DPI, tiền xử lý chọn lọc và 1/2 worker theo giao thức trong spec. Chạy trường hợp thiếu bộ nhớ và trở về một worker. Chọn cấu hình dựa vào cả độ đúng và thời gian trên file giữ lại. |
| 6. Tích hợp UI | `components/admin/SalesContractManagement.jsx`, `ImportPianoReview.jsx`, `ImportPdfPanel.jsx` | Contract tự phân tuyến khi upload, hiển thị tiến độ trang/tài liệu, ngoại lệ và một lần xác nhận cuối. Dùng lại panel đối chiếu. Thử hủy, sửa giữa chừng, retry, đóng/mở và đổi file; kiểm tra hai luồng Invoice dùng chung component. |
| 7. Nghiệm thu | Harness, test service và kiểm thử trình duyệt | Chạy đủ ma trận và kiểm thử lỗi tài liệu, lỗi riêng một trang và lỗi lưu. Đối chiếu payload nghiệp vụ, xác nhận dữ liệu ảnh không được gửi/lưu, lập báo cáo và ghi các trường hợp chưa đạt. |

Sau mỗi bước, ghi file đã đổi, ca kiểm thử, cấu hình, số liệu thực đo, chênh lệch so với baseline và lỗi còn lại. Khi bước chỉ thay đổi giao diện hoặc tài liệu, ghi chỉ số nào chưa đo và lý do. Phát hành tối ưu sau khi đạt điều kiện nghiệm thu trong spec.
