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

## 3.3 Warehouse Floor Plan and Stock Locations

# II. Detailed Code Design

## 1. Purchasing and Receiving

### 1.1 FE2.1 Sales Contract Management

### 1.2 FE2.2 Commercial Invoice Management

### 1.3 FE2.3 Import Document Verification

### 1.4 FE2.4 Goods Receipt Management

### 1.5 FE2.5 Customer Return Receipt Management

### 1.6 FE2.6 Supplier Management

## 2. Outbound and Order Fulfillment

### 2.1 FE3.1 Goods Delivery Note Management

### 2.2 FE3.2 Order Picking Management

### 2.3 FE3.3 Picking Results Management

### 2.4 FE3.4 Goods Dispatch Management

### 2.5 FE3.5 Order Fulfillment Tracking

## 3. Repair Management

### 3.1 FE4.1 Repair Task Management

### 3.2 FE4.2 Repairability Assessment Management

### 3.3 FE4.3 Spare Parts Issue Note Management

### 3.4 FE4.4 Repair Execution Management

### 3.5 FE4.5 Repair Quality Inspection Management

### 3.6 FE4.6 Repair History

## 4. Stocktaking and Reconciliation

### 4.1 FE8.1 Stocktaking Task Management

### 4.2 FE8.2 Instrument Stocktaking

### 4.3 FE8.3 Accessory Stocktaking

### 4.4 FE8.4 Spare Part Stocktaking

### 4.5 FE8.5 Inventory Reconciliation Management

### 4.6 FE8.6 Stocktaking History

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

# 3.3 Warehouse Floor Plan and Stock Locations

`warehouse_floor_plans` stores the shared drawing, including its areas, walls, labels and rows. The API reads and saves the document under `id = 1`.

![Warehouse floor plan location references and instrument foreign key](report-4-database/warehouse-floor-plan-relationships.png)

*Warehouse floor plan and stock locations.*

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | int | PK, NOT NULL | Identifier for the shared plan. |
| revision | varchar(32) | NOT NULL | Token used to detect concurrent edits. |
| document_json | longtext | NOT NULL | Drawing document. `rows[].locationIds` references physical storage locations by ID. |
| updated_at | datetime(6) | NOT NULL | Last update time in UTC. |

The dashed line represents the reference from `document_json.rows[].locationIds` to `WarehouseLocations.LocationId`. The API validates the referenced locations and saves location changes and the drawing in the same transaction. MySQL enforces the solid-line foreign key from the nullable `Instruments.LocationId` to `WarehouseLocations.LocationId`. The warehouse view uses that key to show which slots contain instruments.

[Database Design in Draw.io](https://app.diagrams.net/#G1sneTfvE7Wd0JeN-25GQrft2P5CrM21zm#%7B%22pageId%22%3A%22wfP4q6Teje2SGNptNaq5%22%7D)

# II. Detailed Code Design

The following sequence diagrams depict the primary workflows in the source at commit `c915c74`. API paths are relative to `/api/v1`.

Each diagram names the frontend screen or tab used in the workflow. The first message leaves the actor's activation bar and enters the screen's activation bar. Controller, MediatR, repository and EF Core interactions lead to the rightmost lifeline, Database, which represents MySQL. The task name and feature code appear below each diagram. [Editable Draw.io source](Report-4_Sequence-Diagrams.drawio)

## 1. Purchasing and Receiving

### 1.1 FE2.1 Sales Contract Management

![Sequence diagram for FE2.1 Sales Contract Management](report-4-sequences/FE2.1.png)

*Figure II-1.1. Sales Contract Management sequence diagram.*

### 1.2 FE2.2 Commercial Invoice Management

![Sequence diagram for FE2.2 Commercial Invoice Management](report-4-sequences/FE2.2.png)

*Figure II-1.2. Commercial Invoice Management sequence diagram.*

### 1.3 FE2.3 Import Document Verification

![Sequence diagram for FE2.3 Import Document Verification](report-4-sequences/FE2.3.png)

*Figure II-1.3. Import Document Verification sequence diagram.*

### 1.4 FE2.4 Goods Receipt Management

![Sequence diagram for FE2.4 Goods Receipt Management](report-4-sequences/FE2.4.png)

*Figure II-1.4. Goods Receipt Management sequence diagram.*

### 1.5 FE2.5 Customer Return Receipt Management

![Sequence diagram for FE2.5 Customer Return Receipt Management](report-4-sequences/FE2.5.png)

*Figure II-1.5. Customer Return Receipt Management sequence diagram.*

### 1.6 FE2.6 Supplier Management

![Sequence diagram for FE2.6 Supplier Management](report-4-sequences/FE2.6.png)

*Figure II-1.6. Supplier Management sequence diagram.*

## 2. Outbound and Order Fulfillment

### 2.1 FE3.1 Goods Delivery Note Management

![Sequence diagram for FE3.1 Goods Delivery Note Management](report-4-sequences/FE3.1.png)

*Figure II-2.1. Goods Delivery Note Management sequence diagram.*

### 2.2 FE3.2 Order Picking Management

![Sequence diagram for FE3.2 Order Picking Management](report-4-sequences/FE3.2.png)

*Figure II-2.2. Order Picking Management sequence diagram.*

### 2.3 FE3.3 Picking Results Management

![Sequence diagram for FE3.3 Picking Results Management](report-4-sequences/FE3.3.png)

*Figure II-2.3. Picking Results Management sequence diagram.*

### 2.4 FE3.4 Goods Dispatch Management

![Sequence diagram for FE3.4 Goods Dispatch Management](report-4-sequences/FE3.4.png)

*Figure II-2.4. Goods Dispatch Management sequence diagram.*

### 2.5 FE3.5 Order Fulfillment Tracking

![Sequence diagram for FE3.5 Order Fulfillment Tracking](report-4-sequences/FE3.5.png)

*Figure II-2.5. Order Fulfillment Tracking sequence diagram.*

## 3. Repair Management

### 3.1 FE4.1 Repair Task Management

![Sequence diagram for FE4.1 Repair Task Management](report-4-sequences/FE4.1.png)

*Figure II-3.1. Repair Task Management sequence diagram.*

### 3.2 FE4.2 Repairability Assessment Management

![Sequence diagram for FE4.2 Repairability Assessment Management](report-4-sequences/FE4.2.png)

*Figure II-3.2. Repairability Assessment Management sequence diagram.*

### 3.3 FE4.3 Spare Parts Issue Note Management

![Sequence diagram for FE4.3 Spare Parts Issue Note Management](report-4-sequences/FE4.3.png)

*Figure II-3.3. Spare Parts Issue Note Management sequence diagram.*

### 3.4 FE4.4 Repair Execution Management

![Sequence diagram for FE4.4 Repair Execution Management](report-4-sequences/FE4.4.png)

*Figure II-3.4. Repair Execution Management sequence diagram.*

### 3.5 FE4.5 Repair Quality Inspection Management

![Sequence diagram for FE4.5 Repair Quality Inspection Management](report-4-sequences/FE4.5.png)

*Figure II-3.5. Repair Quality Inspection Management sequence diagram.*

### 3.6 FE4.6 Repair History

![Sequence diagram for FE4.6 Repair History](report-4-sequences/FE4.6.png)

*Figure II-3.6. Repair History sequence diagram.*

## 4. Stocktaking and Reconciliation

### 4.1 FE8.1 Stocktaking Task Management

![Sequence diagram for FE8.1 Stocktaking Task Management](report-4-sequences/FE8.1.png)

*Figure II-4.1. Stocktaking Task Management sequence diagram.*

### 4.2 FE8.2 Instrument Stocktaking

![Sequence diagram for FE8.2 Instrument Stocktaking](report-4-sequences/FE8.2.png)

*Figure II-4.2. Instrument Stocktaking sequence diagram.*

### 4.3 FE8.3 Accessory Stocktaking

![Sequence diagram for FE8.3 Accessory Stocktaking](report-4-sequences/FE8.3.png)

*Figure II-4.3. Accessory Stocktaking sequence diagram.*

### 4.4 FE8.4 Spare Part Stocktaking

![Sequence diagram for FE8.4 Spare Part Stocktaking](report-4-sequences/FE8.4.png)

*Figure II-4.4. Spare Part Stocktaking sequence diagram.*

### 4.5 FE8.5 Inventory Reconciliation Management

![Sequence diagram for FE8.5 Inventory Reconciliation Management](report-4-sequences/FE8.5.png)

*Figure II-4.5. Inventory Reconciliation Management sequence diagram.*

### 4.6 FE8.6 Stocktaking History

![Sequence diagram for FE8.6 Stocktaking History](report-4-sequences/FE8.6.png)

*Figure II-4.6. Stocktaking History sequence diagram.*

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
