# Nhận diện đàn giao bù theo model và kiểm tra serial trước khi lưu Sales Contract

**Đã duyệt · 18/12/2026** · Đối chiếu với `staging` tại `9af6c7f1`.

## 1. Hai quyết định độc lập

Khi xem trước Sales Contract mới, người nhập hàng cần biết dòng nào có thể bù cho đợt thiếu trước và dòng nào không thể nhập kho vì trùng serial.

| Câu hỏi | Dữ liệu dùng để quyết định | Kết quả |
|---|---|---|
| Đây có phải đàn giao bù? | Trong phần còn chờ bù của cùng nhà cung cấp, chỉ so model đàn | Đánh dấu dòng và hiển thị chứng từ thiếu |
| Cây đàn này đã có trong kho chưa? | So serial mới với dữ liệu đàn toàn kho, độc lập với model và nhà cung cấp | Đề xuất chặn lưu hợp đồng khi trùng |

Ví dụ, nhà cung cấp A còn thiếu 1 đàn U3, serial cũ S01. Hợp đồng mới của A có U3 serial JALMO2192. Dòng này khớp giao bù theo model. Nếu JALMO2192 đã có trong kho, vẫn hiển thị nhãn giao bù cùng lỗi trùng serial và chặn lưu. Không lấy S01 thay cho serial trên chứng từ mới.

## 2. Lỗi hiện tại và cách tái hiện

1. Chốt một Invoice có đàn thiếu, chọn **Chuyển giao bù lần nhập sau**. Import hợp đồng khác của cùng nhà cung cấp, cùng model, khác serial. [compareShortageItem](../frontend/pianobeauty-web/src/components/admin/SalesContractManagement.jsx#L153) loại cặp khi bất kỳ trường nào cùng có dữ liệu nhưng khác nhau, kể cả serial, năm hoặc tình trạng. Chỉ cặp `exact` được [ghép trên màn hình xem trước](../frontend/pianobeauty-web/src/components/admin/SalesContractManagement.jsx#L1705).
2. Với serial JALMO2192 đã có trong kho, tạo hợp đồng có serial đó rồi nhận Invoice. [SaveSalesContractCommand](../backend/PianoBeauty.Application/Features/Receiving/Commands/SaveSalesContractCommand.cs#L13) chưa kiểm tra serial trong `ItemsJson`. Đến khi tạo phiếu, [AddReceivingQuantityEntryCommand](../backend/PianoBeauty.Application/Features/Receiving/Commands/AddReceivingQuantityEntryCommand.cs#L178) mới trả lỗi 409. Người dùng phải xử lý lại sau khi đã lập chứng từ.

## 3. Quy tắc nhận diện giao bù

### 3.1. Chọn đúng phần còn thiếu

- Chỉ lấy đàn thuộc cùng nhà cung cấp và còn chờ giao bù. Loại phần đã khấu trừ, đã bù đủ hoặc đã hủy. Không suy ra còn nợ chỉ từ ghi chú “thiếu” hoặc số tiền đã trừ.
- Ưu tiên mã định danh nhà cung cấp nếu có ở cả hai phía. Nếu chỉ có tên, so tên đầy đủ sau khi bỏ khoảng trắng thừa và chuẩn hóa hoa thường. Không tự ghép hai nhà cung cấp chỉ vì tên này chứa tên kia.
- Ưu tiên danh sách `pendingCompensationItems` trên chứng từ gốc. Khi cùng khoản thiếu xuất hiện ở phiếu nhập, Invoice và hợp đồng, chỉ tính một lần theo chứng từ nguồn và dòng gốc. Hai dòng khác nhau cùng model vẫn là hai khoản thiếu. Không dùng serial làm khóa gộp. Nếu dữ liệu cũ không xác định được nguồn hoặc số lượng còn thiếu, hiển thị “Cần kiểm tra” và không tự cộng dồn.

### 3.2. Ghép và hiển thị

1. Chỉ áp dụng quy tắc mới khi hai bên đều là đàn. Đọc `modelNo` hoặc `model`, bỏ khoảng trắng đầu cuối, gộp khoảng trắng liên tiếp, không phân biệt hoa thường. So khớp toàn bộ model. Ví dụ ` u3 ` khớp `U3`, còn `U3H` không khớp `U3`. Thiếu model hoặc cả hai model đều trống thì không tự ghép, kể cả cùng serial.
2. Không dùng serial, hãng, tên mô tả, năm, xuất xứ, tình trạng, đơn giá hoặc số lượng bằng nhau làm điều kiện khớp. Giữ quy tắc riêng hiện có của phụ kiện và linh kiện.
3. Ghép theo số cây còn thiếu. Ưu tiên dòng giá 0 như giao diện hiện tại, sau đó theo thứ tự dòng hợp đồng. Nếu nhiều đợt thiếu cùng model, đề xuất bù đợt cũ nhất trước. Mỗi cây chỉ được tính một lần. Thiếu 2, có 3 thì ghi nhận 2 cây khớp và 1 cây mua mới. Nếu một dòng có nhiều cây, hiển thị rõ số cây khớp trên tổng số cây.
4. Hiển thị model, chứng từ nguồn, số cây khớp và số còn thiếu dự kiến. Phân biệt **Giao bù miễn phí** với **Giao bù có tính tiền**. Giữ nguyên đơn giá, tổng tiền và serial mới. Tính lại sau khi sửa dữ liệu đối chiếu hoặc đổi nhà cung cấp.
5. Xem trước và lưu hợp đồng chỉ xác định hàng dự kiến giao bù. Không tăng tồn, tự đóng khoản thiếu hay sửa chứng từ cũ tại bước này. Giữ nguyên đối chiếu Invoice với hợp đồng hiện tại và kiểm tra serial khi thực nhập.

## 4. Kiểm tra serial tại Sales Contract

### 4.1. Trải nghiệm người dùng đề xuất

- Sau khi đọc file và trước khi cho lưu, kiểm tra tất cả serial đàn trong bản xem trước, kể cả dòng giao bù. Tạo thủ công, chỉnh sửa và ghi đè hợp đồng chưa có Invoice phải được bảo vệ tương tự. Giữ nguyên điều kiện cho phép ghi đè hiện tại.
- Đối chiếu theo lô với toàn bộ kho bằng cùng quy tắc của bước nhập. Bỏ khoảng trắng đầu cuối, so không phân biệt hoa thường, giữ số 0 đầu và ký tự nội bộ. Serial trống không tạo lỗi trùng và vẫn chịu các quy tắc bắt buộc nhập hiện có. Không chuyển serial sang kiểu số.
- Báo tất cả dòng lỗi trong một lần. Ví dụ **Dòng 4 · U3 · Serial JALMO2192 đã tồn tại trong kho. Vui lòng kiểm tra lại chứng từ trước khi lưu hợp đồng.** Đề xuất báo riêng cả serial lặp trong cùng hợp đồng, đánh dấu tất cả dòng liên quan.
- Trong lúc kiểm tra, khi còn lỗi hoặc khi API kiểm tra không phản hồi, giữ bản nháp và khóa nút lưu. Cho phép thử lại. Khi người dùng sửa serial, xóa dòng hoặc đổi file, kiểm tra lại và bỏ qua phản hồi của bản cũ. Không tự sửa hay xóa serial thay người dùng.
- Nếu phát hiện trùng khi bấm lưu, giữ nguyên bản xem trước, chỉ rõ dòng cần kiểm tra, không tạo hay ghi đè hợp đồng, không lưu PDF, không ghi thành công vào bộ nhớ trình duyệt và không tạo nhà cung cấp mới. Khi hợp đồng chưa được tạo, người dùng không thể tiếp tục tạo Invoice dựa trên hợp đồng đó.

### 4.2. API và vị trí kiểm tra đề xuất

| Điểm kiểm tra | Hành vi |
|---|---|
| `POST /api/v1/sales-contracts/validate-serials` | Chỉ đọc, cùng quyền với thao tác lưu hợp đồng. Nhận danh sách dòng đàn gồm `lineNo` và `serialNo`. Trả 200 cùng `conflicts[]`, mỗi lỗi gồm `lineNo`, `serialNo`, `code`, `message`. Mảng rỗng khi hợp lệ. |
| `POST /api/v1/sales-contracts` | Backend đọc lại các dòng đàn từ `ItemsJson`, kiểm tra độc lập trước mọi thao tác ghi. Trả 409 với `error.code = CONTRACT_SERIAL_CONFLICT`, `error.message` và `error.conflicts[]` nếu trùng. Giữ 201 khi tạo, 200 khi cập nhật thành công. Dữ liệu dòng sai định dạng trả 400. |
| Chốt nhập kho | Giữ kiểm tra cuối với đàn trong kho và các dòng phiếu nhập. Kiểm tra sớm không giữ chỗ serial. Một giao dịch khác có thể nhập đàn sau khi lưu hợp đồng. |

Mã lỗi theo dòng đề xuất là `SERIAL_ALREADY_IN_STOCK` và `SERIAL_DUPLICATED_IN_CONTRACT`. Dùng số dòng bắt đầu từ 1 của tài liệu, không đánh số lại theo trang hoặc bộ lọc. Nếu có cả hai lỗi, hiển thị cả hai.

**Điểm cần chú ý khi triển khai**

- Dùng chung logic kiểm tra trong Application cho Query xem trước và Command lưu, qua MediatR và `IInstrumentRepository.FindExistingSerialNumbersAsync`. Truy vấn theo lô, không tải toàn bộ kho về trình duyệt. Không yêu cầu có ID phiếu nhập tại bước tạo hợp đồng.
- [SalesContractManagement](../frontend/pianobeauty-web/src/components/admin/SalesContractManagement.jsx#L1991) đang gọi tạo nhà cung cấp trước khi lưu. Backend cũng gọi `EnsureSupplierExistsAsync`. Đưa việc tạo nhà cung cấp về sau kiểm tra tại backend để tránh lưu dữ liệu phụ khi từ chối hợp đồng.
- [SalesContractsController](../backend/PianoBeauty.API/Controllers/SalesContractsController.cs#L93) đang quy mọi lỗi lưu về 400 `INVALID_CONTRACT_NO`. [salesContractService](../frontend/pianobeauty-web/src/services/salesContractService.js#L436) chỉ giữ thông báo lỗi. Cần chuyển đúng mã 409 và danh sách lỗi đến giao diện.

## 5. Tiêu chí nghiệm thu

| Mã | Dữ liệu hoặc thao tác | Kết quả mong đợi |
|---|---|---|
| GB01 | Cùng nhà cung cấp, thiếu U3/S01, hợp đồng mới U3/S02, khác năm và tình trạng | Khớp 1 cây, giữ S02 |
| GB02 | Cùng serial nhưng khác model, hoặc thiếu model | Không tự ghép |
| GB03 | Cùng model nhưng khác nhà cung cấp, đã khấu trừ hoặc đã bù đủ | Không báo giao bù |
| GB04 | Thiếu 1 U3, có 2 U3, dòng giá 0 đứng sau dòng có giá | Chọn dòng giá 0, dòng kia là mua mới |
| GB05 | Thiếu 3 U3, có 2 U3 tính tiền, khoản thiếu lặp ở phiếu và Invoice | Báo 2 cây bù có tính tiền, dự kiến còn 1, không đếm đôi |
| SR01 | Kho có JALMO2192, hợp đồng có ` jalmo2192 `, kể cả khác model | Báo đúng dòng ngay khi xem trước, chặn lưu |
| SR02 | Đúng model giao bù nhưng serial đã có trong kho | Đồng thời hiện nhãn giao bù và lỗi trùng. Không cho lưu |
| SR03 | Hai dòng cùng serial mới, một dòng khác trùng kho | Hiện đủ lỗi. Sửa hết và kiểm tra lại thành công mới cho lưu |
| SR04 | Gọi thẳng API lưu hoặc kho phát sinh serial sau khi xem trước | Trả 409, không ghi hợp đồng hoặc nhà cung cấp. Ghi đè thất bại giữ nguyên bản cũ |
| SR05 | Kiểm tra bị lỗi mạng hoặc phản hồi cũ về sau khi sửa serial | Không mở khóa lưu theo kết quả cũ. Giữ dữ liệu và cho thử lại |
| SR06 | Serial hợp lệ khi lưu, sau đó đàn được nhập từ phiếu khác | Bước nhập vẫn chặn trùng. Không tạo thêm đàn |
| HT01 | Hợp đồng hợp lệ có đàn, phụ kiện và linh kiện | Lưu, nhận Invoice, chốt nhập bình thường. Phụ kiện và linh kiện giữ quy tắc cũ |

## 6. Các quyết định đã chốt

1. **Đề xuất chặn lưu toàn bộ hợp đồng** nếu có serial trùng kho hoặc lặp trong chính hợp đồng. Không cho xác nhận bỏ qua lỗi.
2. **Đề xuất chỉ so model trong cùng nhà cung cấp**, kể cả khác hãng nếu mã model giống hệt. Khi nhiều dòng cùng khớp, ưu tiên dòng giá 0 và khoản thiếu cũ nhất.
3. **Đề xuất giới hạn lần sửa này ở nhận diện và kiểm tra sớm**. Chưa thay đổi cơ chế tất toán hàng bù, chưa giữ chỗ serial giữa các hợp đồng chưa nhập, chưa hồi tố hoặc tự sửa hợp đồng và Invoice đã lưu. Các chứng từ cũ như trường hợp JALMO2192 cần quyết định riêng nếu muốn mở luồng sửa sau khi đã nhận Invoice.
