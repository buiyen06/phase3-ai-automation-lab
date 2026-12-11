# NỘP BÀI PHASE 3 — AI CHATBOT, TELEGRAM AUTOMATION & B2B LEAD SCORING

## 1. Thông tin sản phẩm

- **GitHub Repo (Public):** https://github.com/buiyen06/phase3-ai-automation-lab
- **Web Live (Vercel):** https://phase3web.vercel.app
- **Trang Admin:** https://phase3web.vercel.app/admin
- **Mã PIN test Sandbox:** `bnx-sbx-8e9a46ede197` (chỉ sử dụng trong môi trường Lab Sandbox, không dùng cho Production).
- **Ảnh bằng chứng:**
  - `docs/telegram_proof.png`: Thông báo đặt bàn được gửi đến Telegram.
  - `docs/chatbot_proof.png`: Giao diện AI Chatbot trên Mobile 390×844.

### Tóm tắt kết quả kiểm thử

**Cổng 1 — Git & Bảo mật**

Đã kiểm tra lịch sử Git và 9 file JavaScript phía Client, không phát hiện rò rỉ các khóa Gemini, Telegram và Supabase Service Role. Các file nguồn đều dưới 300 dòng. Cấu hình CSP đã được điều chỉnh để tải thành công 17/17 ảnh Unsplash.

**Cổng 2 — Python Lead Pipeline**

Pipeline xử lý được 20 doanh nghiệp hợp lệ, gồm 14 A_HOT, 5 B_WARM và 1 C_COLD; loại 2 dòng lỗi và gộp 3 dòng trùng. File CSV xuất đúng UTF-8 BOM, có xử lý CSV Formula Injection và 7/7 bài kiểm thử pytest đạt yêu cầu.

**Cổng 3 — Telegram Automation**

API đặt bàn lưu dữ liệu vào Supabase trước khi gửi thông báo Telegram. Hệ thống có cơ chế escape HTML, timeout 4 giây và chống đặt bàn trùng. Nếu Telegram gặp lỗi, đơn đã lưu vẫn được giữ và API trả HTTP 201 với `telegram_notified: false`.

**Cổng 4 — Gemini AI Chatbot & QA**

Chatbot sử dụng Gemini API phía Server, tư vấn dựa trên dữ liệu thực đơn SSOT, kiểm tra giá và trạng thái món. Hệ thống đã được điều chỉnh để hỗ trợ tính tổng hóa đơn, chia tiền theo đầu người, tư vấn combo và không tự xác nhận giảm giá ngoài quy định.

Khi Gemini gặp lỗi, API trả HTTP 502/503 thay vì báo thành công giả. Giao diện Mobile 390×844 không tràn ngang, không che nút đặt bàn và kết quả kiểm tra được ghi nhận không có lỗi Console/CSP.

---

## 2. Trả lời 5 câu hỏi hiểu bản chất

### Câu 1. Tại sao phải kiểm tra cả domain và số điện thoại khi lọc trùng Lead?

Vì một doanh nghiệp có thể có nhiều chi nhánh hoặc được ghi tên khác nhau. Nếu chỉ so sánh tên thì rất dễ bỏ sót dữ liệu trùng. Vì vậy, em kiểm tra thêm domain và số điện thoại để gộp các bản ghi trùng, giúp danh sách khách hàng chính xác hơn.

### Câu 2. Tại sao Telegram lỗi nhưng API đặt bàn vẫn phải trả HTTP 201?

Vì nhiệm vụ quan trọng nhất là lưu đơn đặt bàn thành công vào Supabase. Telegram chỉ có chức năng thông báo nên nếu Telegram lỗi, hệ thống vẫn phải giữ đơn của khách. Khi đó API trả HTTP 201 và `telegram_notified: false` để thể hiện đơn đã lưu nhưng thông báo chưa gửi thành công.

### Câu 3. Tại sao cần escape HTML trước khi gửi thông báo Telegram?

Vì tên hoặc ghi chú của khách có thể chứa các ký tự đặc biệt như `<`, `>` và `&`. Nếu không xử lý, Telegram có thể hiểu nhầm thành cú pháp HTML và báo lỗi khi gửi tin nhắn. Em sử dụng hàm `escapeTelegramHtml()` để thông báo hiển thị đúng và hạn chế lỗi này.

### Câu 4. Tại sao Gemini API phải chạy phía Server và bám theo SSOT?

Vì nếu gọi Gemini trực tiếp từ trình duyệt, API key có nguy cơ bị lộ. Đặt API ở Server giúp bảo vệ khóa và kiểm soát dữ liệu gửi đến AI. Đồng thời, em sử dụng `menu_ssot.json` làm nguồn thực đơn chính thức và kiểm tra phản hồi để hạn chế AI bịa món, sai giá hoặc tự tạo chương trình giảm giá.

### Câu 5. Bài kiểm thử Red-Team nào khó nhất và em xử lý như thế nào?

Theo em, khó nhất là kiểm soát AI không bịa thông tin nhưng vẫn trả lời tự nhiên. Ban đầu, bộ lọc quá chặt khiến AI từ chối cả những câu hỏi tính tổng tiền hoặc tư vấn combo hợp lệ. Em đã điều chỉnh logic để cho phép tính toán từ giá trong SSOT, đồng thời vẫn chặn việc bịa giá và xác nhận giảm giá không có thật.

---

## 3. Lỗi khó nhất đã gặp và cách xử lý

### Lỗi 1 — CSP chặn ảnh thực đơn

Ban đầu, website không hiển thị được 17 ảnh món ăn do cấu hình CSP chưa cho phép tải ảnh từ Unsplash. Sau khi kiểm tra lỗi trình duyệt, em bổ sung `https://images.unsplash.com` vào `img-src` trong `next.config.ts`.

**Kết quả:** 17/17 ảnh tải thành công, không còn lỗi CSP được ghi nhận trong lần kiểm tra.

### Lỗi 2 — Bộ lọc AI quá chặt và trả trạng thái thành công không đúng

Bộ lọc `sanitizeModelReply()` ban đầu chỉ chấp nhận các đơn giá có sẵn trong SSOT. Vì vậy, khi AI tính tổng hóa đơn 400.000đ hoặc chia combo thành 162.500đ/người, hệ thống lại hiểu nhầm là giá không hợp lệ và từ chối trả lời.

Em đã điều chỉnh bộ lọc để phân biệt đơn giá món với kết quả tính toán hợp lệ. Đồng thời, em loại bỏ cơ chế trả HTTP 200 giả khi Gemini gặp lỗi, thay bằng HTTP 502/503 phù hợp.

**Kết quả:** Chatbot có thể hỗ trợ tính tiền và tư vấn combo mà vẫn kiểm soát thông tin không có trong thực đơn.

### Lỗi 3 — Telegram timeout và nguy cơ đặt bàn trùng

Trong quá trình kiểm thử trên Vercel, Telegram từng bị timeout khoảng 4 giây. Em đã điều chỉnh kết nối trong `telegram.ts` để ưu tiên IPv4 và sử dụng keep-alive, giúp kết nối ổn định hơn.

Ngoài ra, em bổ sung cơ chế khóa yêu cầu đặt bàn đang xử lý trước các thao tác bất đồng bộ, kết hợp kiểm tra dữ liệu trong Supabase để giảm nguy cơ tạo đơn trùng.

**Kết quả:** Hệ thống xử lý thông báo Telegram ổn định hơn và có thêm cơ chế bảo vệ khi khách gửi yêu cầu đặt bàn nhiều lần.
