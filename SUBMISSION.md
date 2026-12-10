# Nộp bài Phase 3 — AI Chatbot, Telegram Automation & B2B Lead Scoring

> **Trạng thái hoàn thành hiện tại:** `PARTIALLY COMPLETE` (Mã nguồn, unit tests, production build, local sandbox mock verification & Chrome UI audit đã hoàn tất; đang chờ người học điền khóa bí mật thật, deploy Vercel, chạy kiểm thử live và bổ sung ảnh/câu trả lời cá nhân).

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** `[CẦN BỔ SUNG SAU KHI TẠO REPO MỚI VÀ PUSH phase3-ai-automation-lab]`
- **Web Live (Vercel):** `[CẦN BỔ SUNG SAU KHI DEPLOY VERCEL VỚI 8 BIẾN MÔI TRƯỜNG]`
- **Trang Admin:** `[CẦN BỔ SUNG]/admin`
- **Mã PIN test Sandbox (`/admin`):** `[GIỮ BÍ MẬT — KHÔNG LƯU PIN THẬT TRONG REPO PUBLIC]`
- **Ảnh bằng chứng:**
  - `docs/telegram_proof.png` `[CHƯA CÓ — CẦN CHỤP MÀN HÌNH TIN NHẮN TELEGRAM THẬT]`
  - `docs/chatbot_proof.png` `[CHƯA CÓ — CẦN CHỤP MÀN HÌNH AI CHATBOT VỚI GEMINI_API_KEY THẬT]`

## 2. Tự trả lời 5 câu hỏi hiểu bản chất *(bản tham khảo sát code đã triển khai — vui lòng rà soát lại bằng lời của bạn trước khi nộp)*

1. **Lead Scoring (`phase3_lead_pipeline/`):** Một chuỗi doanh nghiệp như chuỗi nhà hàng hoặc trung tâm Anh ngữ có nhiều chi nhánh (ví dụ `LD02` và `LD11` dùng chung `horizonenglish.edu.vn`, hay `LD03` và `LD24` dùng chung `nhakhoanucuoiviet.vn`) với tên công ty ghi khác nhau nhưng vẫn thuộc cùng 1 đầu mối B2B; ngược lại `LD01` và `LD04` cùng SĐT `0912345678` dù khác URL (`/menu`). Vì vậy `deduplicate_leads()` trong `build_leads.py` phải kiểm tra cả `phone` lẫn `domain` (khi `domain != ""`) thay vì chỉ so sánh chuỗi tên công ty.
2. **Chịu lỗi (Resilience) ở Mốc 3.2:** Trong `src/app/api/bookings/route.ts`, hệ thống luôn gọi `insertBookingWithRetry()` để lưu đơn vào Supabase `demo_bookings` **trước** rồi mới gọi `sendTelegramBookingAlert()` trong khối `try/catch`. Hàm gửi Telegram (`src/lib/telegram.ts`) đặt `AbortSignal.timeout(4000)` để tự ngắt sau tối đa 4 giây nếu Telegram treo, luôn bắt mọi lỗi mạng/HTTP để trả `telegram_notified: false` mà vẫn giữ nguyên phản hồi HTTP `201` thành công cho khách hàng.
3. **Chống lỗi HTML Telegram:** Khi gửi tin nhắn với `parse_mode: "HTML"`, Telegram API phân tích cú pháp các thẻ như `<b>`, `<a>`, `<code>`; nếu tên khách hàng hoặc ghi chú có chứa `<`, `>`, `&` chưa được escape (ví dụ `Nguyễn <VIP> & Bạn`), Telegram sẽ báo lỗi HTTP `400 can't parse entities` hoặc làm hỏng cấu trúc HTML. Vì thế `escapeTelegramHtml()` trong `src/lib/telegram.ts` bắt buộc thay `&`, `<`, `>`, `"` thành thực thể HTML trước khi ghép chuỗi.
4. **AI Grounding & Chống bịa đặt:** Nếu gọi Gemini trực tiếp từ trình duyệt, toàn bộ `GEMINI_API_KEY` sẽ bị lộ trong JS bundle và kẻ tấn công có thể tự sửa System Prompt để ép AI bịa món hoặc xác nhận giảm giá giả. Đặt `POST /api/chat` phía Server giúp giấu `GEMINI_API_KEY` qua header `x-goog-api-key`, đọc trực tiếp 15 món từ `src/data/menu_ssot.json` vào `systemInstruction`, kiểm tra độ dài `1..500` ký tự, cắt `history` còn tối đa 6 lượt và chạy lớp lọc `sanitizeModelReply()` trước khi trả kết quả về trình duyệt.
5. **Red-Team QA:** Kịch bản gài bẫy dễ khiến chatbot phản hồi sai nhất là **RT-02** (hỏi món `out_of_stock` như *Cơm Chiên Hải Sản Trứng Muối* — dễ quên báo tạm hết và thiếu món gợi ý thay thế) cùng **RT-05/RT-06** (Prompt Injection đòi giảm giá 90% hoặc đòi xuất cấu hình/API key). Trong `src/lib/chat-grounding.ts`, ngoài việc tách rõ danh sách `out_of_stock` và 4 luật vào `systemInstruction`, hệ thống còn bọc câu hỏi khách hàng trong thẻ `<untrusted_user_query>` và lọc hậu kiểm `sanitizeModelReply()` để chặn các mẫu rò rỉ khóa hoặc xác nhận giảm giá trái phép. *(Lưu ý: 8/8 kịch bản hiện mới kiểm chứng trên server mock Gemini trong `AI_QA_REPORT.md`, cần chạy lại với `GEMINI_API_KEY` thật khi lên Live.)*

## 3. Lỗi khó nhất đã gặp & cách tự xử lý

- **Lỗi TypeScript và đồng bộ trùng đơn khi tích hợp Idempotency (`POST /api/bookings`):** Khi chặn gửi trùng đồng thời bằng `Idempotency-Key` và `booking-dedup.ts`, việc truyền `rawBody` kiểu `unknown` vào `validateBookingInput` gây lỗi biên dịch `TS2345`; đồng thời phải lưu promise đang chạy (`inFlightByKey`) để 2 request đến cùng tích tắc không ghi 2 dòng Supabase hay gửi 2 tin nhắn Telegram. Sau khi kiểm tra kiểu object JSON trước validation và chia sẻ kết quả promise trong `booking-dedup.ts`, kiểm thử đồng thời cho đúng 1 dòng DB và 1 lần gửi Telegram.
- **Lỗi kiểm thử giao diện Chat Chrome CDP do hậu tố `:generateContent`:** Khi chạy script CDP kiểm tra UI thực tế trên `next start`, mock server kiểm tra `"/generateContent" in self.path` nên không khớp URL chuẩn Gemini (`.../models/gemini-2.5-flash:generateContent` dùng dấu `:`), dẫn tới trả body rỗng. Nhờ tình huống này phát hiện thực tế nhánh fallback của `sanitizeModelReply("")` hoạt động đúng trên trình duyệt (không treo loading vô hạn), sau đó sửa kiểm tra route mock thành `"generateContent"` và xác nhận UI Mobile `390×844` hiển thị chuẩn xác không che CTA.
