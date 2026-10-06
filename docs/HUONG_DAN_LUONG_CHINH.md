# Hướng dẫn thao tác luồng chính

## 1. Đăng nhập

Mở frontend, nhập **email** và mật khẩu. Backend xác thực và trả `accessToken`, thông tin người dùng cùng role. Frontend chuyển đến trang theo role. Nút đăng xuất ở thanh bên xóa phiên và đưa về trang đăng nhập.

## 2. Quản lý nhạc cụ

Vào **Quản lý nhạc cụ** để xem danh sách từ backend. Tìm theo mã hoặc số serial, dùng phân trang để xem tiếp. Chọn **Thêm đàn mới** để nhập mã đàn, chọn thương hiệu/model/vị trí rồi lưu. Nút bút chì sửa thông tin; menu ba chấm cho phép xóa. Bảng được tải lại sau khi lưu thành công.

## 3. Quản lý nhân sự

Vào **Quản lý nhân sự** để xem tài khoản và role từ backend. Chọn **Thêm nhân sự mới** để tạo tài khoản, hoặc **Hồ sơ → Chỉnh sửa** để cập nhật. Vai trò lấy từ API roles. Trạng thái **Ngừng hoạt động** tương ứng `isActive=false`.

## 4. Danh mục

Trong **Quản lý danh mục**, chuyển giữa loại nhạc cụ, thương hiệu và model. Các bảng lấy dữ liệu thật. Dùng nút thêm để tạo bản ghi; chọn biểu tượng kính lúp trên một dòng để sửa. Khi tạo model, chọn thương hiệu và phân loại.

## 5. Nhà cung cấp và lô hàng

Màn hình lô hàng lấy danh sách nhà cung cấp và lô từ backend. Chọn lô ở bảng bên trái để xem các đàn thuộc lô; bộ lọc giúp tìm theo nhà cung cấp, loại, thương hiệu và trạng thái. Nút **Tạo lô hàng mới** gửi dữ liệu đến API batches. Nhập Excel chưa được backend hỗ trợ.

## 6. Kho và dashboard

Màn hình vị trí kho hiển thị các kho/vị trí có thật và số đàn tại từng vị trí; có thể thêm vị trí. Dashboard quản lý lấy số đàn và tình trạng từ backend. Chỉ số doanh thu/bán hàng và sức chứa kho chưa có nguồn dữ liệu backend nên được đánh dấu chưa có dữ liệu.

## 7. Các luồng chưa có API

Kiểm kê ở màn hình quản lý/nhân viên còn lưu trong trình duyệt. Quên mật khẩu, gửi OTP, nhập Excel và upload ảnh nhạc cụ chưa có luồng backend hoàn chỉnh; cần bổ sung API và hợp đồng dữ liệu trước khi sử dụng như chức năng thực.
