# AGENT.md — Code Playbook

> Luật chơi cho mọi agent khi sửa code trong repo này. **Đọc file này trước khi sửa bất kỳ file nào.**

## 1. Source of truth

Thứ tự ưu tiên: (1) `specs/` + `adrs/` — binding; (2) `doc_raw/Report-3_SRS.md`; (3) `doc_raw/Diagrams.json`; (4) `README.md`; (5) `doc_raw/Report-4_SDS.md` — **bỏ §III** (template residue: VnPay/SePay, RS256, Redis, refresh-token cookie). Không có trong tài liệu → dừng lại hỏi user, không tự bịa.

## 2. Hard rules

- **Domain độc lập**: `PianoBeauty.Domain` không reference project nào khác.
- **Dependency**: `API → Application → Domain ← Infrastructure`. Application nói chuyện Infrastructure chỉ qua `Application.Common.Interfaces`.
- **Không return EF entity từ controller**. Map sang DTO ở `Application/Features/<FE>/Mappings/`.
- **JWT HS256, BCrypt password**, secret lấy từ env / `dotnet user-secrets` — không hardcode, không commit.
- **MySQL 8 + `utf8mb4`**, lưu UTC.
- **Stack**: .NET 8 LTS; Vite + React 18 + TS + Tailwind + React Query + Axios; EF Core 8 Pomelo; FluentValidation; Serilog. Không thêm Redis, message broker, payment gateway trong v1.
- **Folder layout** (xem `adrs/0003-folder-structure.md`): một folder `Features/<FE>/` cho mỗi FE1–FE9, mirror giữa backend và frontend.

## 3. Data rules (`specs/domains.md` §10)

`InventoryTransaction` append-only; `QualityCheck` immutable sau finalised; `RepairPart` không xóa khi `Consumed`; `Stocktake` không reopen sau `Closed`; lifecycle status instrument một chiều (trừ vòng Quality Inspection → In Progress); một user tối đa một staff-profile (`WAREHOUSE_MANAGER` / `WAREHOUSE_STAFF` / `REPAIR_TECHNICIAN`); master data **archived, never deleted**; stock adjustment manager tự approve vượt limit → escalate Business Owner; mọi write endpoint phải sinh `ActivityLog` qua middleware.

## 4. API rules (`specs/api-contracts.md`)

Base `/api/v1`, JWT bearer. Error envelope `{ "error": { "code", "message", "details" } }`. Codes `200/201/204/400/401/403/404/409/422/500`. Pagination `?page=&pageSize=`, sort `?sort=field,asc|desc`. Idempotency key cho POST state-changing. Auth server-side, frontend chỉ UX.

## 5. Edit discipline

**Trước**: đọc spec liên quan → đọc file sắp sửa (không overwrite mù) → mơ hồ thì `AskQuestion` → > 3 file hoặc thêm dependency thì viết plan ngắn.
**Trong**: 4 spaces C# / 2 spaces TS. Một concern / commit. Không drive-by refactor, không disable test/lint.
**Sau**: chạy lint + test của layer bị ảnh hưởng (§8); thêm/sửa endpoint → update `specs/api-contracts.md`; đổi rule → update ADR hoặc viết ADR mới supersede (không sửa ADR accepted); thêm user story / task → update `planning/backlog/` và `tasks/backlog/`.

## 6. Forbidden (PR reject ngay)

Thêm project reference vào `PianoBeauty.Domain` · Return EF entity từ controller · Update/delete `InventoryTransaction`, `QualityCheck`, `RepairPart` đã consumed · Reopen `Closed` stocktake · Hardcode JWT/SMTP/Cloudinary key · Bypass auth · Thêm VnPay/SePay/Redis/RS256 · `console.log`/`Console.WriteLine` production · Sửa ADR accepted · Force-push `main`/`develop` · Commit `bin/`, `obj/`, `node_modules/`, `.env`, `appsettings.Development.json` có secret.

## 7. Workflow

**Branches**: `main` (protected) · `develop` (default PR target) · `feature/<US-ID>-<desc>` · `fix/<id>-<desc>` · `chore/<desc>` · `docs/<desc>`.
**Conventional Commits**: `feat(inventory): add FIFO endpoint (US-018)`, `fix(repair): prevent mutation`, `docs(adrs): add 0004`, ...
**PR checklist**: link `US-NNN`/`T-NNN` · link spec/ADR nếu đổi contract · UI change có screenshot · CI xanh.

## 8. Quality gates

Backend (`backend/`): `dotnet restore` → `dotnet build -c Release` (0 warnings) → `dotnet test` cho `Domain.UnitTests`, `Application.UnitTests`, `Infrastructure.IntegrationTests`, `API.IntegrationTests`. Coverage ≥ 80 % trên `Domain` và `Application`.
Frontend (`frontend/pianobeauty-web/`): `npm run lint` → `npm run typecheck` (`tsc --noEmit`) → `npm run test` → `npm run build`.

## 9. When stuck

(1) Re-read section tương ứng của file này · (2) Re-read spec/ADR · (3) Chạy test fail, đọc stack trace · (4) Subagent `debugger`/`code-reviewer` · (5) Cuối cùng mới `AskQuestion`. Không đoán business rule — thiếu thì nêu ra, không tự sáng tạo.

## 10. Definition of Done

Acceptance criteria đạt · Merged vào `develop` qua PR reviewed · Quality gates §8 pass · Specs/ADRs updated · Task chuyển `Done` trong `tasks/by-sprint/sprint-N/tasks.md` · Không `TODO` production, không warning mới · Demo được cuối sprint.

---

Reply tiếng Việt (trừ khi user viết ngôn ngữ khác trước). Cite code có sẵn bằng `startLine:endLine:filepath`; code mới/proposed bằng markdown code block có language tag. Không trộn hai format.