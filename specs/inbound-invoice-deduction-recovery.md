# Khôi phục phiếu nhập Invoice sau khi dừng giao việc xếp kho

**Đã duyệt** · FE6.1 · Nhập kho từ Commercial Invoice

## 1. Mục tiêu và phạm vi

Cho phép chốt lại phiếu nhập bị gián đoạn sau khi đã lưu khoản khấu trừ. Điều kiện khôi phục dựa trên phiếu nhập, Invoice liên kết và dữ liệu tồn kho. Sau khi gỡ các điểm gọi của luồng giao việc đã dừng, có thể xóa `warehouse_placement_task_items` và `warehouse_placement_tasks` bằng migration riêng.

Luồng chốt Invoice thông thường tiếp tục ghi nhận hàng thực nhận theo ô đã chọn và hỗ trợ ba cách xử lý `full`, `deduct`, `compensation`. Phiếu nhập, vị trí từng dòng, kết quả kiểm tra và lịch sử giao dịch kho vẫn là dữ liệu phục vụ tra cứu chứng từ. [Đặc tả nhập kho](features.md#receiving-against-a-commercial-invoice-uc-56uc-59) · [Hợp đồng API](api-contracts.md#invoice-receiving-workflow)

## 2. Điều kiện khôi phục

`POST /api/v1/receiving/records/finalize-invoice/{recordId}/recover-deduction` kiểm tra theo thứ tự sau.

| Bước | Điều kiện và kết quả |
|---|---|
| Tìm chứng từ | Trả `404` nếu thiếu phiếu nhập. Tìm Invoice khớp cả `ReceivingRecordId`, `ReceivingCode` và `InvoiceNo`. Trả `409` nếu thiếu Invoice khớp. |
| Nhận diện lần gọi lại | Nếu phiếu nhập và Invoice liên kết đều `Completed`, trả `200` với mã và ID phiếu cũ. Số bản ghi tồn kho và giao dịch nhập phát sinh bằng 0. |
| Xác định ca gián đoạn | Phiếu ở `Draft` và không gắn lô cũ (`BatchId = null`). Invoice ở `AwaitingReceiving`, có `ShortageResolution = deduct`, số tiền khấu trừ dương, tổng sau khấu trừ từ 0 trở lên, tỷ giá dương và `ReceivingRecordJson` rỗng. Sales Contract liên kết, nếu có, phải ở trạng thái khác `Canceled`/`Cancelled`. |
| Kiểm tra đã ghi tồn | Tổng số lượng đàn đã khai báo bằng số dòng đàn. Mỗi dòng có `LocationId`, có kết quả kiểm tra `Pending` và `MaterialisedInstrumentId` rỗng. Sổ giao dịch có 0 giao dịch `Receipt` mang `ReferenceType = ReceivingRecord` và `ReferenceId = recordId`. |
| Đối chiếu hàng đã lưu | Phiếu có ít nhất một dòng đàn hoặc một phụ kiện khớp tham chiếu phiếu và Invoice. Phụ kiện phải có tồn dương, `CreatedAt >= CreatedAt` của phiếu và `UpdatedAt <= UpdatedAt` của phiếu. Số linh kiện đã lưu theo tham chiếu của phiếu phải bằng 0. |
| Kiểm tra ô và chốt | Dùng `ReceivingInstrument.LocationId` và bộ kiểm tra nhập đàn hiện có để xác nhận ô đích đang hoạt động, đúng loại, còn trống và mỗi cây có ô riêng. Khi đủ điều kiện, ghi đàn và giao dịch `Receipt` cho các dòng đàn, dùng số phụ kiện đã lưu để dựng lại dữ liệu phiếu, hoàn tất phiếu nhập, Invoice và Sales Contract liên kết nếu có. |

**Thay `HasPlacementAsync`** bằng kiểm tra giao dịch `Receipt` theo mã tham chiếu nội bộ của phiếu, kết hợp với điều kiện `Draft` và các kiểm tra dòng thực nhận. Luồng cũ chuyển phiếu khỏi `Draft` ngay khi tạo phiếu xếp kho. Các phiếu ở `PendingPlacement`, `InTransitToWarehouse` hoặc `AwaitingWarehouseConfirmation` vì vậy trả `409` khi gọi API khôi phục. Điều kiện giao dịch giúp phát hiện ca dữ liệu cũ đã ghi tồn nhưng liên kết từ dòng nhận còn thiếu. [Điều kiện hiện tại](../backend/PianoBeauty.Application/Features/Receiving/Commands/FinalizeInvoiceCommand.cs) · [Cách ghi tham chiếu giao dịch nhập](../backend/PianoBeauty.Application/Features/Receiving/PlacementTasks/ReceivingMaterialisation.cs)

Điều kiện khôi phục không đạt trả `409` với lỗi hiện hành tương ứng. Đọc lại điều kiện và ghi tồn, nhật ký nhập, dữ liệu phiếu và trạng thái chứng từ trong cùng transaction. Lỗi giữa chừng phải rollback toàn bộ thay đổi của lần khôi phục. Hai yêu cầu đồng thời chỉ được ghi tồn một lần. Giá trị khấu trừ, tổng tiền và tỷ giá dùng từ Invoice đã lưu.

API tiếp tục yêu cầu `inventory.read` và `inventory.write`, nhận `recordId` từ URL và trả `receivingRecordId`, `receivingCode`, `status` khi thành công.

## 3. Chi tiết phiếu nhập

Nút **Chốt phiếu đã khấu trừ** dùng `canRecoverInvoiceDeduction` từ API chi tiết phiếu và điều kiện hiển thị theo vai trò hiện có. Backend cần gán cờ này từ cùng bộ kiểm tra chỉ đọc ở các bước xác định ca gián đoạn, kiểm tra đã ghi tồn và đối chiếu hàng đã lưu. Mã hiện tại khai báo cờ trong DTO nhưng chưa gán khi đọc chi tiết. Lần bấm nút vẫn kiểm tra lại điều kiện và tình trạng ô trong transaction, vì dữ liệu có thể đổi sau khi mở trang. Khi thành công, tải lại chi tiết và hiển thị phiếu `Completed`. [Truy vấn chi tiết](../backend/PianoBeauty.Application/Features/Receiving/Queries/GetReceivingRecordByIdQuery.cs) · [Màn hình chi tiết](../frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx)

## 4. Trình tự gỡ phụ thuộc và xóa bảng

1. Đổi điều kiện khôi phục và nối cờ chi tiết phiếu. Dùng cơ sở dữ liệu kiểm thử đã áp dụng migration để xác minh API khôi phục và chốt Invoice hoạt động với schema sau khi xóa hai bảng.
2. Gỡ điểm gọi thuộc luồng đã dừng trên giao diện và API, gồm gửi yêu cầu, danh sách, bắt đầu, xác nhận từng cây và hoàn thành phiếu xếp kho. Nút **Hoàn tất nhập kho** trên phiếu ngoài Invoice dùng `POST /receiving/records/{id}/complete` để chốt qua kiểm nhận sau khi đủ số lượng và chọn đủ ô cho các cây đàn. Điểm gọi cũ `confirm-quantity` được gỡ cùng luồng chờ xếp kho, tránh việc một lần xác nhận số lượng từ giao diện cũ chuyển thành ghi tồn.
3. Kiểm tra trên từng môi trường trước migration. Điều kiện chạy là cả hai bảng có 0 bản ghi và có 0 phiếu ở ba trạng thái xếp kho nêu trên. Nếu có dữ liệu, dừng để đối soát và xin quyết định xử lý hoặc lưu trữ. Đặc biệt, phiếu `Draft` còn nhiệm vụ xếp kho phải được rà soát trước khi xóa, vì điều kiện cũ chặn phiếu này theo bản ghi nhiệm vụ. Tại lần kiểm tra MySQL cục bộ trước khi lập spec, hai bảng có 0 bản ghi và phiếu nhập hiện có ở `Completed`.
4. Sau khi các phiên bản ứng dụng còn truy cập bảng đã được thay thế, gỡ ánh xạ EF của hai bảng và dùng migration xóa bảng con `warehouse_placement_task_items` trước bảng cha `warehouse_placement_tasks`. Đối chiếu schema, số chứng từ, số dòng nhập và số giao dịch kho trước và sau migration.

## 5. Tiêu chí nghiệm thu

| Tình huống | Kết quả mong đợi |
|---|---|
| Phiếu đủ điều kiện có đàn, hoặc có cả đàn và phụ kiện đã lưu | Nút khôi phục xuất hiện cho vai trò hiện tại. API trả `200`, mỗi cây phát sinh một bản ghi tồn và một giao dịch `Receipt` tại ô đích. Tồn phụ kiện bằng số tồn trước khi gọi. |
| Phiếu đủ điều kiện chỉ có phụ kiện đã lưu | API trả `200`, trạng thái chứng từ hoàn tất. Số đàn và giao dịch nhập đàn phát sinh bằng 0, tồn phụ kiện bằng số tồn trước khi gọi. |
| Gọi lại sau khi hoàn tất hoặc gửi đồng thời | Kết quả thành công trả cùng ID và mã phiếu. Tổng số bản ghi tồn và giao dịch nhập chỉ tăng tương ứng với một lần chốt. |
| Thiếu phiếu, thiếu liên kết Invoice, thiếu quyền | Trả `404`, `409` hoặc `403` tương ứng cho người dùng đã xác thực. Số lần ghi tồn bằng 0. |
| Sai trạng thái, sai thông tin khấu trừ, hợp đồng bị hủy, dữ liệu hàng thay đổi, ô đã có đàn hoặc đã có giao dịch `Receipt` | Trả `409`. Với lỗi phát hiện trong khi chốt, transaction rollback toàn bộ thao tác của lần gọi. Riêng ca có giao dịch `Receipt` nhưng `MaterialisedInstrumentId` rỗng cũng phải bị chặn. |
| Có giao dịch `Receipt` của phiếu khác | Phiếu đang xử lý vẫn khôi phục được nếu đáp ứng các điều kiện còn lại. |
| Chốt Invoice mới sau migration | Cả `full`, `deduct` và `compensation` đều chốt được với dữ liệu hợp lệ. Số lượng nhận thực tế, vị trí, khoản khấu trừ hoặc hàng chờ giao bù khớp với chứng từ. |
| Migration gặp bảng còn dữ liệu hoặc phiếu kẹt ở trạng thái xếp kho | Dừng đợt xóa. Phiếu và tồn kho vẫn tra cứu được để đối soát. |

**Các quyết định đã duyệt**

1. Dùng trạng thái chứng từ và giao dịch `Receipt` để chặn khôi phục phiếu đã ghi tồn, thay cho truy vấn phiếu xếp kho.
2. Bật lại khả năng hiển thị nút chốt lại trên chi tiết phiếu đủ điều kiện.
3. Xóa cả hai bảng sau khi gỡ các điểm gọi cũ và đạt điều kiện kiểm tra dữ liệu ở từng môi trường.
