# Rà soát thay đổi nghiệp vụ ngày 14/10/2026

Trạng thái: đặc tả và kế hoạch đã được người dùng yêu cầu triển khai. Mã nguồn, các quy tắc đang áp dụng, migration và kết quả kiểm chứng được ghi tại [hướng dẫn triển khai](business-implementation-guide-2026-10-14.md). Nội dung dưới đây giữ lại cơ sở yêu cầu và các đề xuất trước triển khai để đối chiếu.

## Phạm vi và tiêu chí chấp nhận

| Yêu cầu | Kết quả cần đạt |
| --- | --- |
| 1, 3, 7 | Danh sách kho nhóm theo Condition–Brand–Model–Version. Giá nhập dùng chung trong nhóm; phát sinh phiên bản khi giá nhập thay đổi. Owner cấu hình giá bán. Đàn nhập dư có giá nhập 0 VNĐ, được nhận diện và tách nhóm riêng. |
| 2, 8 | Giá linh kiện thuộc dòng PO và được lưu trên thùng/lô nhập. Một linh kiện có các nhánh giá nhập, tổng số thùng và số đơn vị còn lại theo giá. Không lấy giá danh mục làm giá vốn tiêu hao. |
| 4, 11 | Technician đề xuất không thể sửa; chỉ khi Owner duyệt mới chuyển Condition thành Không thể sửa chữa và Status thành Chờ thanh lý. Áp dụng cả kiểm định nhập và kiểm định sửa chữa. |
| 5 | Gộp quyền Manager vào Owner, chuyển tài khoản Manager hiện hữu và cập nhật API, giao diện, dữ liệu khởi tạo. |
| 6 | Owner duyệt sự cố xuất: đàn trầy xước chuyển Cũ/Chờ sửa chữa và ở lại kho; đàn mất chuyển Mất. Đổi đàn đưa đơn về soạn hàng. Hoàn tất xuất yêu cầu ít nhất một sản phẩm thực sự được xuất. |
| 9 | Nhánh quản lý nhân viên cho Owner cấu hình mức lương. Kế toán theo dõi khoản lương theo kỳ với trạng thái Đã thanh toán/Chưa thanh toán. |
| 10 | Rà soát kiểm kê: giao việc, chốt phạm vi, ghi nhận thực tế, duyệt sai lệch, điều chỉnh kho và lịch sử. Kiểm kê vẫn cần định danh từng đàn và từng thùng dù màn hình tồn kho hiển thị theo nhóm. |
| 11, 12 | Đề xuất linh kiện theo giá tăng dần, rồi số đơn vị còn trong thùng tăng dần; quy trình sửa phải phân biệt đề xuất, giữ chỗ, bàn giao, tiêu hao thực tế và hoàn trả. Duyệt/chốt lặp lại không trừ kho lần hai. |
| 13 | Review của Owner cảnh báo khi chi phí sửa ước tính vượt giá bán đã cấu hình; cần thể hiện trường hợp chưa có giá bán. |
| 14 | Luồng thanh lý cho phép chọn Không thể sửa chữa/Chờ thanh lý; giữ lịch sử và phân biệt với xuất bán thông thường. |
| 15 | Role Kế toán ghi nhận thu/chi, nguồn tiền, lương theo cấu hình Owner và báo cáo tài chính. Phân tích Bán sỉ/Bán lẻ: giá vốn, doanh thu, lợi nhuận gộp, chi phí, lợi nhuận thuần, biên lợi nhuận. Theo dõi giao hàng, thanh toán, hoàn tiền và hoàn thành đơn sau khi Owner duyệt. |
| Bổ sung | Nhận hàng hoàn từ đơn xuất bằng chứng từ riêng, tách khỏi nhập nhà cung cấp; liên kết đơn và từng sản phẩm, kiểm định trước khi đưa về tồn khả dụng. |

## Phát hiện trong mã nguồn

- `backend/PianoBeauty.Domain/Entities/Instrument.cs`: giá nhập và giá vốn hiện ở từng đàn, chưa có tham chiếu nhóm phiên bản giá hoặc giá bán.
- `backend/PianoBeauty.Domain/Entities/SparePart.cs`: `UnitPrice` và tồn tổng hiện ở danh mục linh kiện.
- `backend/PianoBeauty.Domain/Entities/BatchItem.cs`: dòng PO có giá đề xuất, số thùng và số lượng mỗi thùng; là điểm cần liên kết với lô/thùng thực nhập.
- `backend/PianoBeauty.Application/Features/Inventory/Commands/ManageOutboundOrderCommands.cs`: nhánh đàn hư hỏng khi hoàn tất xuất hiện đặt `Status = Sold` và xóa vị trí. Bộ lọc thêm/thay đàn yêu cầu `Available` cùng Condition New/Repaired.
- `backend/PianoBeauty.Application/Features/Repairs/Commands/CompleteRepairCommand.cs`: hoàn tất sửa đặt Condition Used và Status Repaired. Cần đối chiếu với bộ lọc xuất nói trên.
- Giao diện còn nhiều nhãn và bước duyệt Manager; không thể gộp role chỉ bằng thay nhãn.
- Rà soát sơ bộ chưa đủ để kết luận luồng kiểm kê hoặc tiêu hao linh kiện hiện tại đúng/sai; cần truy vết API, nơi lưu dữ liệu, quyền và các giao dịch liên quan.

## Đề xuất thiết kế cần xác nhận

1. Giữ định danh từng đàn phục vụ serial, kiểm kê, sửa chữa và lịch sử; nhóm giá phục vụ danh sách kho và cấu hình giá bán.
2. Lưu nguồn PO, dòng PO, ngày thực nhập, giá đơn vị và dấu nhập dư. FIFO dùng ngày thực nhập xuyên các phiên bản giá, có khóa phụ ổn định khi trùng ngày.
3. Giá phiên bản là giá lịch sử. Khi Condition thay đổi sau sửa chữa hoặc sự cố, vẫn phải bảo toàn nguồn nhập và giá vốn ban đầu.
4. Lô/thùng linh kiện lưu giá nhập lịch sử và tồn khả dụng. Giá vốn sửa chữa tính từ đơn vị thực tiêu hao trong các lô đó.
5. Duyệt sự cố và chuyển trạng thái kho phải là giao dịch nguyên tử, ghi người duyệt và lịch sử. Technician/warehouse staff không tự áp dụng quyết định của Owner.

## Các quyết định còn mở

- “Verse” được hiểu là phiên bản giá: cần chốt cách đánh số và trường hợp giá quay lại mức giá cũ có tạo phiên bản mới hay không.
- Giá bán cấu hình theo nhóm phiên bản hay theo Condition–Brand–Model chung?
- Giá sửa ước tính gồm linh kiện, công thợ và chi phí nào khác?
- Kỳ lương và ngày hiệu lực của mức lương Owner cấu hình; đề xuất chụp mức lương theo kỳ, không tự tính theo giờ/sản phẩm/chấm công.
- Thời điểm ghi nhận doanh thu/giá vốn; đề xuất khi xác nhận giao hàng, tách khỏi thời điểm thu tiền.
- Nguồn tiền là quỹ tiền mặt/tài khoản ngân hàng hay còn bao gồm nguồn vốn khác?
- Có cho phép hoàn một phần đơn, thanh toán/hoàn tiền nhiều lần không? Đề xuất hỗ trợ để không phải thay mô hình dữ liệu sau này.
- Chi phí chung phân bổ Bán sỉ/Bán lẻ theo cách nào? Đề xuất để riêng chi phí chưa phân bổ; không tự chia khi chưa có quy tắc.

## Phạm vi kế toán đã được người dùng xác nhận

- Kế toán ghi nhận thu/chi; Owner cấu hình lương, kế toán theo dõi thanh toán lương.
- Đơn xuất có lựa chọn Bán sỉ/Bán lẻ.
- Báo cáo có giá vốn, doanh thu và lợi nhuận theo hai mô hình, cùng tổng doanh thu, lợi nhuận gộp, chi phí, lợi nhuận thuần và biên lợi nhuận.
- Sau khi Owner duyệt đơn xuất, kế toán theo dõi/cập nhật Đã giao, Hoàn hàng, Đã thanh toán, Chưa thanh toán, Đã hoàn tiền, Chưa hoàn tiền, Hoàn thành đơn hàng và Chưa hoàn thành đơn hàng.
- Nhập hàng hoàn từ đơn xuất là luồng riêng với nhập hàng nhà cung cấp.

## Thiết kế đơn xuất và trạng thái kế toán đề xuất

Không dùng một trường Status chứa toàn bộ các trạng thái trên. Một đơn có thể đồng thời Đã giao, Chưa thanh toán và Chưa hoàn thành.

| Trục | Giá trị hiển thị và quy tắc |
| --- | --- |
| Quy trình kho | Nháp → Chờ duyệt → Soạn hàng → Chờ review → Được phép xuất → Đã xuất; sự cố/thay đàn quay về soạn hàng. Tên/mã cuối cùng cần đối chiếu hệ thống hiện tại. |
| Mô hình bán | Bán sỉ hoặc Bán lẻ, bắt buộc trước duyệt. Thay sau duyệt cần kiểm soát và lưu lịch sử. |
| Giao hàng | Chưa giao, Đã giao, Hoàn hàng; nếu hỗ trợ hoàn một phần, lưu chi tiết số lượng/sản phẩm đã giao và đã hoàn. |
| Thanh toán | Chưa thanh toán/Đã thanh toán, suy ra từ tiền thực thu sau điều chỉnh. Thu một phần vẫn Chưa thanh toán, có số tiền đã thu và còn phải thu. |
| Hoàn tiền | Chưa hoàn tiền/Đã hoàn tiền khi phát sinh nghĩa vụ hoàn; đơn không có nghĩa vụ hoàn hiển thị Không áp dụng. Hoàn một phần vẫn còn số tiền phải hoàn. |
| Hoàn thành | Chưa hoàn thành/Hoàn thành đơn hàng. Chỉ hoàn thành khi giao/hoàn đã được xử lý và các khoản phải thu/phải hoàn đã tất toán. |

Kế toán được ghi nhận nghiệp vụ sau Owner duyệt; ghi nhận giao hàng không tự thay thế xác nhận xuất kho của warehouse staff. Kho xác nhận thực nhận hàng hoàn; kế toán ghi nhận điều chỉnh tiền và báo cáo. Đề xuất suy ra trạng thái tiền từ chứng từ thu/chi thay vì chỉ cho bật/tắt nhãn.

Giá bán Owner cấu hình là giá tham chiếu. Mỗi dòng đơn lưu giá bán thực tế và mô hình bán tại thời điểm duyệt; thay cấu hình sau đó không sửa đơn lịch sử. Sự khác biệt Bán sỉ/Bán lẻ trước hết là phân nhóm doanh thu/chi phí và giá bán thực tế; chưa có yêu cầu áp dụng hai công thức giá vốn khác nhau.

## Luồng nhận hàng hoàn đề xuất

1. Tạo yêu cầu hoàn liên kết đơn xuất đã giao, chọn từng đàn và lý do; không tạo PO nhà cung cấp.
2. Kiểm tra đàn thuộc đơn, chưa được nhận hoàn cho lần xuất đó và số lượng hoàn không vượt lượng thực giao.
3. Warehouse staff thực nhận theo serial, tình trạng, ngày nhận, vị trí; ghi nhận phiếu nhập hoàn riêng.
4. Đưa đàn vào Chờ kiểm định, chưa được đề xuất xuất ngay. Technician kiểm định; Owner duyệt kết quả nếu phát sinh sửa chữa/không thể sửa.
5. Đàn đạt yêu cầu về tồn khả dụng; đàn cần sửa về Cũ/Chờ sửa chữa; đàn không thể sửa sau duyệt về Không thể sửa chữa/Chờ thanh lý.
6. Kế toán ghi điều chỉnh doanh thu/nghĩa vụ hoàn tiền theo phần hoàn được chấp nhận, rồi ghi chứng từ chi hoàn tiền. Nhận lại đàn và hoàn tiền là hai sự kiện riêng.
7. Đối chiếu lượng giao, lượng hoàn, tiền thu, tiền phải hoàn và tiền đã hoàn để chốt đơn.

Đề xuất bảo toàn nguồn nhập và giá vốn của đàn hoàn, đồng thời lưu ngày tái nhập riêng. Việc dùng ngày nhập gốc hay ngày tái nhập cho FIFO sau hoàn cần chốt; không sửa ngày nhập gốc để mất lịch sử. Hàng hoàn sửa rồi bán lại phải tránh tính giá vốn hai lần.

## Báo cáo và công thức quản trị đề xuất

Các công thức này phục vụ thiết kế chức năng, không phải xác nhận tuân thủ chuẩn báo cáo tài chính pháp định.

| Chỉ tiêu | Định nghĩa đề xuất |
| --- | --- |
| Doanh thu thuần | Giá bán thực tế của hàng đã giao, trừ giảm giá và phần doanh thu bị điều chỉnh do hoàn được chấp nhận. Cách xử lý thuế cần chốt trước triển khai. |
| Giá vốn | Giá nhập lịch sử của hàng đã giao + chi phí sửa thực tế được tính vào giá vốn, trừ giá vốn phần hàng hoàn được nhập lại theo chính sách đã chốt. |
| Lợi nhuận gộp | Doanh thu thuần − Giá vốn. |
| Chi phí vận hành | Các chi phí được ghi nhận trong kỳ, gồm lương; loại trừ mua hàng đã tính vào tồn kho/giá vốn và chi hoàn tiền đã điều chỉnh doanh thu để tránh tính trùng. |
| Lợi nhuận thuần | Lợi nhuận gộp − Chi phí vận hành trong phạm vi quản trị được chọn. |
| Biên lợi nhuận gộp | Lợi nhuận gộp / Doanh thu thuần × 100%. |
| Biên lợi nhuận thuần | Lợi nhuận thuần / Doanh thu thuần × 100%. Khi doanh thu bằng 0, hiển thị Không áp dụng. |
| Dòng tiền | Tổng thu thực tế − Tổng chi thực tế theo quỹ/tài khoản và kỳ; tách với lợi nhuận. |

Hiển thị cả hai biên lợi nhuận để làm rõ “Biên LN”. Báo cáo lọc theo kỳ, Bán sỉ/Bán lẻ, nguồn tiền và loại nghiệp vụ; có tổng toàn hệ thống. Chi phí chưa phân bổ giữ dòng riêng, không làm tổng lợi nhuận theo hai mô hình có vẻ đầy đủ khi chưa phân bổ.

Lương: Owner cấu hình số tiền và ngày hiệu lực; khoản lương kỳ lưu bản chụp mức lương. Kế toán tạo/ghi nhận chi lương với nguồn tiền, ngày trả và chứng từ. Thanh toán lương cập nhật khoản phải trả và dòng tiền, không ghi chi phí lương lần thứ hai.

## Phân quyền đề xuất

| Vai trò | Trách nhiệm |
| --- | --- |
| Owner | Quyền Manager hiện hữu, giá bán, mức lương, duyệt nhập/sự cố/không thể sửa/xuất/điều chỉnh tồn và xem báo cáo. |
| Warehouse staff | Nhận hàng nhà cung cấp, nhận hoàn, soạn/xuất, báo sự cố, kiểm kê; không tự duyệt. |
| Repair Technician | Kiểm định, đề xuất sửa/không thể sửa, nhu cầu và tiêu hao/hoàn trả linh kiện; không tự duyệt kết luận thanh lý. |
| Kế toán | Thu/chi, nguồn tiền, thanh toán lương, theo dõi trạng thái đơn sau duyệt, hoàn tiền và báo cáo; không cấu hình lương hoặc tự điều chỉnh tồn. |

## Mô hình dữ liệu đề xuất

Đây là mô hình khái niệm; tên bảng/API sẽ chốt sau khi truy vết đầy đủ schema hiện tại.

- Nhóm/phiên bản giá đàn: Condition, Brand, Model, Version, giá nhập, giá bán tham chiếu, dấu nhập dư, lịch sử cấu hình. Từng đàn tham chiếu nguồn giá, vẫn có serial và lịch sử Condition.
- Lô/thùng linh kiện: linh kiện, dòng PO, phiếu nhập, giá đơn vị lịch sử, số lượng đầu kỳ/còn lại/giữ chỗ, vị trí.
- Dòng tiêu hao sửa chữa: đơn sửa, thùng/lô, số lượng thực dùng và đơn giá lịch sử; hoàn trả liên kết lần bàn giao.
- Mở rộng đơn xuất: mô hình bán, giá bán thực tế từng dòng, các trục trạng thái, ngày giao và sự kiện kế toán.
- Phiếu nhập hoàn và dòng hoàn: liên kết đơn/dòng xuất/từng đàn, tình trạng thực nhận, kiểm định và kết quả duyệt.
- Nhân viên, lịch sử mức lương và khoản lương theo kỳ: tiền phải trả/đã trả, ngày hiệu lực, chứng từ chi.
- Nguồn tiền, chứng từ thu/chi, dòng phân bổ: số tiền, ngày, loại, tham chiếu nghiệp vụ, người ghi nhận, lịch sử sửa/hủy. Một chứng từ không được tính đồng thời như hai giao dịch.
- Nhật ký sự kiện: người thao tác/duyệt, thời gian, giá trị trước/sau và liên kết chứng từ.

## Rà soát kiểm kê và sửa chữa cần thực hiện

Kiểm kê: xác định dữ liệu hiện ở backend hay trình duyệt; phạm vi theo kho/vị trí; snapshot và giao dịch phát sinh trong lúc kiểm; định danh từng đàn/thùng; hàng giữ chỗ/đang sửa/chờ thanh lý/hàng hoàn; thiếu/thừa/hư hỏng; duyệt và chốt nguyên tử; không tạo điều chỉnh hai lần. Không cập nhật tồn chỉ dựa vào tổng nhóm mà bỏ mất serial hoặc nguồn giá.

Sửa chữa: truy vết từ kiểm định → đề xuất → Owner duyệt → yêu cầu linh kiện → kho bàn giao → technician thực dùng/hoàn dư → nghiệm thu → về tồn khả dụng hoặc chờ thanh lý. Phải thống nhất Condition và Status với bộ lọc xuất. Cảnh báo giá sửa cao hơn giá bán dùng giá bán của nhóm hiện tại, lưu thời điểm tính; chưa có giá bán thì hiển thị thiếu dữ liệu.

## Kịch bản nghiệm thu trọng yếu

1. Cùng Condition–Brand–Model nhập hai giá: hai phiên bản; xuất chọn đàn nhập lâu hơn dù giá cao hơn.
2. PO 10 đàn, nhận 12: 10 đàn đúng giá PO, 2 đàn nhập dư giá 0 và nhóm riêng; nhận nhiều đợt không tính dư sai.
3. Cùng linh kiện hai giá, mỗi giá nhiều thùng: ưu tiên giá thấp, sau đó thùng ít đơn vị; tiêu hao đúng lô và đúng giá vốn.
4. Technician báo không thể sửa: trước duyệt chưa thanh lý; sau Owner duyệt đúng Condition/Status và được chọn trong luồng thanh lý.
5. Đơn chỉ có đàn mất/hỏng: không được hoàn tất xuất 0 sản phẩm. Thay đàn phải soạn lại, không đưa đàn lỗi thành Sold.
6. Hoàn tất sửa và hoàn trả linh kiện dư: đàn được chọn xuất theo quy tắc; tồn và giá vốn đúng, thao tác lặp không trừ thêm.
7. Đổi giá bán/mức lương sau khi chốt: đơn và khoản lương lịch sử không đổi.
8. Đã giao nhưng chưa thu tiền: doanh thu quản trị và dòng tiền thể hiện riêng theo chính sách được duyệt.
9. Hoàn một phần, nhận lại trước và hoàn tiền sau: đúng tồn, doanh thu điều chỉnh, phải hoàn và trạng thái từng trục.
10. Nhận hoàn/thu tiền/chi lương lặp hoặc hai người thao tác đồng thời: không nhân đôi tồn/tiền; người không có quyền bị từ chối.
11. Báo cáo Bán sỉ + Bán lẻ đối chiếu tổng doanh thu/giá vốn; chi phí chung chưa phân bổ hiển thị riêng; doanh thu 0 không chia cho 0.
12. Kiểm kê đang có xuất/nhận hoàn/sửa: điều chỉnh chỉ theo sai lệch đã đối chiếu và được duyệt.

## Thứ tự triển khai đề xuất

| Giai đoạn | Công việc | Đầu ra để duyệt/nghiệm thu |
| --- | --- | --- |
| 0. Chốt đặc tả | Truy vết API/giao diện/DB; chốt các quyết định mở và bảng trạng thái, phân quyền. | Đặc tả đã duyệt, sơ đồ dữ liệu, danh sách ảnh hưởng và quy tắc báo cáo. |
| 1. Nền dữ liệu/quyền | Nhóm phiên bản giá, lô/thùng theo PO, lịch sử giá bán; gộp Owner và thêm Kế toán. | Migration có đối chiếu dữ liệu cũ, quyền được kiểm tra cả API và UI. |
| 2. Nhập/kho | Nhập dư giá 0, giá theo PO, kho theo nhóm và các nhánh giá linh kiện. | Nhập nhiều đợt đúng số lượng/giá, kho đối chiếu được nguồn. |
| 3. Sửa/kiểm kê | Vòng đời sửa, duyệt không thể sửa, phân bổ/tiêu hao/hoàn dư, cảnh báo chi phí; kiểm kê. | Các kịch bản tồn, trạng thái và giá vốn đạt; không xử lý lặp. |
| 4. Xuất/hoàn | Sự cố, thay đàn, FIFO, thanh lý, Bán sỉ/Bán lẻ; nhập hoàn riêng và kiểm định. | Không xuất đơn rỗng; truy vết được từng đàn qua xuất và hoàn. |
| 5. Kế toán | Nguồn tiền, thu/chi, lương theo kỳ, trạng thái tiền/giao/hoàn thành; báo cáo. | Đối chiếu chứng từ, dòng tiền, tồn/giá vốn và báo cáo theo mô hình bán. |
| 6. Chuyển đổi/nghiệm thu | Chạy thử dữ liệu cũ, kiểm tra quyền và đầu-cuối; hướng dẫn sử dụng. | Báo cáo sai lệch chuyển đổi, kết quả nghiệm thu và phương án quay lui. |

Chuyển đổi dữ liệu: không suy đoán giá PO/ngày nhập khi dữ liệu cũ thiếu; lập danh sách cần đối chiếu. Không lấy UnitPrice danh mục áp cho toàn bộ tồn cũ khi chưa có chứng cứ. Các đơn cũ thiếu mô hình bán phải được phân loại hoặc hiển thị Chưa phân loại, không mặc định Bán lẻ. Chuyển tài khoản Manager sang Owner phải kiểm tra các quyền bổ sung trước khi áp dụng.

Chưa đưa ước lượng ngày hoàn thành: cần rà soát chi tiết phần đang lưu phía frontend, schema và migration chưa commit trước khi xác định khối lượng. Mỗi giai đoạn phải có dữ liệu kiểm thử và tiêu chí nghiệm thu trên; chỉ chuyển sang triển khai khi người dùng yêu cầu.

Workspace có các thay đổi chưa commit ở backend, migration và frontend trước khi rà soát. Không được ghi đè hoặc hoàn tác các thay đổi đó.
