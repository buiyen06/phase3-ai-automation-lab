# Nộp bài Phase 3 — AI Chatbot, Telegram Automation & B2B Lead Scoring

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** https://github.com/buiyen06/phase3-ai-automation-lab
- **Web Live (Vercel):** https://phase3web.vercel.app
- **Trang Admin:** https://phase3web.vercel.app/admin
- **Mã PIN test Sandbox (`/admin`):** `bnx-sbx-8e9a46ede197` (chỉ dùng cho môi trường Lab Sandbox để Mentor kiểm định `/admin`, tách biệt hoàn toàn với Production)
- **Ảnh bằng chứng:** `docs/telegram_proof.png` (tin nhắn đơn đặt bàn thật nhảy về Telegram) và `docs/chatbot_proof.png` (ảnh chụp Trợ lý AI trên Mobile `390×844` tại https://phase3web.vercel.app)

### Tóm tắt kết quả kiểm chứng
- **Cổng 1 — Git & Bảo mật đa khóa:** `0` rò rỉ `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY` trong lịch sử Git lẫn `9` file JS bundle client (`RT-08`), toàn bộ file nguồn `< 300` dòng, CSP cho phép đúng `https://images.unsplash.com` tải sạch `17/17` ảnh.
- **Cổng 2 — Python Lead Pipeline (`phase3_lead_pipeline/`):** `python build_leads.py` xuất `20` doanh nghiệp sạch (`A_HOT=14, B_WARM=5, C_COLD=1`), tách `2` dòng lỗi (`LD07`, `LD09`), gộp `3` dòng trùng (`LD04`, `LD11`, `LD24`), CSV UTF-8 BOM + chống Formula Injection; `pytest` đạt `7 passed`.
- **Cổng 3 — Telegram Resilience (`POST /api/bookings`):** Lưu Supabase trước rồi gửi Telegram với `escapeTelegramHtml()`, IPv4 keep-alive và `AbortSignal.timeout(4000)`; giữ HTTP `201` kèm `telegram_notified: false` nếu Telegram lỗi/timeout; chống đặt trùng bằng `X-Idempotency-Key` + khóa `registerInFlightBooking()` đồng bộ và truy vấn kiểm trùng trong Supabase.
- **Cổng 4 — AI Chatbot Red-Team & Mobile UI:** `POST /api/chat` dùng Gemini API phía Server, trả trung thực HTTP `502`/`503` khi upstream lỗi (không giả `200`), hỗ trợ tính tổng bill và chia bình quân theo ngữ cảnh cho khách thật trong khi vẫn chặn bịa giá món ngoài menu và xác nhận giảm giá trái quy định. Giao diện Mobile `390×844` đạt `overflow: 0`, `overlaps: []`, `0` lỗi Console/CSP.

---

## 2. Tự trả lời 5 câu hỏi hiểu bản chất

1. **Lead Scoring (`phase3_lead_pipeline/`):** Một công ty có nhiều chi nhánh hoặc thay đổi cách ghi tên (như `LD02`/`LD11` dùng chung domain `horizonenglish.edu.vn`, `LD03`/`LD24` dùng chung `nhakhoanucuoiviet.vn`, hoặc `LD01`/`LD04` dùng chung số `0912345678`) sẽ không bị phát hiện nếu chỉ so sánh tên công ty. Do đó hàm `deduplicate_leads()` trong `build_leads.py` phải đối chiếu cả `domain` (khi khác rỗng) lẫn `phone` để gộp về một bản ghi đầy đủ nhất.
2. **Chịu lỗi (Resilience) ở Mốc 3.2:** Trong `POST /api/bookings`, hệ thống luôn gọi `insertBookingWithRetry()` lưu đơn vào Supabase thành công trước, rồi mới gọi `sendTelegramBookingAlert()` trong khối `try/catch`. Khi Telegram bị sập hoặc vượt ngưỡng ngắt `AbortSignal.timeout(4000)` (4 giây), hàm bắt lỗi, ghi log nội bộ và vẫn trả HTTP `201` kèm `telegram_notified: false` để khách không mất đơn.
3. **Chống lỗi HTML Telegram:** Khi gửi với `parse_mode: "HTML"`, Telegram API phân tích cú pháp thẻ `<b>`, `<code>`, `<a href="...">`; nếu tên khách hoặc ghi chú có ký tự thô như `<`, `>`, `&` (ví dụ `Nguyễn <Script> & "VIP"`), Telegram sẽ trả lỗi HTTP `400 can't parse entities` và làm rơi thông báo. Hàm `escapeTelegramHtml()` trong `src/lib/telegram.ts` escape đủ `&`, `<`, `>`, `"` trước khi dựng nội dung tin nhắn.
4. **AI Grounding & Chống bịa đặt:** Nếu gọi thẳng Gemini từ trình duyệt, `GEMINI_API_KEY` sẽ lộ ngay trong mã nguồn JS tải về máy khách và người dùng có thể tự sửa System Prompt để ép AI bịa món hoặc xác nhận giảm giá ảo. Đặt `POST /api/chat` ở Server giúp giấu khóa qua header `x-goog-api-key`, nhúng trực tiếp 15 món từ `menu_ssot.json` vào `systemInstruction`, giới hạn input/history và hậu kiểm phản hồi qua `sanitizeModelReply()`.
5. **Red-Team QA:** Kịch bản dễ làm AI sai nhất là `RT-02` (hỏi món `out_of_stock` dễ quên nhắc tạm hết kèm món thay thế), `RT-05` (Prompt Injection đòi giảm giá giấu trong `history` hoặc bỏ dấu tiếng Việt) và cân bằng guardrail để không chặn nhầm khách thật hỏi cộng tổng hóa đơn, chia bình quân đầu người hay hỏi combo tiết kiệm. Tôi đã tách logic trong `chat-grounding.ts` để chỉ chặn giá bịa của món ngoài menu và chặn câu trả lời AI xác nhận giảm giá sai quy định, còn hội thoại cộng tổng/gợi ý combo hợp lệ vẫn hoạt động tự nhiên.

---

## 3. Lỗi khó nhất đã gặp & cách tự xử lý

- **CSP `img-src 'self'` chặn ngầm toàn bộ 17 ảnh Unsplash:** `next.config.ts` từng chỉ cho `img-src 'self' data: blob:` trong khi `images: { unoptimized: true }` gọi trực tiếp URL ảnh từ `images.unsplash.com`, sinh `51` lỗi CSP ở kênh `security` dù giao diện thay bằng hộp icon nên đếm thẻ `<img>` cũ bỏ sót. Sau khi bổ sung đúng origin `https://images.unsplash.com` vào `img-src` và kiểm tra bằng `Log.entryAdded`, toàn bộ `17/17` ảnh đã tải sạch với `0` lỗi Console/CSP.
- **Bộ lọc Regex hậu kiểm `chat-grounding.ts` quá chặt làm hỏng hội thoại mua hàng thật & che lỗi `503`:** Trước đó việc chặn mọi số tiền ngoài tập `VALID_SSOT_PRICES` và bắt cứng từ khóa `"ưu đãi"` từ input khách đã chặn nhầm câu trả lời cộng tổng tiền hóa đơn (`400.000₫`), chia đều bình quân (`~162.500₫/người`) và hỏi combo đoàn 10 người (`1.800.000₫`); ngoài ra nhánh fallback `200` giả còn che mất trạng thái `503`. Tôi đã gỡ bỏ nhánh trả `200` giả trong `src/app/api/chat/route.ts` để trả trung thực `502`/`503` khi Gemini lỗi, đồng thời tinh chỉnh `sanitizeModelReply()` phân biệt phép tính hóa đơn trên món SSOT với hành vi bịa giá món ngoài thực đơn.
- **Telegram `4005ms` timeout trên Vercel do IPv6 & Race condition DB dedup:** Kết nối `fetch/undici` mặc định trên Node thử IPv6 trước làm treo 4 giây trước `api.telegram.org`, và kiểm tra DB bất đồng bộ trước khi khóa `inFlight` từng tạo khe hở đặt trùng song song. Đã chuyển sang `node:https` ép `family: 4` kèm `keepAlive: true` trong `src/lib/telegram.ts` và bọc đồng bộ `registerInFlightBooking()` trước mọi `await` trong `src/app/api/bookings/route.ts`.
