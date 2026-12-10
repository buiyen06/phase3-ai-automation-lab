# Báo cáo Kiểm toán Bảo mật Hệ thống (Security Audit — Phase 3)

**Phạm vi kiểm toán:** `phase3-ai-automation-lab` (`phase3_lead_pipeline/` & `phase3_web/`), kiến trúc Next.js + Supabase + Gemini API + Telegram Bot.  
**Nguyên tắc đánh giá:** Phân biệt rõ giữa **yêu cầu của bài Sandbox Phase 3**, **các biện pháp đã bổ sung cứng hóa trong Phase 3**, và **rủi ro chỉ chấp nhận được ở Sandbox nhưng PHẢI vá trước khi đưa lên Production phục vụ khách hàng thật**.

---

## 1. Bảng Tổng hợp 15 Hạng mục Kiểm toán

| # | Hạng mục | Mức độ (Production) | Trạng thái Sandbox hiện tại | Tóm tắt kỹ thuật & Vị trí code |
| --- | --- | --- | --- | --- |
| 1 | Secret exposure & Client Bundle | CRITICAL | **MITIGATED** | Khóa `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN` chỉ đọc trong `src/app/api/*` và `src/lib/*`. `eval_chatbot.mjs` RT-08 xác nhận `0` rò rỉ qua `9` JS chunks. |
| 2 | Git history & `.env` hygiene | CRITICAL | **MITIGATED** | `.gitignore` chặn `.env`, `.env.*`, giữ `!.env.example`. Phase 3 khởi tạo repo sạch, không mang lịch sử `.env.local`. |
| 3 | Environment Variables | HIGH | **BLOCKED_LIVE** | `.env.example` đã khai báo đủ 8 biến chuẩn. Máy cục bộ thiếu `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. |
| 4 | Supabase RLS | CRITICAL | **PASS (Phase 2 Audited)** | Bảng `demo_bookings` bật RLS; `ANON_KEY` chỉ thấy `[]`. Service Role chỉ nằm phía Server (`src/lib/supabase-admin.ts:7`). |
| 5 | Admin Authentication | **HIGH** | **SANDBOX_OK / PROD_GAP** | `src/lib/admin-auth.ts:30` dùng HMAC-SHA256 `timingSafeEqual` + khóa IP 5 lần sai (`429`). **Khoảng trống Production:** PIN tĩnh dùng chung cho mọi nhân viên, thiếu user session/RBAC/MFA/audit log. |
| 6 | API Authorization | MEDIUM | **MITIGATED** | `/api/admin/bookings` (`GET`/`PATCH`) buộc qua `authorizeAdminRequest`. `/api/bookings` và `/api/chat` là endpoint công khai có kiểm tra chặt đầu vào. |
| 7 | Rate Limiting & Cost/Abuse Protection | **HIGH** | **SANDBOX_OK / PROD_GAP** | `src/lib/rate-limit.ts:61` chặn spam `/api/bookings` (10/phút), `/api/chat` (15/phút), `/api/admin/bookings` (40/phút). **Khoảng trống Production:** Bộ đếm `Map` trên RAM không đồng bộ giữa nhiều serverless instance Vercel và hết bộ nhớ theo instance. |
| 8 | Input Validation & SSRF Guard | MEDIUM | **MITIGATED** | Kiểm tra 2 lớp Client + Server (`validation.ts:144`, `chat-grounding.ts:25`, `normalizers.py:92`). Chặn `javascript:`, IP nội bộ (`127.0.0.1`), `id` phi số nguyên, `history` > 6 lượt, `message` ngoài `1..500` ký tự. |
| 9 | Stored & Reflected XSS | HIGH | **MITIGATED** | React JSX tự escape toàn bộ chuỗi hiển thị (`BookingSuccessView`, `AdminBookingsTable`, `ChatPanel`), `next.config.ts:18` cấu hình CSP `object-src 'none'`, `sanitizeModelReply` (`chat-grounding.ts:109`) loại thẻ HTML. |
| 10 | CSV Formula Injection | MEDIUM | **MITIGATED** | Đã vá cả Python (`build_leads.py:54` `sanitize_csv_cell`) và Admin CSV Export (`format.ts:149` `escapeCsvCell`), thêm `'` trước ký tự `= + - @ \t \r`. |
| 11 | Prompt Injection & Hallucination | **MEDIUM** | **MITIGATED (BEST-EFFORT)** | `chat-grounding.ts:76` nhúng 15 món SSOT + 4 luật vào `systemInstruction`, cô lập dữ liệu người dùng trong `<untrusted_user_query>`, `temperature: 0.2`, `maxOutputTokens: 450`, kết hợp hậu kiểm `sanitizeModelReply`. **Giới hạn:** chưa thể khẳng định 0% bịa đặt với LLM thật khi chưa chạy live `eval_chatbot.mjs`. |
| 12 | Sensitive Data & PII Leakage | **MEDIUM** | **SANDBOX_OK / PROD_GAP** | Phản hồi lỗi chung tiếng Việt, không lộ stack trace. **Khoảng trống Production:** `booking_code` dùng 4 hex (`65.536` tổ hợp/ngày); chưa có cơ chế ẩn/mask SĐT trên màn hình `/admin` khi nhân viên không có quyền xem đầy đủ. |
| 13 | Telegram Bot Token Handling | HIGH | **MITIGATED** | Token truyền trong URL tới `api.telegram.org` chỉ ở `src/lib/telegram.ts:80` phía Server; hàm `sanitizeLogError` bôi đen `[REDACTED_TOKEN]` trước khi log. `TELEGRAM_API_BASE_URL` chỉ cho phép origin chính thức hoặc loopback `localhost`/`127.0.0.1`. |
| 14 | Dependency Vulnerabilities | MEDIUM | **MITIGATED** | `npm audit --omit=dev` trên `phase3_web/` báo `0` lỗ hổng. `phase3_lead_pipeline/` chỉ dùng thư viện chuẩn Python (`csv`, `json`, `re`, `urllib.parse`, `ipaddress`). |
| 15 | Logging & Error Handling | MEDIUM | **MITIGATED** | `bookings/route.ts` ghi DB trước, Telegram `try/catch` timeout 4s không làm mất đơn; `chat/route.ts` trả `503`/`502` an toàn khi mất khóa hoặc hết quota. **Khoảng trống Production:** `console.error` chưa đổ về hệ thống log tập trung (Sentry/Datadog) có cảnh báo tức thì. |

---

## 2. Chi tiết Các Rủi ro Ưu tiên cao trước khi lên Production

### F-01 [HIGH] Xác thực Quản trị bằng PIN tĩnh dùng chung (Single Shared PIN)
- **Vị trí:** `phase3_web/src/lib/admin-auth.ts:30`, `phase3_web/src/app/admin/page.tsx`.
- **Điều kiện phát sinh:** Nhân viên nghỉ việc hoặc bị lộ 1 mã `ADMIN_PIN` dùng chung cho toàn bộ trang `/admin`.
- **Ảnh hưởng:** Kẻ có PIN đọc toàn bộ danh sách tên, SĐT khách hàng, thay đổi trạng thái đơn đặt bàn hàng loạt mà không truy vết được người thao tác.
- **Đã làm ở Sandbox:** Dùng HMAC-SHA256 `verifyPinConstantTime` chống timing attack, rate limit 40 req/phút và khóa IP 5 phút sau 5 lần nhập sai (`429`).
- **Bắt buộc nâng cấp Production:** Chuyển sang Supabase Auth / OAuth kết hợp MFA, cookie `HttpOnly; Secure; SameSite=Lax`, phân quyền RBAC và bảng audit log lưu `actor_id` mỗi lần `PATCH`.
- **Test xác nhận hiện tại:** `verify_local_sandbox.mjs` (`SEC-ADMIN`) bắn 5 lần sai PIN -> nhận `401`, lần thứ 6 đúng PIN vẫn bị chặn `429`.

### F-02 [HIGH] Rate Limiter In-Memory & Tin cậy Header Proxy
- **Vị trí:** `phase3_web/src/lib/rate-limit.ts:27`, `phase3_web/src/lib/booking-dedup.ts:89`.
- **Điều kiện phát sinh:** Hệ thống chạy đa instance Serverless trên Vercel hoặc bị attacker spam vượt qua cold-start giữa các vùng; nếu chạy ngoài Vercel (reverse proxy tự dựng) có thể giả mạo `X-Forwarded-For`.
- **Ảnh hưởng:** Có thể làm vượt quota `GEMINI_API_KEY` Free hoặc tạo rác DB `demo_bookings`.
- **Đã làm ở Sandbox:** Ưu tiên `x-vercel-forwarded-for` và `x-real-ip` trước `x-forwarded-for`, giới hạn kích thước `Map` (`MAX_BUCKETS = 2000`) chống OOM DoS.
- **Bắt buộc nâng cấp Production:** Thay bộ đếm và khóa Idempotency bằng Upstash Redis (sliding-window phân tán) + bật Vercel Firewall / Turnstile CAPTCHA cho form đặt bàn công khai.
- **Test xác nhận hiện tại:** `verify_local_sandbox.mjs` (`SEC-RATELIMIT` và `TG-06`) kiểm chứng trả `429` khi spam `/api/chat` và chống trùng lặp `X-Idempotency-Key`.

### F-03 [MEDIUM] CSP `'unsafe-inline'` cho Next.js App Router & Kiểm soát Hậu kiểm AI
- **Vị trí:** `phase3_web/next.config.ts:4-16`, `phase3_web/src/lib/chat-grounding.ts:109`.
- **Điều kiện phát sinh:** Cấu hình CSP hiện dùng `script-src 'self' 'unsafe-inline'` để tương thích hydration mặc định của Next.js không cần middleware nonce; đồng thời lớp hậu kiểm AI dựa trên mẫu từ khóa chưa đối chiếu ngữ nghĩa từng món bằng bộ phân loại độc lập.
- **Ảnh hưởng:** Giảm độ chặt của CSP nếu phát sinh lỗ hổng HTML injection trong tương lai; với AI thật vẫn cần đo lường định kỳ trên câu hỏi tiếng Việt đa dạng.
- **Bắt buộc nâng cấp Production:** Áp dụng CSP Nonce qua Next.js Middleware (`proxy.ts`) và bổ sung bộ đối chiếu giá/trạng thái món tự động với phản hồi Gemini thật hàng tuần.
- **Test xác nhận hiện tại:** `eval_chatbot.mjs` (`RT-08`) kiểm tra sự hiện diện của các header bảo mật (`CSP`, `XFO: DENY`, `nosniff`), và Chrome CDP xác nhận thẻ `<script>` trong chat bị vô hiệu hóa (`0` lỗi console).

### F-04 [LOW] Rủi ro Giả mạo Thời gian `booking_time` & Thiếu Webhook Xác thực Đặt bàn Thật
- **Vị trí:** `phase3_web/src/lib/validation.ts:144`, `phase3_web/src/app/api/bookings/route.ts`.
- **Điều kiện phát sinh:** Attacker gửi trực tiếp JSON với SĐT hợp lệ nhưng thuộc về người khác vì không có bước OTP/SMS/ZNS xác thực sở hữu số điện thoại.
- **Bắt buộc nâng cấp Production:** Thêm ngưỡng giới hạn số đơn theo cùng SĐT trong ngày (`demo_bookings`) ở mức DB/Redis và xác thực OTP nếu tỷ lệ đơn ảo tăng cao.

---

## 3. Phân biệt Phạm vi Sandbox vs Production

- **Đạt chuẩn Sandbox (đã kiểm chứng):** 0 bí mật lộ ở client/git, Python ETL sạch không lỗi Formula Injection, Telegram chịu lỗi 4s + escape HTML, Gemini bám SSOT phía Server có giới hạn input/history/output filter, Admin HMAC PIN + lockout, CSP/Headers.
- **Chưa đủ cho Production thật:** Distributed Redis Rate Limit, User Auth + RBAC + Audit Log, Upstash Idempotency DB constraint (unique constraint trên `demo_bookings` hoặc bảng `idempotency_keys`), CAPTCHA chống bot, và đo kiểm chứng với API Live thật.
