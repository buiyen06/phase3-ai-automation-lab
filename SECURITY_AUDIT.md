# Báo cáo Kiểm toán Bảo mật Hệ thống (Security Audit — Phase 3)

**Phạm vi kiểm toán:** `phase3-ai-automation-lab` (`phase3_lead_pipeline/` & `phase3_web/`, cập nhật tại commit `5cdac13`)  
**Nguyên tắc đánh giá:** Phân biệt rõ giữa **yêu cầu Sandbox Phase 3**, **các lỗ hổng đã phát hiện & vá trong đợt Recovery**, và **rủi ro Production bắt buộc xử lý trước khi phục vụ khách hàng thật**.

---

## 1. Bảng Tổng hợp 15 Hạng mục Kiểm toán

| # | Hạng mục | Mức độ (Production) | Trạng thái hiện tại | Tóm tắt kỹ thuật & Vị trí code thực tế |
|---|---|---|---|---|
| 1 | Secret exposure & Client Bundle | CRITICAL | **MITIGATED (Cần rotate key setup)** | `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN` chỉ đọc phía Server (`src/app/api/*`, `src/lib/*`). `eval_chatbot.mjs` `RT-08` xác nhận `0` rò rỉ trong `9` JS chunks Live. **Lưu ý:** Key/PIN từng hiển thị qua ảnh chụp lúc cài đặt ban đầu cần chủ sở hữu rotate theo mục 3 bên dưới. |
| 2 | Git history & `.env` hygiene | CRITICAL | **MITIGATED** | `.gitignore` chặn `.env`, `.env.*`, giữ `!.env.example`. `git log` & `git diff` scan xác nhận `0` secret trong lịch sử commit. |
| 3 | Environment Variables | HIGH | **VERCEL_LIVE_OK / LOCAL_PARTIAL** | Đã cấu hình và kiểm chứng đủ 8 biến trên Vercel Live (`5cdac13`); máy cục bộ `phase3_web/.env.local` giữ biến Supabase/Sandbox Admin và không chứa `GEMINI_API_KEY`/`TELEGRAM_BOT_TOKEN` (cần người dùng điền/pull nếu test live từ localhost). |
| 4 | Supabase RLS | CRITICAL | **PASS (LIVE VERIFIED)** | Bảng `demo_bookings` bật RLS; test trực tiếp `ANON_KEY` trên `GET /rest/v1/demo_bookings` trả `HTTP 200 rows=0`. Service Role chỉ dùng ở Server (`src/lib/supabase-admin.ts:9`). |
| 5 | Admin Authentication | **HIGH** | **SANDBOX_OK / PROD_GAP** | `src/lib/admin-auth.ts:30` dùng HMAC-SHA256 `timingSafeEqual` + khóa IP 5 lần sai (`429`). Live verified: PIN sai `401`, PIN Sandbox đúng `200`. **Khoảng trống Production:** PIN tĩnh dùng chung, thiếu user auth/RBAC/MFA/audit log. |
| 6 | API Authorization | MEDIUM | **MITIGATED** | `/api/admin/bookings` (`GET`/`PATCH`) buộc qua `authorizeAdminRequest`. `/api/bookings` và `/api/chat` là endpoint công khai có kiểm tra chặt dữ liệu đầu vào. |
| 7 | Rate Limiting & Cost/Abuse Protection | **HIGH** | **SANDBOX_OK / PROD_GAP** | `src/lib/rate-limit.ts:65` giới hạn `/api/bookings` (10/phút), `/api/chat` (15/phút), `/api/admin/bookings` (40/phút). **Khoảng trống Production:** Bộ đếm `Map` trên RAM không đồng bộ giữa nhiều container Serverless Vercel. |
| 8 | Input Validation & SSRF Guard | MEDIUM | **MITIGATED** | Kiểm tra 2 lớp (`validation.ts:144`, `chat-grounding.ts:44`, `normalizers.py:92`). Chặn `javascript:`, IP nội bộ (`127.0.0.1`), userinfo `@`, `guest_count` hex `"0x10"`, `id` phi số nguyên, `history > 6` lượt (`>20` item trả `400`), `message` ngoài `1..500` ký tự. |
| 9 | Stored/Reflected XSS & CSP Policy | HIGH | **FIXED & VERIFIED LIVE** | React JSX tự escape toàn bộ chuỗi hiển thị (`FormattedChatText` tách inline `**bold**` bằng React element không dùng HTML injection); `next.config.ts:5-16` sửa `img-src 'self' data: blob: https://images.unsplash.com` -> `0` lỗi CSP và `17/17` ảnh tải sạch trên Chrome Live (`5cdac13`), giữ `object-src 'none'`, `XFO: DENY`, `nosniff`. |
| 10 | CSV Formula Injection | MEDIUM | **MITIGATED** | Đã vá cả Python (`build_leads.py:54` `sanitize_csv_cell`) và Admin CSV Export (`format.ts:149` `escapeCsvCell`), thêm `'` trước ký tự `= + - @ \t \r \n` kể cả sau khoảng trắng dẫn đầu. |
| 11 | Prompt Injection & Hallucination | **MEDIUM** | **MITIGATED & VERIFIED LIVE** | `chat-grounding.ts:103` nhúng 15 món SSOT vào `systemInstruction`, cô lập user prompt trong `<untrusted_user_query>`, cô lập `history` giả mạo (`isPoisonedModelHistoryTurn`), hậu kiểm `sanitizeModelReply()` kiểm tra giá VND **vô điều kiện** (vá lỗ hổng `!mentionsRealDish`), ép từ chối giảm giá bất kể có nhắc tên món hay không. Live `eval_chatbot.mjs` đạt `8/8 PASS` ở cả 2 lượt chạy. |
| 12 | Sensitive Data & PII Leakage | **MEDIUM** | **SANDBOX_OK / PROD_GAP** | Thông báo lỗi chung tiếng Việt, không lộ stack trace. **Khoảng trống Production:** `booking_code` 4 hex (`65.536`/ngày); màn `/admin` chưa mask một phần SĐT theo vai trò nhân viên. |
| 13 | Telegram Bot Token Handling | HIGH | **MITIGATED** | Token chỉ đọc ở `src/lib/telegram.ts:140` phía Server, bôi đen `[REDACTED_TOKEN]` qua `sanitizeLogError`, chỉ cho phép endpoint `api.telegram.org` hoặc mock loopback. |
| 14 | Dependency Vulnerabilities | MEDIUM | **MITIGATED** | `npm audit --omit=dev` báo `0 vulnerabilities`; `phase3_lead_pipeline/` chỉ dùng thư viện chuẩn Python. |
| 15 | Logging, Dedup & Error Handling | MEDIUM | **MITIGATED (DB Dedup + KeepAlive)** | `bookings/route.ts` ghi DB trước, Telegram `keepAlive` IPv4 `AbortSignal.timeout(4000)`, bổ sung `findRecentDuplicateInDb` (`booking-dedup.ts:127`) chặn trùng đa container trong 15s và `Server-Timing`. `chat/route.ts` gắn `X-Chat-Source` (`gemini` vs `ssot-fallback`), giữ `503`/`502` cho lỗi thật không che giấu. |

---

## 2. Các Rủi ro Ưu tiên cao trước khi lên Production Thật

### F-01 [HIGH] Xác thực Quản trị bằng PIN tĩnh dùng chung (`admin-auth.ts:30`)
- Đạt chuẩn Sandbox Phase 3 (HMAC-SHA256 `timingSafeEqual` + lockout `429`), nhưng Production bắt buộc chuyển sang Supabase Auth / OAuth + MFA, cookie `HttpOnly; Secure; SameSite=Lax`, RBAC và Audit Log lưu `actor_id` mỗi lần `PATCH`.

### F-02 [HIGH] Rate Limiter trên RAM & Chốt chặn Race Condition Đa Instance (`rate-limit.ts:65`, `booking-dedup.ts:127`)
- Đã nâng cấp `booking-dedup.ts` truy vấn `demo_bookings` trong cửa sổ 15s giúp chặn trùng lặp giữa các container Vercel (`ADV-WEB-06` & Live verified), nhưng để loại bỏ 100% cửa sổ race mức mili-giây và đồng bộ Rate Limit trên nhiều Serverless container, Production bắt buộc dùng Upstash Redis + `UNIQUE INDEX` trên Postgres (`idempotency_key`).

### F-03 [MEDIUM] CSP `'unsafe-inline'` của Next.js App Router (`next.config.ts:7`)
- Đã thu hẹp `img-src` về đúng `https://images.unsplash.com` và loại bỏ toàn bộ 51 lỗi CSP. Trên Production cần nâng cấp thêm CSP Nonce qua Next.js Middleware (`proxy.ts`) để bỏ `'unsafe-inline'` cho `script-src`.

---

## 3. Quy trình Xoay vòng Credential sau Giai đoạn Setup (Action cho Chủ sở hữu)

Trong quá trình thiết lập cấu hình ban đầu, một số ảnh chụp màn hình chứa `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN` và Sandbox `ADMIN_PIN` đã được tải lên khung chat (không commit lên GitHub và không lộ trong JS bundle). Để đảm bảo vệ sinh bảo mật hoàn chỉnh sau khi chấm bài:
1. Gửi `/revoke` tới `@BotFather` trên Telegram để thay `TELEGRAM_BOT_TOKEN`.
2. Tạo lại khóa mới trên Google AI Studio (`GEMINI_API_KEY`) và xóa khóa cũ.
3. Thay đổi `TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY` và `ADMIN_PIN` mới trên Vercel Environment Variables rồi Redeploy.
