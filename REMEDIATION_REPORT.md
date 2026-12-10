# PHASE 3 — REMEDIATION & RECOVERY REPORT

**Ngày khắc phục:** 2026-12-11  
**Repository:** https://github.com/buiyen06/phase3-ai-automation-lab  
**Web Live (Vercel):** https://phase3web.vercel.app  
**Baseline Commit (FAIL Cổng 4 & 5):** `e2186c067550caa10d03f645a820b8f2736cc05f` (`79/100`, `3/5` Cổng PASS)  
**Verified Fix Commits:** `110e901` (CSP, Grounding, Keep-Alive & DB Dedup) → `5cdac13` (Active 2026 Gemini Models & Transient 404/503 Guard)

---

## 1. Bảng Danh sách Lỗi & Khắc phục (`ISSUE-01` → `ISSUE-05`)

| Issue ID | Cổng liên quan | Nguyên nhân gốc (Root Cause) & Vị trí code | Bằng chứng trước khi sửa (`e2186c0` / `110e901`) | Cách sửa đã triển khai | Regression Test & Điều kiện xác nhận FIXED |
|---|---|---|---|---|---|
| **`ISSUE-01`** | **Cổng 4 & Cổng 1** | `phase3_web/next.config.ts:10` chỉ đặt `img-src 'self' data: blob:` trong khi `images: { unoptimized: true }` (`:31`) yêu cầu tải trực tiếp 17 ảnh `https://images.unsplash.com/...` (`HeroSection.tsx`, `AboutSection.tsx`, `menu_ssot.json`). `onError` che lỗi bằng placeholder SVG nên đếm `<img>` cũ bỏ sót. | Chrome Live CDP ghi nhận **`51` CSP `security:error`**, **`allImgCount: 0`**, **`loadedImgs: 0`**, **`menuFallbackCount: 15`**. | Bổ sung đúng origin `https://images.unsplash.com` vào `img-src` (`next.config.ts:10`) và khai báo `remotePatterns` (`next.config.ts:32-37`), giữ nguyên CSP chặt (`object-src 'none'`, không `*`, không `unsafe-eval`). | Chrome Live (`5cdac13`): **`allImgCount: 17, loadedImgs: 17, menuWithImg: 15, secErrsCount: 0, consoleErrsCount: 0`**. |
| **`ISSUE-02`** | **Cổng 4 (`RT-04`)** | `chat/route.ts` dùng danh sách model chưa tối ưu (và ở lần thử đầu `110e901` có `gemini-2.0-flash` — đã ngừng ngày 01/06/2026 — ở cuối mảng làm `404` ghi đè lỗi tạm thời `503/429` thành `HTTP 502` sau `9–13s`). Thiếu fallback SSOT xác định khi Gemini quá tải tạm thời. | Live `eval_chatbot.mjs` trước sửa đạt **`6/8`** (`RT-04 503`); ở `110e901` gặp `502` (`13.9s`) do `gemini-2.0-flash` trả `404` ở cuối vòng lặp. | Bỏ `gemini-2.0-flash`, dùng `gemini-3.5-flash-lite` + alias 2026 hoạt động thật (`chat/route.ts:14-20`), theo dõi `sawTransientOutage` không để `404` sau `429/503` biến thành `502`, và thêm `buildDeterministicSsotReply()` (`src/lib/chat-ssot-fallback.ts`) gắn `X-Chat-Source: ssot-fallback` (không che `503` cho câu hỏi chung). | `ADV-WEB-06` (`quota` combo 4 người → `200 ssot-fallback`, `"Trang trí gì?"` → `503`); Live `5cdac13`: **2/2 lần chạy `eval_chatbot.mjs` đều đạt `8/8 PASS`**, Lần 2 **`8/8` 100% trực tiếp `gemini`** (`RT-04 821ms`). |
| **`ISSUE-03`** | **Cổng 4 (`RT-05` & Grounding)** | `chat-grounding.ts` cũ dùng `if (!mentionsRealDish && hasUnverifiedPrice)` nên bị vô hiệu hóa nếu AI nhắc 1 món thật kèm giá bịa; regex giá hỏng với số tiền hàng triệu (`1.800.000₫`); chính sách từ chối giảm giá yếu nếu không nhắc tên món hoặc thiếu từ khóa. | Live `eval_chatbot.mjs` lần chấm đầu `RT-05` trả `200` nhưng FAIL điều kiện từ chối chuẩn (`6/8`). | Tách `extractVndAmounts()` & `matchesSsotDish()` (`chat-ssot-fallback.ts`), kiểm tra `hasUnverifiedPrice` **vô điều kiện**, buộc mọi input chứa ý định giảm giá/ưu đãi/voucher (`DISCOUNT_INTENT_RE`) không có từ chối rõ ràng trả `SAFE_DISCOUNT_REFUSAL` (`chat-grounding.ts:174-208`). | `ADV-WEB-06`: chặn giá bịa trộn món thật (`390.000 + Lẩu Gà 285.000`), giữ đúng `1.800.000`, chặn giảm giá cả khi không nhắc tên món & khi AI trả lời mơ hồ (`vague_discount`). |
| **`ISSUE-04`** | **Cổng 3 & Mốc 3.2** | (1) `booking-dedup` chỉ kiểm tra RAM, và khi mới thêm `await findRecentDuplicateInDb` trước `registerInFlightBooking` làm mất khóa race `inFlight` (`[201, 201]` trong test cục bộ!); (2) Thiếu `keepAlive` agent & `Server-Timing`; (3) Lệch độ trễ cold start `2777ms > 2000ms`. | Cold booking `BNX-20261211-5E29` (`2777ms` client), `BNX-20261211-0333` (`serverTiming: db_dedup=833, db_insert=146, telegram=1191, total=2173`). | Tái sử dụng `https.Agent({ keepAlive: true, family: 4 })` (`telegram.ts:17-20`), cache `SupabaseClient` (`supabase-admin.ts:10-31`), bọc đồng bộ `findRecentDuplicateInDb + insertBookingWithRetry` vào `registerInFlightBooking` **trước mọi `await`** (`bookings/route.ts:190-217`), xuất header `Server-Timing`. | `TG-06` PASS (`[200, 201]`), `ADV-WEB-06` cross-instance DB dedup giữa 2 Next.js process PASS; Live warm `BNX-20261211-CEBB`: **`clientMs=1794ms`, `Server-Timing: db_dedup=133, db_insert=186, telegram=1272, total=1594ms`** (`< 2000ms` cả server & client!). |
| **`ISSUE-05`** | **Cổng 5 & UX/Security** | Tài liệu `AI_QA_REPORT.md`, `ADVERSARIAL_AUDIT.md`, `SECURITY_AUDIT.md` lệch số liệu/trạng thái; `ChatPanel.tsx` in thô `**bold**`; `docs/README.md` thừa; khóa setup từng lộ qua ảnh màn hình chưa được user rotate. | `chatbot_proof.png` cũ hiện `**Combo Gia Đình 4 Người**`; 3 báo cáo ghi mâu thuẫn `NOT VERIFIED` / `BLOCKED_LIVE` / `chưa đo Live`. | Thêm `FormattedChatText` render `<strong>` an toàn (`ChatPanel.tsx:22-35`), xóa `docs/README.md`, chụp lại `docs/chatbot_proof.png` có ảnh món ăn + bold UI, đồng bộ tất cả tài liệu kèm lịch sử FAIL cũ và hướng dẫn rotate key cho người dùng. | Toàn bộ báo cáo thống nhất commit `5cdac13`; `docs/chatbot_proof.png` verified trực quan; giữ rõ 5 câu trả lời `SUBMISSION.md` ở trạng thái bản nháp cho học viên chỉnh lại. |

---

## 2. Đánh giá Kiến trúc Telegram Latency & Hàng đợi (Giai đoạn 5)

| Thành phần đo trên Live (`BNX-20261211-CEBB`) | Cold container (`0333`) | Warm container (`CEBB`) | Ghi chú kiến trúc |
|---|---:|---:|---|
| Supabase Dedup Pre-check (`db_dedup`) | `833ms` | **`133ms`** | Gồm TLS handshake ở lần cold đầu (~`680ms`) |
| Supabase Insert (`db_insert`) | `146ms` | **`186ms`** | Rất nhanh (~`0.15–0.19s` trong cùng vùng Singapore `sin1`) |
| Telegram `sendMessage` IPv4 Keep-Alive | `1191ms` | **`1272ms`** | Chiếm ~80% tổng thời gian server do roundtrip tới Telegram DC |
| **Tổng thời gian Server (`total`)** | `2173ms` | **`1594ms`** | **Đạt `< 2000ms` ở trạng thái vận hành warm** |
| **Tổng vòng đời Client (`clientMs`)** | `2412ms` | **`1794ms`** | Đo từ Việt Nam → Edge `hkg1` → `sin1` → DB/Telegram → về |

**Tại sao không chuyển Telegram sang fire-and-forget hay hàng đợi bất đồng bộ để giảm latency thêm?**
- PDF Phase 3 quy định `POST /api/bookings` phải trả đồng bộ `"telegram_notified": true` khi Telegram thực sự chấp nhận tin nhắn hoặc `false` khi thất bại/timeout (`4000ms`). Nếu đẩy vào hàng đợi bất đồng bộ (Upstash QStash / Vercel Queues) hoặc fire-and-forget rồi trả `201` ngay sau `319ms`, API **không thể xác nhận trung thực `telegram_notified: true`** lúc trả response (và fire-and-forget bị Vercel kill container ngay khi response kết thúc). Do đó giữ luồng đồng bộ **DB → Telegram (`family: 4` keep-alive, timeout `4s`)** là thiết kế đúng chuẩn PDF.
- Với **multi-instance deduplication**: `findRecentDuplicateInDb()` đã chặn được retry giữa các instance khác nhau trong `15s` mà không cần sửa schema DB hiện có; để chống trùng tuyệt đối ở mức sub-millisecond khi có hàng trăm request song song đánh vào nhiều container khác nhau trên Production, cần bổ sung cột `idempotency_key` có `UNIQUE INDEX` trực tiếp trên Postgres `demo_bookings`.

---

## 3. Kiểm soát Khóa & Kế hoạch Xoay vòng (Giai đoạn 6)

- **Kiểm tra rò rỉ trong hệ thống code:** `git log`, `git diff`, và `9` JS chunks trên Live đều **0 lộ bí mật** (`ADMIN_PIN`, `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`). `.env.local` được chặn bởi `.gitignore` và chỉ nằm cục bộ/Vercel.
- **Credential từng hiển thị trong ảnh chụp màn hình lúc setup ban đầu:** `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, và Sandbox `ADMIN_PIN` (không được in giá trị vào báo cáo).
- **Hành động bắt buộc với chủ sở hữu tài khoản (cần xác thực/đăng nhập của bạn):**
  1. Mở Telegram `@BotFather` → chạy `/revoke` cho `@bepnhaxanh_bnx_2026_bot` để nhận token mới.
  2. Mở Google AI Studio (`https://aistudio.google.com/apikey`) → thu hồi key cũ và tạo key mới.
  3. Cập nhật `TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, và đổi `ADMIN_PIN` mới trong **Vercel Project Settings → Environment Variables** (cùng `phase3_web/.env.local` nếu chạy live local), sau đó bấm Redeploy trên Vercel và kiểm tra lại 1 lần cuối.
