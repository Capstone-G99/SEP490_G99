# FE9 / FE10 — Round 3 retest

Chạy từ root repository: `node tests/e2e/fe9-fe10/round3.cjs`.

Đây là 15 case Failed được sửa và chạy lại ngày 13/12/2026. `cases.json` chứa nội dung mới; `cases.cjs` chứa assertion UI/API, `reports.cjs` chứa fixture báo cáo. Không dùng response giả để đánh Passed cho báo cáo thực; interception chỉ dùng case loading/error.

Phụ thuộc đã có tại root: `@playwright/test`, Chromium, `mysql2`. API và frontend phải chạy đúng code đã build.

Môi trường riêng lấy từ `FE910_ENV`, mặc định `.codex-tmp/fe910-r3/environment.json` với `api`, `ui`, `database`. Database phải là schema test có tên `codex_fe9fe10_<timestamp>`. Script từ chối SQL trên database nghiệp vụ. Thông tin kết nối lấy từ local .NET user-secrets hoặc `FE910_CONNECTION`; không ghi secret vào repo.

Tài khoản/fixtures được giữ riêng trong `.codex-tmp/fe9-fe10/credentials.json` và `fixtures.json` của môi trường test đã chuẩn bị. Cần ADMIN, BUSINESS_OWNER, WAREHOUSE_STAFF, REPAIR_TECHNICIAN, SALE_STAFF, ACCOUNTANT. Mỗi account có email/id/password hoặc dùng password test chung trong file. Không dùng tài khoản thật để khóa/đổi password. Không commit các file riêng này.

`FE910_ONLY` chọn danh sách ID phân cách bằng dấu phẩy. `FE910_OUTPUT` đổi thư mục bằng chứng. Mỗi case tạo screenshot UI, JSON API đã che credentials và trace nội bộ. Trace có thể chứa request nhạy cảm, không phân phối trace thô. Gói screenshot giao người dùng chỉ gồm ảnh, bằng chứng đã che và kết quả.

Case sửa phạm vi: shared phone; management theo permission; report theo report.read; tồn đàn+linh kiện theo số lượng; repair và audit theo tiến độ; export chỉ tối đa 500 hoạt động và phải thông báo rõ. Không xem các chỉ tiêu tiền/cost/turnaround/variance chưa được hỗ trợ là đã kiểm thử Passed.
