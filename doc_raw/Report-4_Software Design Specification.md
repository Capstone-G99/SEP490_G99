# Report 4 - Software Design Specification

# CAPSTONE PROJECT REPORT

Report 4 – Software Design Specification

– Hanoi, Aug 2026 –

## Table of Contents

# Change Log

# I. High Level Design

# 1. Software Architecture

# 2. Package Diagram

# 3. Database Design

## 3.1 table_name1

## 3.2 users

## 3.3 table_name3

# II. Detailed Code Design

# 1. <Feature/Function Name1>

## 1.1 Class Diagram

## 1.2 <Sequence Diagram Name1>

## 1.3 <Sequence Diagram Name2>

# 2. <Feature/Function Name2>

# III. Design for Non-Functional Requirements

# 1. Security Design

## 1.1  Authentication Flow

## 1.2  Authorization & RBAC Implementation

## 1.3  Data Protection

# 2. Performance & Scalability Design

## 2.1  Caching Strategy

## 2.2  Database Query Optimization

# IV. Other Design Specifications

# Change Log

| Date | A* | In charge | Change Description |
| --- | --- | --- | --- |

*A - Added M - Modified D - Deleted

# I. High Level Design

# 1. Software Architecture

# Architecture component descriptions

| No | Component | Description |
| --- | --- | --- |
| Client Tier |  |  |
| 01 | pages | Chứa các màn hình hoàn chỉnh của ứng dụng tương ứng với các route cụ thể (như Login, Dashboard, Profile,...), kết hợp các component con và layout để tạo giao diện hiển thị cho người dùng. |
| 02 | components / ui | Chứa các thành phần giao diện dùng chung, có khả năng tái sử dụng cao (như Button, Modal, Input, Table, Card,...) phục vụ cho việc lắp ráp các trang. |
| 03 | layouts | Định nghĩa cấu trúc khung giao diện dùng chung (Header, Sidebar, Footer, Navigation) cho từng nhóm trang hoặc theo vai trò người dùng (User/Admin). |
| 04 | React Router | Quản lý định tuyến (routing) phía Client, điều hướng các trang mà không cần tải lại toàn bộ trang web (SPA), hỗ trợ kiểm soát quyền truy cập và bảo vệ tuyến đường (Protected Routes). |
| 05 | Context API | Quản lý trạng thái toàn cục (Global State) của ứng dụng, chẳng hạn như thông tin phiên đăng nhập (User/Auth State), quyền hạn hoặc cài đặt giao diện/ngôn ngữ. |
| 06 | hooks / utils | Chứa các custom hooks để tái sử dụng logic xử lý state/side-effects và các hàm tiện ích trợ giúp (helper functions như format ngày tháng, tiền tệ, validation). |
| 07 | Tailwind CSS | Framework utility-first CSS cung cấp các class tiện ích để tạo kiểu giao diện, chuẩn hóa thiết kế và đảm bảo tính tương thích hiển thị linh hoạt (Responsive Design). |
| 08 | services (Axios) | Quản lý HTTP client (Axios instance), cấu hình các interceptors để tự động đính kèm JWT Bearer Token, bắt lỗi tập trung và thực hiện gửi các yêu cầu REST API (HTTPS/JSON) tới Application Tier. |
| Application Tier |  |  |
| 01 | JWT Security Filter / Authentication Middleware | Can thiệp vào pipeline của request để phân tích, giải mã và xác thực tính hợp lệ của token JWT từ Authorization header trước khi request đến được Controller. |
| 02 | API Layer (Controllers) | Điểm tiếp nhận các yêu cầu HTTP/REST JSON từ Client, kiểm tra tính hợp lệ dữ liệu đầu vào (Model Validation), ủy quyền xử lý nghiệp vụ cho tầng Application và trả về HTTP Response tương ứng. |
| 03 | Application Layer (Services & DTOs) | Chứa toàn bộ logic nghiệp vụ (Business Logic) của hệ thống, sử dụng DTO (Data Transfer Objects) để nhận/trả dữ liệu, điều phối truy vấn qua Infrastructure Layer và gọi External Services để gửi mail. |
| 04 | Domain Layer (Entities & Enums) | Tầng lõi nghiệp vụ độc lập, chứa các thực thể mô hình hóa dữ liệu (Entities) và các định nghĩa kiểu liệt kê (Enums), thể hiện quy tắc và cấu trúc dữ liệu cốt lõi của ứng dụng. |
| 05 | Infrastructure Layer (EF Core & Repositories) | Hiện thực hóa việc truy xuất dữ liệu thông qua Entity Framework Core (DbContext, Repositories), chịu trách nhiệm sinh mã SQL và ánh xạ (map) dữ liệu từ cơ sở dữ liệu sang Domain Entities. |
| External Services |  |  |
| 01 | SMTP / Mail Server | Dịch vụ bên ngoài nhận chỉ thị từ Application Layer để thực thi việc gửi email giao dịch, xác thực tài khoản, kích hoạt hoặc khôi phục mật khẩu. |
| Data Tier |  |  |
| 01 | MySQL (Relational Database) | Hệ quản trị cơ sở dữ liệu quan hệ (RDBMS) lưu trữ dữ liệu tập trung và lâu dài của toàn bộ hệ thống, tương tác trực tiếp với Infrastructure Layer thông qua các câu lệnh SQL sinh bởi EF Core. |

# 2. Package Diagram

# Package descriptions

| No | Package | Description |
| --- | --- | --- |
| 01 | pianobeauty-web | Chứa mã nguồn React Frontend (Vite) của hệ thống. Quản lý UI, state, và điều phối gọi HTTP API. |
| 02 | Controllers | Nằm trong tầng API. Đóng vai trò là entry point để tiếp nhận HTTP requests từ client, điều hướng request và gọi các Service tương ứng. Không chứa business logic. |
| 03 | Middleware | Nằm trong tầng API. Chứa các class can thiệp vào HTTP request pipeline để xử lý chung (VD: Auth, bắt lỗi Global Exception). |
| 04 | Services | Nằm trong tầng Application. Chứa toàn bộ Business Logic, orchestrate (điều phối) các thao tác phức tạp liên quan đến Domain và Repositories. |
| 05 | DTOs | Nằm trong tầng Application. Chứa Data Transfer Objects dùng để truyền tải dữ liệu giữa Frontend và API, đóng gói dữ liệu và ẩn đi cấu trúc thật của DB (Entities). |
| 06 | Interfaces | Nằm ở Application/Domain. Chứa các Abstractions (hợp đồng) cho Services và Repositories để phục vụ Dependency Injection, giúp đảo ngược phụ thuộc (DIP). |
| 07 | Validators | Nằm trong tầng Application. Chứa các logic kiểm tra dữ liệu đầu vào (Validation) trước khi xử lý, thường sử dụng FluentValidation. |
| 08 | Repositories | Nằm trong tầng Infrastructure. Thực thi (Implement) các thao tác CRUD cơ sở dữ liệu dựa trên Interface đã khai báo. |
| 09 | Persistence | Nằm trong tầng Infrastructure. Quản lý DbContext, thiết lập mapping cho các Entities (EF Core Configurations) và Migrations. |
| 10 | Identity | Nằm trong tầng Infrastructure. Xử lý các logic về bảo mật, mã hóa mật khẩu, và sinh token (JWT). |
| 11 | Entities | Nằm trong tầng Domain. Chứa các mô hình nghiệp vụ cốt lõi phản ánh cấu trúc cơ sở dữ liệu thật của dự án. Không phụ thuộc vào thư viện bên ngoài. |
| 12 | Enums | Nằm trong tầng Domain. Lưu trữ các tập giá trị hằng số (tĩnh) được sử dụng để phân loại trong nghiệp vụ. |
| 13 | Exceptions | Nằm trong tầng Domain hoặc Application. Chứa các Custom Exception để bắt và ném các lỗi vi phạm luồng nghiệp vụ. |

# 3. Database Design

[Provide the files description, database table relationship & table descriptions like example below]

# 3.1 table_name1

[Add one table block per additional entity following the same structure.]

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| {{COLUMN}} | {{TYPE}} | {{CONSTRAINTS}} | {{NOTES}} |
| created_at | TIMESTAMP | NOT NULL, DEFAULT NOW() |  |
| updated_at | TIMESTAMP | NOT NULL |  |

# 3.2 users

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | BIGSERIAL | PRIMARY KEY | Auto-increment |
| username | VARCHAR(50) | NOT NULL, UNIQUE | Login identifier; [a-zA-Z0-9_] only |
| password_hash | VARCHAR(60) | NOT NULL | BCrypt hash; never store plaintext |
| full_name | VARCHAR(100) | NOT NULL |  |
| email | VARCHAR(100) | NOT NULL, UNIQUE |  |
| … |  |  |  |

# 3.3 table_name3

…

# II. Detailed Code Design

[Provide detailed design set for features involving the most integrations with the backend and external services, limit at 2-3 design sets. Each set includes Class Diagram and Sequence Diagram(s)]

# 1. <Feature/Function Name1>

# 1.1 Class Diagram

[This part presents the class diagram for the relevant feature]

# 1.2 <Sequence Diagram Name1>

[Provide the sequence diagram(s) for the feature, see the sample below]

# 1.3 <Sequence Diagram Name2>

…

# 2. <Feature/Function Name2>

…

# III. Design for Non-Functional Requirements

[Provide design specifications for non functional requirements in the similar way as samples below]

# 1. Security Design

# 1.1  Authentication Flow

TalentHub v2 uses stateless JWT-based authentication. The React SPA stores tokens in memory (not localStorage) to mitigate XSS. A refresh token is stored in an HttpOnly cookie. The Spring Security filter chain validates the access token on every protected request.

## a. Token Design

| Aspect | Design Decision |
| --- | --- |
| Token format | JWT — RS256 (asymmetric — private key signs, public key verifies) |
| Access token expiry | 15 minutes — short window limits exposure if intercepted |
| Refresh token expiry | 7 days — stored as HttpOnly, SameSite=Strict, Secure cookie |
| … |  |

## b. CORS Configuration

CORS is required because the React SPA (e.g. https://app.shopeasy.vn) and the Spring Boot API (e.g. https://api.talenthub.vn) run on different origins in production.

| Environment | Allowed Origins | Allowed Methods | Allow Credentials | Max Age |
| --- | --- | --- | --- | --- |
| Development | http://localhost:5173 | GET, POST, PUT, PATCH, DELETE, OPTIONS | true (needed for HttpOnly cookie) | 3600s |
| Staging | https://staging.talenthub.vn | GET, POST, PUT, PATCH, DELETE, OPTIONS | TRUE | 3600s |
| Production | https://app.talenthub.vn | GET, POST, PUT, PATCH, DELETE, OPTIONS | TRUE | 86400s |

# 1.2  Authorization & RBAC Implementation

| Aspect | Decision |
| --- | --- |
| RBAC implementation | Spring Security @PreAuthorize('hasRole(...)') on @RestController methods; SecurityConfig configures /api/v1/auth/** as public; all /api/v1/** requires authenticated |
| Role hierarchy | ADMIN > MANAGER > RECRUITER > CANDIATE— Spring Security RoleHierarchyImpl configured in SecurityConfig |
| … |  |

# 1.3  Data Protection

| Data Category | At Rest | In Transit | Notes |
| --- | --- | --- | --- |
| Passwords | bcrypt cost 12 (NFR-SEC02) | TLS | Never logged; never returned in API responses |
| Payment data | Not stored (NFR-SEC03) | TLS | VNPay/MoMo handle capture; TalentHub stores event_id + result only |
| API keys (external) | Environment variables / cloud secrets | TLS | Never in source code; never logged |

# 2. Performance & Scalability Design

# 2.1  Caching Strategy

| What is Cached | Redis Key | TTL | Invalidation Trigger | NFR |
| --- | --- | --- | --- | --- |
| Application list (per filter combo) | cache:application:list:{hash} | 30s | On any application status change in that shop | NFR-P01 — avoids DB hit on 60s polling |
| Job detail | cache:job:{job_id} | 10 min | On JOB threshold update or re-activation | NFR-P01 |
| … |  |  |  |  |

…

# 2.2  Database Query Optimization

…

# IV. Other Design Specifications

[Provide any other design specifications here: data design, system integrations, algorithms, etc.]

…
