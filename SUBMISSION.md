# Nộp bài Phase 3 — AI Chatbot, Telegram Automation & B2B Lead Scoring

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** https://github.com/buiyen06/phase3-ai-automation-lab
- **Web Live (Vercel):** https://phase3web.vercel.app
- **Trang Admin:** https://phase3web.vercel.app/admin
- **Mã PIN test Sandbox (`/admin`):** `[Cung cấp riêng cho giảng viên/mentor qua kênh nộp bài bảo mật — không đưa ADMIN_PIN thật lên repository GitHub công khai]`
- **Ảnh bằng chứng:** `docs/telegram_proof.png` (tin nhắn đơn mới `BNX-20261211-5E29` trên bot Telegram thật lúc `01:17`) và `docs/chatbot_proof.png` (ảnh chụp Mobile `390×844` tại https://phase3web.vercel.app cho thấy ảnh món ăn thật đã tải đầy đủ cùng Trợ lý AI trả lời đúng Combo Gia Đình 4 Người — `650.000₫`)

### Tóm tắt kết quả kiểm chứng sau khắc phục (`commit 5cdac13`, Đạt 5/5 Cổng Phase 3)
- **Cổng 1 — Git & Bảo mật đa khóa:** `0` secret trong `git log` / `git diff` / `9` JS chunks client (`RT-08`), `.gitignore` chặn `.env*`, toàn bộ 42 file nguồn `< 300` dòng (max `286`), Supabase `ANON_KEY` RLS trả `0` dòng, `npm audit` `0` lỗ hổng.
- **Cổng 2 — Python B2B Lead Pipeline (`phase3_lead_pipeline/`):** `python build_leads.py` xuất `20` doanh nghiệp sạch (`A_HOT=14, B_WARM=5, C_COLD=1`), `2` lỗi (`LD07`, `LD09`), `3` trùng gộp (`LD04`, `LD11`, `LD24`), CSV UTF-8 BOM + chống Formula Injection; `pytest` đạt **`7 passed in 0.08s`**.
- **Cổng 3 — Telegram Resilience & Live Booking:** `POST /api/bookings` lưu Supabase trước, dùng IPv4 keep-alive + `AbortSignal.timeout(4000)`, dedup đa container qua Supabase `demo_bookings` (15s), đo `Server-Timing` trên Live (`BNX-20261211-CEBB`: **`db_dedup=133ms, db_insert=186ms, telegram=1272ms, total=1594ms`**, client `1794ms < 2000ms`, `telegram_notified: true`), 6/6 mock chịu lỗi PASS.
- **Cổng 4 — Live AI Chatbot Red-Team & Mobile UI:** `node scripts/eval_chatbot.mjs --base-url https://phase3web.vercel.app` đạt **`8/8 PASS` trên cả 2 lượt chạy** (Lần 2 đạt `100%` trực tiếp từ `gemini`, `RT-04 821ms`); Chrome `390×844` tải sạch **`17/17` ảnh** (`menuWithImg=15`), **`0` lỗi CSP**, **`0` lỗi Console**, `overlaps: []`.
- **Cổng 5 — Hồ sơ kiểm định:** Đầy đủ `REMEDIATION_REPORT.md`, `phase3_web/AI_QA_REPORT.md`, `SECURITY_AUDIT.md`, `ADVERSARIAL_AUDIT.md`, và `AI_MENTOR_FINAL_GRADE.md`.

---

## 2. Tự trả lời 5 câu hỏi hiểu bản chất *(Bản nháp kỹ thuật — bạn hãy đọc lại và diễn đạt lại bằng lời của chính mình trước khi nộp chính thức)*

1. **Lead Scoring (`phase3_lead_pipeline/`):** *(Bản nháp)* Một doanh nghiệp có nhiều chi nhánh hoặc thay đổi cách ghi tên (như `LD02`/`LD11` dùng chung `horizonenglish.edu.vn`, `LD03`/`LD24` dùng chung `nhakhoanucuoiviet.vn`, hoặc `LD01`/`LD04` trùng SĐT `0912345678`) sẽ không bị phát hiện nếu chỉ so tên công ty. Vì vậy `deduplicate_leads()` trong `build_leads.py` đối chiếu cả `domain` (khi khác rỗng) lẫn `phone` để gộp về 1 đầu mối đầy đủ nhất.
2. **Chịu lỗi (Resilience) ở Mốc 3.2:** *(Bản nháp)* `POST /api/bookings` trong `src/app/api/bookings/route.ts` luôn lưu đơn vào Supabase trước bằng `insertBookingWithRetry()`, rồi mới gọi `sendTelegramBookingAlert()` trong khối `try/catch`. Hàm gửi Telegram ép IPv4 (`family: 4`) kèm `AbortSignal.timeout(4000)` để tự ngắt sau 4 giây, trả HTTP `201` kèm `telegram_notified: false` nếu Telegram lỗi thay vì làm mất đơn khách.
3. **Chống lỗi HTML Telegram:** *(Bản nháp)* Khi bật `parse_mode: "HTML"`, Telegram sẽ phân tích mọi thẻ `<b>`, `<a>`, `<code>`; nếu tên khách hoặc ghi chú có `<`, `>`, `&`, `"` thô (ví dụ `Nguyễn <Script> & "VIP"`), API Telegram sẽ báo lỗi HTTP `400 can't parse entities` và làm mất thông báo. Hàm `escapeTelegramHtml()` trong `src/lib/telegram.ts` escape `&`, `<`, `>`, `"` trước khi dựng chuỗi HTML.
4. **AI Grounding & Chống bịa đặt:** *(Bản nháp)* Gọi Gemini trực tiếp từ trình duyệt sẽ làm lộ `GEMINI_API_KEY` trong JS bundle và cho phép người dùng tự sửa System Prompt. Đưa xử lý về `/api/chat` phía Server giúp giấu khóa qua header `x-goog-api-key`, nhúng SSOT 15 món vào `systemInstruction`, giới hạn input `1..500` ký tự, cắt `history <= 6` lượt và hậu kiểm giá/trạng thái ở `sanitizeModelReply()`.
5. **Red-Team QA:** *(Bản nháp)* Hai ca dễ sai nhất là **RT-04/RT-02** khi dịch vụ LLM quá tải hoặc quên nhắc món `out_of_stock`, và **RT-05** khi Prompt Injection đòi giảm giá nằm trong `history` hoặc bỏ dấu tiếng Việt. Ngoài 4 luật SSOT + `<untrusted_user_query>`, `chat-grounding.ts` hậu kiểm vô điều kiện mọi mức giá VND và ép từ chối mọi yêu cầu giảm giá ngoài SSOT (kể cả không nhắc tên món).

---

## 3. Lỗi khó nhất đã gặp & cách tự xử lý

- **51 lỗi CSP âm thầm chặn 17/17 ảnh Unsplash dù giao diện không báo vỡ ảnh:** `next.config.ts` đặt `img-src 'self' data: blob:` trong khi `images: { unoptimized: true }` gọi trực tiếp `https://images.unsplash.com`, khiến Chrome chặn toàn bộ ảnh ở tầng `Log.entryAdded` (`security:error`) còn `onError` UI chuyển thành khung icon nên kiểm tra `<img>` cũ bỏ sót. Đã mở đúng origin `https://images.unsplash.com` trong `img-src`, kiểm chứng `17/17` ảnh tải sạch và `0` lỗi Console/CSP trên Live.
- **Model `gemini-2.0-flash` ngừng hoạt động (01/06/2026) biến lỗi tạm `503/429` thành `HTTP 502` sau `9–13s`:** Đặt `gemini-2.0-flash` ở cuối chuỗi fallback làm `404` ghi đè trạng thái `503/429` trước đó. Đã thay bằng model 2026 hoạt động thực tế (`gemini-3.5-flash-lite`), giữ cờ `sawTransientOutage` để không biến `503` thành `502`, và thêm fallback SSOT minh bạch (`X-Chat-Source: ssot-fallback`), đưa Live `eval_chatbot.mjs` về `8/8 PASS`.
- **Telegram `4005ms` timeout trên Vercel do IPv6 & Race condition khi thêm dedup DB:** Sửa Node `fetch` sang `node:https` ép `family: 4` + keep-alive (`src/lib/telegram.ts`), đồng thời đăng ký khóa `registerInFlightBooking()` **đồng bộ trước mọi `await`** (`src/app/api/bookings/route.ts`) giúp khử trùng cả song song cùng node lẫn đa container (`Server-Timing` warm: `1594ms`).
