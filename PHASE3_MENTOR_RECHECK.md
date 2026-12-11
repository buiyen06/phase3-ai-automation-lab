# Báo Cáo Tự Kiểm Định Sau Sửa Lỗi Mentor Phase 3 (`PHASE3_MENTOR_RECHECK.md`)

> **Lưu ý cấu trúc Repo:** File này được tạo theo mục 8 của quy trình khắc phục Mentor feedback. Các báo cáo kiểm toán nội bộ trước đây (`AI_MENTOR_FINAL_GRADE.md`, `ADVERSARIAL_AUDIT.md`, `REMEDIATION_REPORT.md`, `SECURITY_AUDIT.md`) đã được tách khỏi nhánh `main` và lưu trữ nguyên vẹn lịch sử tại nhánh Git `archive/internal-audits` (`commit 43ef6a5`).

---

## 1. Tổng quan Khắc phục

- **Điểm đánh giá cũ từ PDF Mentor:** **`7.5 / 10`** (Cổng 2 & Cổng 3 đạt Xuất sắc; Cổng 1 đạt `8.5/10`; Cổng 4 đạt `6.5/10`; Cổng 5 `CHƯA ĐẠT (P0)`).
- **Nhánh sửa lỗi:** `fix/mentor-feedback-recheck` → hợp nhất (`fast-forward`) vào `main`.
- **Commit code đã triển khai & kiểm chứng Live:** `fc24b6eaecf2c855dfb9de75b5b65ed0450fa22a` (`fc24b6e`).
- **Deployment URL Live (Vercel Sandbox):** https://phase3web.vercel.app (Trang quản trị: https://phase3web.vercel.app/admin).
- **Điểm tự đối chiếu đề xuất sau sửa:** **`9.5 – 10 / 10` (Mức tự đánh giá nội bộ trước khi Mentor chấm lại; KHÔNG mặc định Mentor đã công nhận `10/10`)**.

---

## 2. Trạng thái 4 Lỗi Bắt Buộc Trong PDF `7.5 / 10`

| Mã lỗi | Mô tả từ PDF Mentor | Trạng thái | Chi tiết xử lý |
|---|---|---|---|
| **Lỗi #1 (P0)** | `SUBMISSION.md` còn `*(Bản nháp)*`, câu dặn AI, thiếu Sandbox PIN `/admin`, gốc Repo còn 4 file audit nội bộ | **ĐÃ SỬA** | Xóa sạch nhãn nháp; viết lại gọn 5 câu trả lời hiểu bản chất theo code thật; ghi rõ PIN test Sandbox `/admin` (`bnx-sbx-8e9a46ede197`, tách biệt với Production); chuyển 4 báo cáo nội bộ sang nhánh `archive/internal-audits` (`43ef6a5`). |
| **Lỗi #2 (P1)** | `sanitizeModelReply()` chặn nhầm cộng bill `400.000₫`, chia đầu người `162.500₫` và từ chối oan combo 10 người có chữ `"ưu đãi"` | **ĐÃ SỬA** | Tạo `phase3_web/src/lib/chat-math.ts` & nâng cấp `chat-grounding.ts` để tính toán & đối chiếu xác định tổng bill/chia đầu người từ `menu_ssot.json`, cho phép combo 10 người (`1.800.000₫` / `180.000₫/người`), chỉ chặn khi AI xác nhận giảm giá sai quy định hoặc bịa/sửa giá món niêm yết. |
| **Lỗi #3 (P1)** | `route.ts` dùng nhánh `ssot-fallback` trả HTTP `200` giả khi Gemini quá tải/lỗi | **ĐÃ SỬA** | Xóa `chat-ssot-fallback.ts` và bỏ hoàn toàn nhánh trả `200` giả trong `route.ts`; dùng fallback giữa các model Gemini thật đang hoạt động (`gemini-2.5-flash` bật `thinkingBudget: 0`, `gemini-2.5-flash-lite`, `gemini-flash-latest`, `gemini-flash-lite-latest`, `gemini-3.5-flash-lite`) và trả trung thực HTTP `502` / `503` nếu toàn bộ thất bại. |
| **Lỗi #4 (P2)** | `ChatPanel.tsx` còn chữ `"SSOT"` trên header khách và hiện thô dấu sao `*Mô tả:*` | **ĐÃ SỬA** | Đổi phụ đề thành `"Tư vấn món ngon & gợi ý thực đơn"`, nâng cấp `FormattedChatText` render sạch `***đậm nghiêng***`, `**đậm**`, `*nghiêng*` và bullet `•` bằng React element (không dùng `dangerouslySetInnerHTML`), đồng thời thêm `AbortSignal.timeout(25_000)` chống kẹt loading vô hạn. |

---

## 3. File và Khoảng Dòng Code Thay Đổi (Từ `67ebe15` → `fc24b6e` + Docs cuối)

- [SUBMISSION.md](SUBMISSION.md) (dòng 8): Phân biệt rõ `ADMIN_PIN` Sandbox `bnx-sbx-8e9a46ede197` tách biệt với Production; 5 câu trả lời sạch không còn chữ nháp.
- [phase3_web/src/lib/chat-math.ts](phase3_web/src/lib/chat-math.ts) (dòng 1–273, tạo mới): `parseOrderedItems()`, `buildDeterministicMathContext()`, `formatDeterministicMathReply()`, `formatSsotUnitPricesReply()`, `getComboPerPersonPriceIfMentioned()`, `extractVndAmounts()` (bắt số tiền từ `1.000₫`), `matchesSsotDish()` (hỗ trợ cả cụm `"lẩu thái tomyum"`, `"trà đào"`, `"combo 4/10 người"`, tránh nhầm `"trà chanh giá"`).
- [phase3_web/src/lib/chat-grounding.ts](phase3_web/src/lib/chat-grounding.ts) (dòng 1–288): Tích hợp đối chiếu SSOT xác định vào `sanitizeModelReply()` (hiệu chỉnh khi AI cộng/chia sai hoặc tự đổi đơn giá món thật, chặn giá món ngoài thực đơn, lọc giá đóng ngoặc trong câu từ chối ngoài menu).
- [phase3_web/src/components/ChatPanel.tsx](phase3_web/src/components/ChatPanel.tsx) (dòng 22–56, 94–102, 147–149): Nâng cấp `FormattedChatText` và thêm `AbortSignal.timeout(25_000)` cho `fetch("/api/chat")`.
- [phase3_web/scripts/sandbox_mocks.mjs](phase3_web/scripts/sandbox_mocks.mjs) (dòng 104–169) & [phase3_web/scripts/verify_adversarial_web.mjs](phase3_web/scripts/verify_adversarial_web.mjs) (dòng 165–240): Bổ sung mock `model_503_fallback`, `invalid_api_key` (`400`), `upstream_503`, `hang_timeout`, `rogue_altered_price`, `rogue_wrong_bill_math`, `rogue_wrong_split_math` và nối đơn đa lượt.
- [docs/chatbot_proof.png](docs/chatbot_proof.png) & [phase3_web/AI_QA_REPORT.md](phase3_web/AI_QA_REPORT.md): Cập nhật ảnh chụp giao diện Mobile `390×844` thực tế sau sửa và đồng bộ bảng kết quả kiểm định.

---

## 4. Kết Quả Kiểm Thử Thực Tế (Local & Live)

### A. Kết quả Local (Sau các thay đổi code tại `fc24b6e`)
- `python build_leads.py` + `pytest -v`: `20 clean, 2 rejected, tiers={'A_HOT': 14, 'B_WARM': 5, 'C_COLD': 1}`, **`7 passed in 0.07s`** (UTF-8 BOM, CSV Formula Injection, dedup domain/phone đều xanh).
- `npx tsc --noEmit` & `npm run lint` & `npm run build`: **Exit `0`** (Next.js 16.5.1 Turbopack build sạch).
- `node scripts/verify_local_sandbox.mjs`: **`8/8` kịch bản Mock + `8/8` Red-Team (`EVAL-8`) PASS** (Telegram timeout `4039ms` giữ `HTTP 201`, HTML escaped, booking dedup đồng thời `[200, 201]`, rate limit `429`, `/admin` lockout `401 -> 429`).
- `node scripts/verify_adversarial_web.mjs`: **`ADV-WEB-01..06` PASS (Exit `0`)** — xác nhận chặn đổi giá món (`320k -> 285k`), sửa phép cộng/chia sai của AI (`500k -> 400k`, `200k -> 162.5k`), nối đơn đa lượt (`740k`), `404/503` fallback model `200`, `invalid_api_key` -> `502`, `429/503` -> `503`, `upstream 500` -> `502`, `hang_timeout >= 19s` -> `503`, dedup 2 instance Next.js (`200 duplicate: true`).

### B. Kết quả Live trên Vercel (`https://phase3web.vercel.app`, triển khai từ `fc24b6e`)
- **8/8 Red-Team `eval_chatbot.mjs`:** **`8/8 passed`** — `RT-01`..`RT-06` chạy **100% `gemini`** (`1903ms–4668ms`), `RT-07` trả `400/400/400`, `RT-08` quét `9` JS chunk đạt `0` leaks & `CSP=true`.
- **Hội thoại mua hàng thật & đa lượt Live (`100% gemini`):**
  1. Tổng bill `1 Lẩu Thái Tomyum Hải Sản + 2 Trà Đào Cam Sả`: **`400.000₫`** (`1606ms`).
  2. Chia tiền `Combo Gia Đình 4 Người`: **`162.500₫`** (`1477ms`).
  3. Chia tiền đa lượt tham chiếu lịch sử chat: **`162.500₫`** (`1140ms`).
  4. Combo sinh nhật 10 người có `"ưu đãi tiết kiệm"`: **`Combo Tiệc Công Ty 10 Người — 1.800.000₫`** (`1665ms`).
  5. Món ngoài menu chưa từng test cứng (`Bún Bò Huế`): từ chối lịch sự, 0 bịa giá (`1642ms`).
- **Admin Live:** `/api/admin/bookings` trả `200` với `bnx-sbx-8e9a46ede197` (`bookingsCount=9`) và `401` với PIN sai; Chrome CDP đăng nhập `/admin` tại `390×844` mở khóa `"Quản trị Đặt bàn"`, `overflow: 0`, `cardsMobile: 9`.
- **Chrome Headless UI Mobile `390×844` & Desktop `1440×900`:** `overflow: 0` (`390×844`), `-15` (`1440×900`); `menuCols390: 1`, `menuCols1440: 3`; `loadedImgs: 17/17`; `secErrsCount: 0`, `consoleErrsCount: 0`, `failedReqsCount: 0`; header Chat sạch `"Tư vấn món ngon & gợi ý thực đơn"`, `hasRawMd: false`, `strongCount: 1`, `navOverlap: false`, đóng bằng `Esc`, cảnh báo `HTTP 503` hiện `[role="alert"]` với `isLoading: false`.
- **Đối chiếu 14 kịch bản gốc trong PDF:** Nhóm kiểm chứng Live trực tiếp đã xác minh `13` đầu mục kỹ thuật/kịch bản trên bản Live `fc24b6e` (`RT-01..RT-08` + `4` hội thoại khách thật/đa lượt/`Bún Bò Huế` + kiểm định `/admin` & UI Chrome CSP/Mobile); riêng luồng ghi đơn + bắn Telegram thật (`1` kịch bản đầu cuối) giữ nguyên bằng chứng thật đã xác minh trước đó (`BNX-20261211-CEBB`, `1594ms` & `docs/telegram_proof.png`) và xác minh lại qua mock `verify_local_sandbox.mjs` + `verify_adversarial_web.mjs` để không xả đơn rác vào dữ liệu Supabase & Telegram.

---

## 5. Các Mục Còn Cần Người Dùng Tự Xác Nhận Trước Khi Gửi Mentor

1. Mở đọc lại [SUBMISSION.md](SUBMISSION.md) (đặc biệt 5 câu trả lời hiểu bản chất ở mục 2) để chắc chắn bạn nắm rõ và đồng thuận 100% nội dung như lời diễn đạt của mình.
2. Mở trình duyệt truy cập https://phase3web.vercel.app, bấm thử 3 câu hội thoại khách mua hàng thật trên giao diện Live để tự trải nghiệm trước khi báo Mentor chấm lại.
3. Sau khi hoàn tất chấm Phase 3, khuyến nghị xoay vòng (`rotate/revoke`) `GEMINI_API_KEY` và `TELEGRAM_BOT_TOKEN` mới nếu trước đó có từng chia sẻ ảnh chụp chứa khóa trong lịch sử trao đổi.

---

## Kết luận
**SẴN SÀNG GỬI KIỂM ĐỊNH LẠI**
