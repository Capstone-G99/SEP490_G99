# Tích hợp frontend với backend

## Cấu hình chạy local

1. Cấu hình MySQL và `Jwt:Secret` theo [SETUP_GUIDE.md](../SETUP_GUIDE.md) và [KAN-25-JWT-LOGIN.md](../backend/KAN-25-JWT-LOGIN.md).
2. Chạy backend từ thư mục `backend`: `dotnet run --project PianoBeauty.API --launch-profile http`. Profile `http` dùng `http://localhost:5000`; kiểm tra `http://localhost:5000/health` và `http://localhost:5000/swagger`.
3. Sao chép `frontend/pianobeauty-web/.env.example` thành `.env.local`. Sửa `VITE_API_BASE_URL` nếu backend chạy cổng khác. Khởi động lại Vite sau khi sửa biến môi trường.
4. Chạy frontend từ `frontend/pianobeauty-web`: `npm.cmd install` (nếu chưa có dependencies), sau đó `npm.cmd run dev`. Trên PowerShell của Windows, dùng `npm.cmd` nếu `npm.ps1` bị chặn bởi Execution Policy.
5. Đăng nhập bằng tài khoản development được backend seed khi chạy ở môi trường Development. Thông tin tài khoản nằm trong tài liệu KAN-25; không đặt mật khẩu trong mã frontend.

## Luồng gọi API

`Login.jsx` → `authService.login` → `axiosClient` → `POST /api/v1/auth/login` → `authStorage.saveSession`. Module `authStorage.js` là nơi duy nhất quản lý `accessToken` và `user` trong `localStorage`. Các service khác dùng cùng `axiosClient`, tự gắn `Authorization: Bearer <token>`. Khi endpoint được bảo vệ trả 401, frontend xóa phiên và chuyển về trang đăng nhập.

URL gốc nằm trong `VITE_API_BASE_URL`. Đường dẫn endpoint được tập trung ở `src/api/endpoints.js`. Đường dẫn như `/api/v1/auth/login` là hợp đồng API, còn host/port là cấu hình môi trường.

| Màn hình | Service | API đọc dữ liệu |
| --- | --- | --- |
| Đăng nhập | `authService.js` | `POST /api/v1/auth/login` |
| Nhân sự | `userService.js` | `GET /api/v1/users`, `GET /api/v1/roles` |
| Nhạc cụ | `instrumentService.js`, `masterDataService.js` | `GET /api/v1/instruments`, brands, models, locations |
| Danh mục | `masterDataService.js` | instrument types, brands, instrument models |
| Nhà cung cấp và lô | `supplyService.js` | suppliers, batches, batch details |
| Vị trí kho | `masterDataService.js`, `instrumentService.js` | warehouses, warehouse locations, instruments |
| Dashboard | `dashboardService.js` | instruments, repair orders, receiving records và danh mục liên quan |

Các API trả dữ liệu trực tiếp trong `response.data`. `GET /users` và `GET /instruments` trả đối tượng phân trang có `items`, `total`, `page`, `pageSize`; API danh mục trả mảng. `instrumentAdapter.js` đổi ID và trạng thái của backend thành dữ liệu hiển thị trong bảng nhạc cụ mà không thay cấu trúc JSX/CSS.

## Chức năng đã nối ghi dữ liệu

- Nhân sự: tạo, cập nhật thông tin, đổi vai trò.
- Nhạc cụ: tạo, cập nhật, xóa. Mã đàn và model là bắt buộc.
- Danh mục: tạo và sửa loại nhạc cụ, thương hiệu, model.
- Lô hàng: tạo mới.
- Vị trí kho: tạo mới.

## Giới hạn hiện tại

- Backend chưa có API doanh thu, đơn bán hàng, sức chứa vị trí hoặc sơ đồ tọa độ kho. Dashboard hiển thị dấu `—`/thông báo thiếu dữ liệu tương ứng; sơ đồ kho hiển thị vị trí thực theo kho thay cho số ô mẫu.
- Luồng kiểm kê của quản lý/nhân viên vẫn dùng `localStorage`; backend hiện không có controller cho nhiệm vụ kiểm kê. Chưa thể đồng bộ luồng đó sang API.
- Luồng quên mật khẩu/OTP chưa có endpoint trong `AuthController`.
- Form nhập Excel và phần chi tiết phiếu tiếp nhận trong giao diện cũ chưa có ánh xạ hoàn chỉnh với API; không dùng dữ liệu mẫu làm bằng chứng đã lưu.
- Thông tin kỹ năng, địa điểm làm việc, ngày gia nhập tùy chỉnh và đổi mật khẩu nhân sự không có trong DTO người dùng của backend. Các trường không hỗ trợ được khóa trong form sửa.
- Ảnh nhạc cụ chưa có API upload nên chỉ là xem trước trên trình duyệt.

## Kiểm tra

Chạy `npm.cmd run build` trong `frontend/pianobeauty-web`. Để kiểm thử đầu cuối, cần backend và MySQL chạy; sau khi đăng nhập, dùng DevTools → Network để xác nhận các request `/api/v1/...` trả 200 và có header Bearer. Nếu 401, kiểm tra token; nếu 403, kiểm tra quyền role; nếu request không tới backend, kiểm tra `VITE_API_BASE_URL` và cổng chạy.
