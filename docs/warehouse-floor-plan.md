# Cấu hình mặt bằng kho

Mở **Quản lý kho → Vị trí lưu kho → Cấu hình mặt bằng**. Lần đầu là khung trắng. Có thể nạp bố trí tham khảo theo ảnh đã cung cấp; bản tham khảo chưa tạo vị trí kho.

Từ mặt bằng đã lưu, bấm một dãy để chuyển sang tab vị trí tương ứng, mở rộng khu vực chứa dãy, cuộn đến và làm nổi bật dãy. Bộ lọc cũ được xóa để dãy luôn hiện ra. Chỉ khi bấm vào một ô/kệ trong danh sách vị trí mới mở chi tiết vị trí đó.

Dãy đàn cơ/điện hiển thị từng ô vuông: xanh lá là trống, tím đậm là đang có đàn. Các ô theo đúng vị trí trái/phải trong danh sách, giữ khoảng trống khi chưa tạo ô. Dãy nằm ngang có hai hàng, dãy dựng dọc có hai cột tương ứng. Kích thước ô tự co theo khung dãy. Rê chuột lên ô để xem số và trạng thái; bấm vẫn chọn cả dãy. Dãy mới trong cấu hình xem trước các ô trống theo số lượng dự kiến.

Dãy thanh lý chỉ hiện tổng số đàn; dãy phụ kiện hiện tổng số lượng tồn (cộng `stockQuantity`, không đếm số loại). Dãy linh kiện hiển thị mỗi kệ bằng hình chữ nhật chia đều theo trục dài của dãy, tự co giãn khi đổi kích thước và có nhãn kệ. Kệ có linh kiện hoặc thùng chưa hết hàng được tô tím; kệ trống dùng màu nhạt.

1. Chọn **Vẽ đường chia**, kéo từ điểm đầu đến điểm cuối. Chọn **Gắn tag** để đặt tên phòng, cửa hoặc lối đi.
2. Chọn **Vẽ khu vực lưu trữ**, chọn loại rồi bấm các đỉnh liên tiếp; các cạnh được nối tự động. Bấm đỉnh đầu, nhấn Enter, nhấp đúp hoặc chọn **Khép kín khu vực** để nối cạnh cuối. Có thể nhập X/Y rồi **Thêm đỉnh theo tọa độ**. Dùng **Lùi một đỉnh** hoặc Escape để sửa/hủy vùng đang vẽ. Chấp nhận đa giác lồi/lõm, tối đa 64 đỉnh; không tự cắt cạnh. Tên khu vực là tên dùng trong các bộ chọn vị trí. Khu vực hình chữ nhật đã lưu trước đây vẫn mở được.
3. Tạo dãy bằng tên, khu vực và số ô/kệ. Dãy có sẵn xuất hiện trong danh sách chưa bố trí. Kéo dãy vào vùng hoặc chọn dãy rồi dùng trường **Đặt vào khu vực**. Chọn dãy sẽ hiện 8 tay nắm ở cạnh/góc: kéo để đổi kích thước, giữ nguyên cạnh đối diện và số ô/kệ. Tay nắm cũng hỗ trợ phím mũi tên. Kích thước tối thiểu 40 × 40; kéo dừng tại biên đa giác. Có thể di chuyển bằng phím mũi tên, xoay 90°, chỉnh kích thước và hoàn tác.
4. **Lưu cấu hình** lưu mặt bằng dùng chung và tạo/cập nhật vị trí kho trong cùng giao dịch. Hủy không áp dụng thay đổi. Hai phiên cùng chỉnh sửa sẽ được kiểm tra phiên bản trước khi lưu.

Tên dãy không trùng trong toàn kho, kể cả dãy thuộc khu vực khác hoặc chưa bố trí; bỏ khoảng trắng đầu/cuối, không phân biệt chữ hoa/thường. Số ô/kệ dãy mới phải là số nguyên từ 1 đến 200; sức chứa mỗi kệ là số nguyên từ 1 đến 1000. Giao diện báo lỗi và khóa tạo khi nhập sai; API kiểm tra lại trước khi cập nhật dữ liệu.

Khi tạo/đặt dãy, khung dãy tự thu gọn hoặc xoay để vừa khoảng trống thực tế của vùng, giữ nguyên số ô/kệ và mã vị trí hiện có. Ưu tiên bám lưới; nếu lưới quá thưa sẽ thử sát biên vùng. Không bắt buộc chừa khoảng đệm khiến vùng hẹp bị báo đầy sai. Nếu tạo chưa thành công, tên dãy vẫn được giữ để sửa và thử lại.

Thanh trên khung vẽ có **Hiện lưới**, **Bám lưới** và **Bước lưới** (5, 10, 20, 40, 50 hoặc 100). Có thể ẩn lưới nhưng vẫn bám lưới, hoặc tắt bám lưới để vẽ/di chuyển tự do. Các tùy chọn được lưu cùng sơ đồ. Lưới là tọa độ sơ đồ, chưa quy đổi sang mét.

| Loại khu vực | Cấu trúc |
| --- | --- |
| Đàn cơ, Đàn điện | Khu vực → Dãy → Ô |
| Phụ kiện, Đàn thanh lý | Khu vực → Dãy |
| Linh kiện | Khu vực → Dãy → Kệ (sức chứa thùng) |
| Khu vực làm đàn cơ, Khu vực làm đàn điện | Khoảng trống có tên trên mặt bằng, không chia dãy/ô/kệ |

Hai khu vực làm đàn được chọn trong **Loại khu vực** khi vẽ hoặc chỉnh sửa vùng, tương tự một phòng trống. Chúng chỉ lưu trong mặt bằng, không tạo bản ghi vị trí kho và không xuất hiện trong bộ chọn khu vực khi tạo/đặt dãy. Bố trí tham khảo có sẵn cả hai vùng này. Muốn đổi vùng đang có dãy thành khu vực làm đàn, cần bỏ các dãy khỏi vùng trước.

Các vùng lưu trữ và khu vực làm đàn không chồng nhau. Khi vẽ, đỉnh/cạnh mới không được đi vào vùng đã có; khi khép kín cũng không được bao quanh vùng cũ. Đường chia không được bắt đầu, kết thúc hoặc đi xuyên bên trong vùng. Cho phép chung đường biên hoặc chạm đỉnh. Quy tắc áp dụng cả khi di chuyển, đổi kích thước và lưu qua API; thao tác không hợp lệ bị chặn kèm thông báo tên khu vực. Vùng mới cũng không được bao lấy đường chia có sẵn.

Dãy phải nằm hoàn toàn trong vùng đúng cấu trúc; các dãy trong cùng vùng không được chồng nhau. Tọa độ dùng để bố trí sơ đồ, chưa quy đổi thành mét.

Vị trí cũ có nhãn Mới/Cũ không được tự suy diễn thành đàn cơ/điện. Đưa cả dãy vào vùng tương ứng để phân loại. Việc này giữ mã vị trí và liên kết với hàng đang lưu. Bỏ dãy khỏi sơ đồ hoặc xóa vùng không xóa vị trí kho; dãy trở lại danh sách chưa bố trí.

`warehouse_floor_plans` lưu một mặt bằng dùng chung: ID, phiên bản, tài liệu JSON và thời gian cập nhật. `WarehouseLocations` tiếp tục lưu khu vực/dãy/ô/kệ và được dùng cho nhập kho, kiểm kê, hàng tồn. API: `GET/PUT /api/v1/warehouse-floor-plan`, dùng quyền đọc/ghi danh mục hiện có. Bảng được bổ sung khi API khởi động và có migration `20261108010000_AddWarehouseFloorPlan`.

Sắp xếp thông minh trên các vùng cơ/điện chỉ lấp ô trống trong cùng vùng và dãy; giữ cấu hình mặt bằng và không đổi lại phân loại Mới/Cũ.
