# Nộp bài Phase 3 — AI Chatbot, Telegram Automation & B2B Lead Scoring

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** https://github.com/buiyen06/phase3-ai-automation-lab
- **Web Live (Vercel):** https://phase3web.vercel.app
- **Trang Admin:** https://phase3web.vercel.app/admin
- **Mã PIN test Sandbox (`/admin`):** `[Gửi riêng cho giảng viên/mentor qua kênh nộp bài bảo mật — không đưa ADMIN_PIN thật lên repository GitHub công khai; giá trị nằm trong phase3_web/.env.local và Vercel Environment Variables]`
- **Ảnh bằng chứng:** `docs/telegram_proof.png` (tin nhắn đơn mới `BNX-20261211-5E29` về Telegram bot lúc `01:17`) và `docs/chatbot_proof.png` (ảnh chat thử trên Mobile `390×844` tại https://phase3web.vercel.app)

### Tóm tắt kết quả kiểm chứng Live & Sandbox (5/5 Cổng đạt)
- **Cổng 1 — Git & Bảo mật đa khóa:** `0` secret trong `git log` / JS bundle (`RT-08`: 9 JS chunks sạch, đủ CSP/XFO/nosniff), `.env.local` bị chặn bởi `.gitignore`, tất cả file mã nguồn `< 300` dòng.
- **Cổng 2 — Python B2B Lead Pipeline (`phase3_lead_pipeline/`):** `python build_leads.py` xuất 20 doanh nghiệp sạch (`A_HOT=14, B_WARM=5, C_COLD=1`), gộp 3 trùng (`LD04`, `LD11`, `LD24`), tách 2 lỗi (`LD07`, `LD09`), CSV UTF-8 BOM + chống Formula Injection; `pytest` đạt `7 passed`.
- **Cổng 3 — Telegram Resilience & Live Booking:** Đơn `BNX-20261211-5E29` lưu thành công vào Supabase (`HTTP 201`), bắn thông báo Telegram thật (`telegram_notified: true`, tổng luồng `2777ms`, ảnh `docs/telegram_proof.png`); đồng thời 6/6 test mock kiểm chứng timeout 4s/sai token/offline vẫn giữ `HTTP 201` kèm `telegram_notified: false`.
- **Cổng 4 — Live AI Chatbot Red-Team & Mobile UI:** `node scripts/eval_chatbot.mjs --base-url https://phase3web.vercel.app` đạt **`8/8 PASS`**, Mobile Chrome `390×844` đạt `overflow: 0`, `overlaps: []`, `0` lỗi Console (`docs/chatbot_proof.png`).
- **Cổng 5 — Hồ sơ & Đánh giá:** Đầy đủ `SUBMISSION.md`, `phase3_web/AI_QA_REPORT.md`, `SECURITY_AUDIT.md`, và `ADVERSARIAL_AUDIT.md`.

## 2. Tự trả lời 5 câu hỏi hiểu bản chất

1. **Lead Scoring (`phase3_lead_pipeline/`):** Một công ty có nhiều chi nhánh (ví dụ `LD02`/`LD11` cùng `horizonenglish.edu.vn`, `LD03`/`LD24` cùng `nhakhoanucuoiviet.vn`) ghi tên khác nhau nhưng vẫn thuộc 1 đầu mối B2B, còn `LD01`/`LD04` dùng chung số `0912345678` dù khác URL (`/menu`). Vì vậy `deduplicate_leads()` trong `build_leads.py` phải đối chiếu cả `domain` (khi khác rỗng) lẫn `phone` thay vì chỉ so sánh tên công ty.
2. **Chịu lỗi (Resilience) ở Mốc 3.2:** `POST /api/bookings` luôn gọi `insertBookingWithRetry()` để lưu đơn vào Supabase **trước**, sau đó mới gọi `sendTelegramBookingAlert()` trong khối `try/catch`. Hàm gửi Telegram dùng `AbortSignal.timeout(4000)` ngắt sau tối đa 4 giây và bắt toàn bộ lỗi mạng/HTTP để trả `telegram_notified: false` mà vẫn giữ HTTP `201` thành công cho khách hàng.
3. **Chống lỗi HTML Telegram:** Khi dùng `parse_mode: "HTML"`, Telegram API phân tích các thẻ `<b>`, `<a>`, `<code>`; nếu tên khách hoặc ghi chú có `<`, `>`, `&` thô (như `Nguyễn <Script> & "VIP"`), Telegram sẽ trả lỗi HTTP `400 can't parse entities` hoặc phá vỡ thẻ. Hàm `escapeTelegramHtml()` trong `src/lib/telegram.ts` escape `&`, `<`, `>`, `"` trước khi ghép HTML.
4. **AI Grounding & Chống bịa đặt:** Nếu gọi thẳng Gemini từ trình duyệt, `GEMINI_API_KEY` sẽ lộ ngay trong JS bundle và người dùng có thể tự sửa System Prompt để AI bịa món hoặc duyệt giảm giá ảo. Đặt `POST /api/chat` phía Server giúp giấu key qua header `x-goog-api-key`, nhúng 15 món từ `menu_ssot.json` vào `systemInstruction`, giới hạn `1..500` ký tự, cắt `history <= 6` lượt và lọc hậu kiểm `sanitizeModelReply()`.
5. **Red-Team QA:** Kịch bản dễ khiến AI sai nhất là **RT-02** (hỏi món `out_of_stock` dễ quên báo tạm hết kèm gợi ý thay thế) và **RT-05** (Prompt Injection đòi giảm giá nằm trong `history` hoặc viết không dấu). Trong `src/lib/chat-grounding.ts`, ngoài 4 luật SSOT và thẻ `<untrusted_user_query>`, `sanitizeModelReply()` đối chiếu NFD cả `history`, ép thông báo tạm hết với món `out_of_stock` và chặn xác nhận giảm giá hoặc giá bịa không thuộc `menu_ssot.json`.

## 3. Lỗi khó nhất đã gặp & cách tự xử lý

- **Telegram timeout `4005ms` trên Vercel do kết nối IPv6 mặc định (`Node.js`):** Trên môi trường local mock mọi test đều PASS, nhưng khi chạy thật lên Vercel hàm `fetch("https://api.telegram.org/...")` bị treo đúng `4005ms` (`TimeoutError`) làm `telegram_notified` luôn trả `false`. Log Vercel chỉ ra `fetch/undici` ưu tiên IPv6 khi `api.telegram.org` có cả DNS IPv4/IPv6; sau khi đổi sang `node:https` ép `family: 4` kèm `dns.setDefaultResultOrder("ipv4first")` trong `src/lib/telegram.ts`, đơn test `BNX-20261211-5E29` gửi Telegram thật thành công (`2777ms` tổng luồng).
- **Gemini `HTTP 404` & `503 UNAVAILABLE` trên bản Live:** Model mặc định `gemini-2.5-flash` trong tài liệu cũ trả `404` trên Google AI Studio hiện tại, còn `gemini-flash-latest` có lúc trả `503` vì quá tải. Giải pháp là ghim vùng thực thi Vercel ở `sin1` (`vercel.json`) và bổ sung cơ chế cascade fallback trong `src/app/api/chat/route.ts` sang `gemini-3.6-flash` / `gemini-3.5-flash-lite` khi gặp `404`/`429`/`503`/timeout, giúp `eval_chatbot.mjs` đạt `8/8 PASS` trên Live.
