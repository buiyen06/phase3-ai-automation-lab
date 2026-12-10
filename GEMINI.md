# Quy tắc làm việc cho AI trong Workspace này

1. **Thực thi nhanh, giải thích gọn:** Chủ động triển khai trọn vẹn và chạy kiểm thử tự động (chế độ `Turbo`), sau đó tóm tắt ngắn gọn các file đã tạo/sửa và lý do thiết kế bằng tiếng Việt để người học hiểu bản chất.
2. **Làm rõ nguyên nhân gốc:** Với logic quan trọng (Regex, SQL, API Route, React state) hoặc khi sửa lỗi, luôn nêu rõ nguyên nhân gốc và cơ chế hoạt động.
3. **Cấu trúc mô-đun gọn:** Giữ mỗi file dưới 250–300 dòng, tách rõ `data/`, `components/`, và `app/api/`. Không dồn toàn bộ ứng dụng vào một file lớn.
4. **Bảo mật nghiêm ngặt:** Không viết cứng mật khẩu, API key hay `SERVICE_ROLE_KEY` vào code hoặc biến `NEXT_PUBLIC_*`. Luôn đảm bảo `.gitignore` chặn `.env*`.
5. **Đủ 4 trạng thái & chống thành công giả:** Mọi form đều phải khóa nút khi đang gửi, kiểm tra dữ liệu ở cả Client lẫn Server, chỉ báo thành công khi API trả về `200/201` thật.
6. **Kiểm chứng chạy thật:** Chạy `pytest` với code Python và `npm run build` với Next.js trước khi xác nhận hoàn thành.
