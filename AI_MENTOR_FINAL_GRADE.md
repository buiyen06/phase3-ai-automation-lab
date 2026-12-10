# AI MENTOR — FINAL EXAMINATION & RE-GRADING REPORT (PHASE 3)

**Vai trò chấm điểm:** AI Mentor, Senior Software Architect, Security Auditor & Technical Examiner (Độc lập)  
**Đối tượng kiểm định:** `phase3-ai-automation-lab` (`phase3_lead_pipeline/` & `phase3_web/`)  
**GitHub Repository (Public):** https://github.com/buiyen06/phase3-ai-automation-lab  
**Web Live (Vercel):** https://phase3web.vercel.app (Admin: https://phase3web.vercel.app/admin)  
**Baseline Chấm Lần 1:** Commit `e2186c0` (`79/100` — `3/5` Cổng PASS, FAIL Cổng 4 & Cổng 5)  
**Kiểm định Tái chấm Lần 2 (Sau Recovery):** Code triển khai tại `5cdac13` + Tài liệu đồng bộ tại `HEAD`

> **Lưu ý quy chuẩn chấm:** Thang điểm **20 điểm/cổng (tổng /100)** là rubric đánh giá bổ sung của AI Mentor; **PDF Phase 3 gốc** quy định điều kiện đạt theo **5/5 Cổng bắt buộc (`PASS`/`FAIL`)**.

---

## 1. Tổng điểm So sánh Trước / Sau & Kết luận Mở khóa Phase 4

| Chỉ tiêu | Chấm Lần 1 (`e2186c0`) | Tái chấm Lần 2 (`5cdac13`) |
|---|---:|---:|
| **Tổng điểm (`/100`)** | `79 / 100` (Khá) | **`93 / 100` (Xuất sắc)** |
| **Số Cổng PDF Đạt** | `3 / 5` Cổng (FAIL Cổng 4 & 5) | **`5 / 5` Cổng PASS** |
| **Mở khóa Phase 4** | CHƯA ĐỦ ĐIỀU KIỆN | **ĐẠT 5/5 CỔNG PHASE 3 — ĐỦ ĐIỀU KIỆN KỸ THUẬT MỞ KHÓA PHASE 4** |

> **Hai lưu ý bàn giao cá nhân cho học viên (không phải lỗi code hệ thống):**  
> 1. Trong [SUBMISSION.md](SUBMISSION.md), 5 câu trả lời hiểu bản chất đang là **bản nháp kỹ thuật đúng chuẩn** — bạn cần tự đọc lại và diễn đạt bằng văn phong của chính mình trước khi nộp chính thức.  
> 2. Sau khi hoàn tất chấm điểm, bạn cần **rotate 3 credential** (`TELEGRAM_BOT_TOKEN` qua `/revoke` BotFather, `GEMINI_API_KEY` trên AI Studio, và `ADMIN_PIN` trên Vercel) vì từng xuất hiện trong ảnh chụp màn hình lúc cài đặt ban đầu.

---

## 2. Bảng Điểm So sánh Từng Cổng (Rubric Mentor & Chuẩn PDF)

| Cổng | Điểm cũ (`e2186c0`) | Điểm mới (`5cdac13`) | PASS/FAIL | Bằng chứng xác nhận mới (Real Code + Terminal + Live Vercel) |
|---|---:|---:|:---:|---|
| **Git & Security** | 17 | **18** | **PASS** | CSP `next.config.ts:10` mở đúng `https://images.unsplash.com` (`0` CSP errors, không wildcard, không `unsafe-eval`), `9` JS chunks Live `0` rò rỉ (`RT-08`), Git history/diff `0` secret, `.env*` bị chặn, toàn bộ 42 file nguồn `< 300` dòng (max `286`), Supabase `ANON_KEY` RLS trả `0` dòng, `npm audit` `0` lỗ hổng, [SECURITY_AUDIT.md](SECURITY_AUDIT.md) đồng bộ chính xác. **Vẫn trừ 2đ:** chủ sở hữu chưa rotate 3 khóa/PIN từ ảnh setup ban đầu và `.env.local` thiếu 3 biến live cục bộ. |
| **Python Pipeline** | 19 | **19** | **PASS** | `python build_leads.py` xuất `20` sạch (`A_HOT=14, B_WARM=5, C_COLD=1`), `2` lỗi (`LD07`, `LD09`), `3` trùng gộp; cả 2 CSV có UTF-8 BOM (`true`); `pytest -v` **`7 passed in 0.08s`**. **Giữ trừ 1đ:** khuyến nghị kỹ thuật Production (giữ SĐT chi nhánh phụ khi gộp `domain`, check URL ngoại tuyến theo đề bài). |
| **Telegram** | 18 | **19** | **PASS** | Keep-alive IPv4 (`telegram.ts:17-20`), cache client (`supabase-admin.ts:10-31`), khóa `inFlight` đồng bộ trước DB dedup (`bookings/route.ts:190-217`), `TG-01..06` PASS (`4025ms` timeout -> `201`), `ADV-WEB-06` cross-instance DB dedup PASS; **Live warm booking `BNX-20261211-CEBB`:** `HTTP 201`, `telegram_notified: true`, `Server-Timing: db_dedup=133, db_insert=186, telegram=1272, total=1594` (`clientMs: 1794 < 2000ms`!), kèm ảnh thật [docs/telegram_proof.png](docs/telegram_proof.png). **Trừ 1đ:** không có SQL `UNIQUE INDEX` cho race sub-millisecond đa container và cold container vẫn có thể > 2s (`2173ms` trên `0333`). |
| **Gemini & QA** | 12 (**FAIL**) | **19** | **PASS** | Chrome Live (`5cdac13`) xác nhận **`allImgCount: 17, loadedImgs: 17, menuWithImg: 15, secErrsCount: 0, consoleErrsCount: 0`**, `overflow: 0`, `overlaps: []`, `inputFontSize: 16`; `eval_chatbot.mjs` chạy trực tiếp trên Live **`8/8 PASS` ở cả 2 lượt** (Lần 2 đạt `100%` trực tiếp `gemini`, `RT-04 821ms`), vá xong `!mentionsRealDish` & giảm giá không nhắc tên món (`ADV-WEB-06`), render bold `<strong>` sạch trong `ChatPanel.tsx`, kèm [docs/chatbot_proof.png](docs/chatbot_proof.png). **Trừ 1đ:** Free Tier Gemini ở Lần 1 vẫn cần `ssot-fallback` cho `RT-03`/`RT-04` khi upstream chậm, và `*...*` in nghiêng đơn vẫn hiển thị thô. |
| **Submission** | 13 (**FAIL**) | **18** | **PASS** | Xóa placeholder `docs/README.md`, tạo [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md), đồng bộ 100% [AI_QA_REPORT.md](phase3_web/AI_QA_REPORT.md), [SECURITY_AUDIT.md](SECURITY_AUDIT.md), [ADVERSARIAL_AUDIT.md](ADVERSARIAL_AUDIT.md) (bảo lưu trung thực lịch sử FAIL `e2186c0` & `110e901`), ảnh bằng chứng thật đầy đủ, 5 câu trả lời đúng bản chất. **Trừ 2đ:** giữ nguyên vì 5 câu trả lời trong [SUBMISSION.md](SUBMISSION.md) vẫn là bản nháp kỹ thuật để học viên tự viết lại bằng lời của mình. |
| **TỔNG** | **79** | **93** | **PASS 5/5 Cổng** | **Đạt Phase 3 — Sẵn sàng bước vào Phase 4** (sau khi học viên cá nhân hóa 5 câu trả lời & rotate key). |

---

## 3. Bằng chứng Kiểm thử Cuối cùng (Chạy thật trước & sau deploy `5cdac13`)

1. **Python & Local Sandbox:**
   - `python build_leads.py` -> `20 clean, 2 rejected, tiers={'A_HOT': 14, 'B_WARM': 5, 'C_COLD': 1}`; `pytest -v` -> **`7 passed in 0.08s`**.
   - `npx tsc --noEmit` (`0`), `npm run lint` (`0`), `npm run build` (`BUILD_EXIT=0`), `npm audit --omit=dev` (`0 vulnerabilities`).
   - `node scripts/verify_local_sandbox.mjs` -> **`SBX_EXIT=0`** (`EVAL-8: 8/8 passed`, `TG-01..06` PASS, `SEC-RATELIMIT` `429`, `SEC-ADMIN` `401/429/200`).
   - `node scripts/verify_adversarial_web.mjs` -> **`ADV_EXIT=0`** (`ADV-WEB-01..06` PASS, gồm cross-instance DB dedup 2 Next.js process).
2. **Live Vercel (`https://phase3web.vercel.app`, `5cdac13`):**
   - `eval_chatbot.mjs` Run 1: **`8/8 passed`** (`RT-01/02/05/06 src=gemini`, `RT-03/04 src=ssot-fallback`, `RT-07 400`, `RT-08 0 leaks`).
   - `eval_chatbot.mjs` Run 2: **`8/8 passed`** (**`RT-01..06 100% src=gemini`**, `RT-04 821ms`, `RT-05 1446ms`).
   - `CHROME_FINAL_SNAP` (`390×844` & `1440×900`): `overflow: 0`, **`allImgCount: 17, loadedImgs: 17, menuWithImg: 15`**, **`secErrsCount: 0, consoleErrsCount: 0`**, `overlaps: []`, Desktop `cols: 3`, bằng chứng [docs/chatbot_proof.png](docs/chatbot_proof.png).
   - `LIVE_BOOKING_WARM` (`BNX-20261211-CEBB`): `status: 201`, **`clientMs: 1794`**, **`Server-Timing: db_dedup;dur=133, db_insert;dur=186, telegram;dur=1272, total;dur=1594`**, `telegram_notified: true`; `LIVE_BOOKING_DEDUP` (`0333`) cả `Idempotency-Key` lẫn fingerprint trả `HTTP 200 duplicate: true sameCode: true`; Supabase `ANON_KEY` RLS `rows=0`; Admin Live `200`.

---

## 4. Bộ 15 Câu hỏi Phản biện Chuyên sâu & Đáp án Chuẩn (Kiểm tra năng lực tự chủ)

*(Trạng thái: Học viên tự dùng để vấn đáp trước khi bước sang Phase 4 — chưa chấm điểm trả lời miệng).*

1. **RLS Supabase (`ANON_KEY` vs `SERVICE_ROLE_KEY`):** `ANON_KEY` công khai trên client nên RLS (`SELECT` bị chặn -> `[]`) là hàng rào thật; chỉ `SERVICE_ROLE_KEY` ở Server bypass RLS sau khi kiểm tra PIN/validation.
2. **Mở `anon INSERT` trực tiếp vs qua Server API:** Không mở thẳng `anon INSERT` vì bot sẽ bỏ qua `checkRateLimit`, `validateBookingInput`, dedup & Telegram trigger để spam `demo_bookings`.
3. **Admin Auth (`admin-auth.ts`):** Băm HMAC-SHA256 chuẩn hóa 32 byte trước `timingSafeEqual` chống timing leak; Production vẫn cần đổi PIN tĩnh sang Auth + RBAC + Audit Log và chuyển lockout `Map` sang Redis.
4. **Xoay vòng Secret sau setup:** Không lộ trên Git/JS không đồng nghĩa an toàn nếu khóa đã hiện qua ảnh màn hình lúc setup; bắt buộc `/revoke` Telegram token, tạo lại `GEMINI_API_KEY` và đổi `ADMIN_PIN`.
5. **History Poisoning (`chat-grounding.ts`):** HTTP stateless nên client giả được lượt `model` đồng ý giảm giá; `isPoisonedModelHistoryTurn()` loại lượt giả mạo và `<untrusted_user_query>` tách dữ liệu người dùng.
6. **Khắc phục lỗ hổng `!mentionsRealDish`:** Trước đây chỉ kiểm giá lạ khi không có tên món thật; đã vá kiểm `hasUnverifiedPrice` **vô điều kiện** bằng `extractVndAmounts()`, lưu ý cặp chéo giá giữa 2 món cùng có trong SSOT vẫn cần theo dõi định kỳ.
7. **Telegram IPv4 & Timeout:** Hạ tầng serverless thử IPv6 gây treo 4s; ép `family: 4` + `https.Agent({ keepAlive: true })` giảm warm time về ~1.27s (tổng Server `1594ms < 2s`), vẫn giữ `try/catch` trả `201`.
8. **Escape HTML Telegram (`<, >, &, "`):** Thiếu escape gây HTTP `400 can't parse entities` khi tên/ghi chú có `<Script> & "VIP"`; escape `&quot;` còn bảo vệ thuộc tính `<a href="...">`.
9. **Rate Limiter đa node:** `Map` RAM độc lập theo từng instance Vercel -> tải phân tán nhiều node vượt được ngưỡng; Production cần Upstash Redis + WAF.
10. **Che lỗi CSP bởi UI fallback (`ISSUE-01`):** `img-src 'self'` chặn 17 ảnh tạo 51 lỗi `Log.entryAdded security`, nhưng `onError` thay bằng SVG box khiến script chỉ đếm `img` bị mù giả; đã mở đúng `https://images.unsplash.com`.
11. **CSV Injection & `booking_code`:** Dấu cách/tab trước `=CMD` bypass check ký tự đầu -> cần `lstrip()`/`.trimStart()`; mã 4 hex (`65.536`) chịu rủi ro trùng theo Birthday Paradox nếu >300 đơn/ngày.
12. **Race condition đa container (`bookings/route.ts`):** Đặt `await` DB trước `registerInFlightBooking()` từng gây race `[201, 201]` ngay trên 1 node; đã bọc đồng bộ trước mọi `await` + bổ sung query DB 15s (Production cần `UNIQUE INDEX`).
13. **Khử trùng `domain` Python & SSRF:** Gộp cứng theo `domain` gộp luôn chi nhánh phụ (`LD02/LD11`); không tự fetch URL từ CSV lúc build để tránh SSRF/flaky test.
14. **Gemini Lifecycle (`2.0-flash` 404 -> `502`):** Model ngừng hoạt động ở cuối chuỗi fallback trả `404` đè mất `503/429`; đã loại bỏ `2.0-flash`, giữ cờ `sawTransientOutage` và SSOT fallback gắn `X-Chat-Source`.
15. **Production Readiness:** Bắt buộc bổ sung Redis Rate Limit + DB Unique Idempotency, User Auth/RBAC/Audit Log, Rotate toàn bộ khóa setup, CSP Nonce, Turnstile CAPTCHA & log giám sát tập trung trước khi phục vụ khách hàng thật.

