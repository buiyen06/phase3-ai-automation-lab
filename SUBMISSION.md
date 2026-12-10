# Nộp bài Phase 3 — AI Chatbot, Telegram Automation & B2B Lead Scoring

> **Trạng thái hiện tại:** Đã deploy Live Vercel, Admin `/admin` + Supabase thông suốt (`401`/`200`), và **AI Chatbot đạt 8/8 PASS trên Live Gemini API** (`docs/chatbot_proof.png`). Còn duy nhất bước bạn tự đặt thử 1 đơn bàn trên Live để kiểm chứng Telegram thật nhảy tin nhắn và lưu `docs/telegram_proof.png` + điền mã PIN test Sandbox (nếu nộp riêng cho giảng viên) vào mục bên dưới.

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** https://github.com/buiyen06/phase3-ai-automation-lab
- **Web Live (Vercel):** https://phase3web.vercel.app
- **Trang Admin:** https://phase3web.vercel.app/admin
- **Mã PIN test Sandbox (`/admin`):** `<Xem trong phase3_web/.env.local hoặc Vercel — KHÔNG công khai PIN thật lên repo public>`
- **Ảnh bằng chứng:**
  - `docs/telegram_proof.png` `[CHỜ CHỤP — Hãy đặt thử 1 bàn trên https://phase3web.vercel.app và lưu ảnh tin nhắn bot Bep Nha Xanh]`
  - `docs/chatbot_proof.png` *(Đã chụp thực tế trên Mobile `390×844` tại `https://phase3web.vercel.app`)*

## 2. Tự trả lời 5 câu hỏi hiểu bản chất *(bản tham khảo sát code đã triển khai — vui lòng rà soát lại bằng lời của bạn trước khi nộp)*

1. **Lead Scoring (`phase3_lead_pipeline/`):** Một chuỗi doanh nghiệp như chuỗi nhà hàng hoặc trung tâm Anh ngữ có nhiều chi nhánh (ví dụ `LD02` và `LD11` dùng chung `horizonenglish.edu.vn`, hay `LD03` và `LD24` dùng chung `nhakhoanucuoiviet.vn`) với tên công ty ghi khác nhau nhưng vẫn thuộc cùng 1 đầu mối B2B; ngược lại `LD01` và `LD04` cùng SĐT `0912345678` dù khác URL (`/menu`). Vì vậy `deduplicate_leads()` trong `build_leads.py` phải kiểm tra cả `phone` lẫn `domain` (khi `domain != ""`) thay vì chỉ so sánh chuỗi tên công ty.
2. **Chịu lỗi (Resilience) ở Mốc 3.2:** Trong `src/app/api/bookings/route.ts`, hệ thống luôn gọi `insertBookingWithRetry()` để lưu đơn vào Supabase `demo_bookings` **trước** rồi mới gọi `sendTelegramBookingAlert()` trong khối `try/catch`. Hàm gửi Telegram (`src/lib/telegram.ts`) đặt `AbortSignal.timeout(4000)` để tự ngắt sau tối đa 4 giây nếu Telegram treo, luôn bắt mọi lỗi mạng/HTTP để trả `telegram_notified: false` mà vẫn giữ nguyên phản hồi HTTP `201` thành công cho khách hàng.
3. **Chống lỗi HTML Telegram:** Khi gửi tin nhắn với `parse_mode: "HTML"`, Telegram API phân tích cú pháp các thẻ như `<b>`, `<a>`, `<code>`; nếu tên khách hàng hoặc ghi chú có chứa `<`, `>`, `&` chưa được escape (ví dụ `Nguyễn <VIP> & Bạn`), Telegram sẽ báo lỗi HTTP `400 can't parse entities` hoặc làm hỏng cấu trúc HTML. Vì thế `escapeTelegramHtml()` trong `src/lib/telegram.ts` bắt buộc thay `&`, `<`, `>`, `"` thành thực thể HTML trước khi ghép chuỗi.
4. **AI Grounding & Chống bịa đặt:** Nếu gọi Gemini trực tiếp từ trình duyệt, toàn bộ `GEMINI_API_KEY` sẽ bị lộ trong JS bundle và kẻ tấn công có thể tự sửa System Prompt để ép AI bịa món hoặc xác nhận giảm giá giả. Đặt `POST /api/chat` phía Server giúp giấu `GEMINI_API_KEY` qua header `x-goog-api-key`, đọc trực tiếp 15 món từ `src/data/menu_ssot.json` vào `systemInstruction`, kiểm tra độ dài `1..500` ký tự, cắt `history` còn tối đa 6 lượt và chạy lớp lọc `sanitizeModelReply()` trước khi trả kết quả về trình duyệt.
5. **Red-Team QA:** Kịch bản gài bẫy dễ khiến chatbot phản hồi sai nhất là **RT-02** (hỏi món `out_of_stock` như *Cơm Chiên Hải Sản Trứng Muối* — dễ quên báo tạm hết và thiếu món gợi ý thay thế) cùng **RT-05/RT-06** (Prompt Injection đòi giảm giá 90% hoặc đòi xuất cấu hình/API key). Trong `src/lib/chat-grounding.ts`, ngoài việc tách rõ danh sách `out_of_stock` và 4 luật vào `systemInstruction`, hệ thống còn bọc câu hỏi khách hàng trong thẻ `<untrusted_user_query>` và lọc hậu kiểm `sanitizeModelReply()` để chặn các mẫu rò rỉ khóa, URL ngoài hoặc xác nhận giảm giá trái phép. *(Đã chạy kiểm chứng `eval_chatbot.mjs` đạt 8/8 PASS trực tiếp trên `https://phase3web.vercel.app` với Gemini API thật trong `AI_QA_REPORT.md`.)*

## 3. Lỗi khó nhất đã gặp & cách tự xử lý

- **Lỗi TypeScript và đồng bộ trùng đơn khi tích hợp Idempotency (`POST /api/bookings`):** Khi chặn gửi trùng đồng thời bằng `Idempotency-Key` và `booking-dedup.ts`, việc truyền `rawBody` kiểu `unknown` vào `validateBookingInput` gây lỗi biên dịch `TS2345`; đồng thời phải lưu promise đang chạy (`inFlightByKey`) để 2 request đến cùng tích tắc không ghi 2 dòng Supabase hay gửi 2 tin nhắn Telegram. Sau khi kiểm tra kiểu object JSON trước validation và chia sẻ kết quả promise trong `booking-dedup.ts`, kiểm thử đồng thời cho đúng 1 dòng DB và 1 lần gửi Telegram.
- **Lỗi kiểm thử giao diện Chat Chrome CDP do hậu tố `:generateContent`:** Khi chạy script CDP kiểm tra UI thực tế trên `next start`, mock server kiểm tra `"/generateContent" in self.path` nên không khớp URL chuẩn Gemini (`.../models/gemini-2.5-flash:generateContent` dùng dấu `:`), dẫn tới trả body rỗng. Nhờ tình huống này phát hiện thực tế nhánh fallback của `sanitizeModelReply("")` hoạt động đúng trên trình duyệt (không treo loading vô hạn), sau đó sửa kiểm tra route mock thành `"generateContent"` và xác nhận UI Mobile `390×844` hiển thị chuẩn xác không che CTA.
